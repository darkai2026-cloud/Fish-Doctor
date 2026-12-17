/**
 * useKokoroTts
 * Runs Kokoro 82M fully in the browser via WebAssembly — no API key, no server call.
 * The model (~80 MB) is downloaded from HuggingFace on first use and cached by the browser.
 * The import is fully dynamic so the SSR bundle never touches kokoro-js.
 */
import { useCallback, useRef, useState } from "react";

type TtsState = "idle" | "loading" | "playing";

// Module-level singleton so the model survives re-renders
let kokoroInstance: unknown = null;
let kokoroLoading: Promise<unknown> | null = null;

async function getKokoro() {
  if (kokoroInstance) return kokoroInstance;
  if (kokoroLoading) return kokoroLoading;
  kokoroLoading = (async () => {
    // Dynamic import — only ever runs in the browser
    const { KokoroTTS } = await import(/* @vite-ignore */ "kokoro-js");
    const tts = await KokoroTTS.from_pretrained(
      "onnx-community/Kokoro-82M-v1.0-ONNX",
      { dtype: "q8", device: "wasm" },
    );
    kokoroInstance = tts;
    kokoroLoading = null;
    return tts;
  })();
  return kokoroLoading;
}

export function useKokoroTts() {
  const [state, setState] = useState<TtsState>("idle");
  const [activeId, setActiveId] = useState<string | null>(null);

  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  const stop = useCallback(() => {
    try { sourceRef.current?.stop(); } catch { /* already stopped */ }
    sourceRef.current = null;
    setState("idle");
    setActiveId(null);
  }, []);

  const speak = useCallback(async (id: string, text: string) => {
    if (activeId === id) { stop(); return; }
    stop();
    setState("loading");
    setActiveId(id);

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const tts = await getKokoro() as any;
      const audio = await tts.generate(text, { voice: "af_heart" });

      const sampleRate: number = audio.sampling_rate ?? 24000;
      const pcm: Float32Array = audio.audio;

      if (!ctxRef.current || ctxRef.current.state === "closed") {
        ctxRef.current = new AudioContext({ sampleRate });
      }
      const ctx = ctxRef.current;
      if (ctx.state === "suspended") await ctx.resume();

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
