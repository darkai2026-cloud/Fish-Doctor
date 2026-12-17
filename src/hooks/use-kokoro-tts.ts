/**
 * useKokoroTts
 * Runs Kokoro 82M fully in the browser via WebAssembly — no API key, no server call.
 * The model (~80 MB) is downloaded from HuggingFace on first use and cached by the browser.
 */
import { useCallback, useRef, useState } from "react";
import type { KokoroTTS } from "kokoro-js";

type TtsState = "idle" | "loading" | "playing";

export function useKokoroTts() {
  const [state, setState] = useState<TtsState>("idle");
  const [activeId, setActiveId] = useState<string | null>(null);

  const ttsRef = useRef<KokoroTTS | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  const stop = useCallback(() => {
    sourceRef.current?.stop();
    sourceRef.current = null;
    setState("idle");
    setActiveId(null);
  }, []);

  const speak = useCallback(async (id: string, text: string) => {
    // Toggle off if already playing this item
    if (activeId === id) { stop(); return; }

    stop();
    setState("loading");
    setActiveId(id);

    try {
      // Lazy-load Kokoro model once — cached in memory after first call
      if (!ttsRef.current) {
        const { KokoroTTS } = await import("kokoro-js");
        ttsRef.current = await KokoroTTS.from_pretrained(
          "onnx-community/Kokoro-82M-v1.0-ONNX",
          { dtype: "q8", device: "wasm" },
        );
      }

      const audio = await ttsRef.current.generate(text, { voice: "af_heart" });

      // audio.audio is a Float32Array of PCM samples at audio.sampling_rate
      const sampleRate: number = (audio as unknown as { sampling_rate: number }).sampling_rate ?? 24000;
      const pcm: Float32Array = (audio as unknown as { audio: Float32Array }).audio;

      if (!ctxRef.current || ctxRef.current.state === "closed") {
        ctxRef.current = new AudioContext({ sampleRate });
      }
      const ctx = ctxRef.current;

      const buffer = ctx.createBuffer(1, pcm.length, sampleRate);
      buffer.copyToChannel(pcm, 0);

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      sourceRef.current = source;

      setState("playing");

      source.onended = () => {
        setState("idle");
        setActiveId(null);
        sourceRef.current = null;
      };

      source.start();
    } catch (err) {
      console.error("Kokoro TTS error:", err);
      setState("idle");
      setActiveId(null);
    }
  }, [activeId, stop]);

  return { speak, stop, state, activeId };
}
