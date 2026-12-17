/**
 * useTts
 * Calls the /api/tts server route which proxies to Fish Audio S3 Pro via OpenRouter.
 * Realistic voice, low latency, uses the existing OPENROUTER_API_KEY on the server.
 */
import { useCallback, useRef, useState } from "react";

type TtsState = "idle" | "loading" | "playing";

export function useKokoroTts() {
  const [state, setState] = useState<TtsState>("idle");
  const [activeId, setActiveId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    setState("idle");
    setActiveId(null);
  }, []);

  const speak = useCallback(async (id: string, text: string) => {
    if (activeId === id) { stop(); return; }
    stop();
    setState("loading");
    setActiveId(id);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) { setState("idle"); setActiveId(null); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => { URL.revokeObjectURL(url); setState("idle"); setActiveId(null); };
      audio.onerror = () => { URL.revokeObjectURL(url); setState("idle"); setActiveId(null); };
      setState("playing");
      await audio.play();
    } catch {
      setState("idle");
      setActiveId(null);
    }
  }, [activeId, stop]);

  return { speak, stop, state, activeId };
}
