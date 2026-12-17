/**
 * useTts
 * Calls /api/tts — Fish Audio S3 Pro for English, Khaya TTS for Twi.
 * Cache keyed by `id::lang` so replays never hit the API again.
 */
import { useCallback, useRef, useState } from "react";

type TtsState = "idle" | "loading" | "playing";

// Module-level cache: key = `${id}::${lang}`, value = object URL
const audioCache = new Map<string, string>();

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

  const speak = useCallback(async (id: string, text: string, lang: string = "en") => {
    const cacheKey = `${id}::${lang}`;

    if (activeId === id) { stop(); return; }
    stop();
    setState("loading");
    setActiveId(id);

    const playUrl = (url: string) => {
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => { setState("idle"); setActiveId(null); audioRef.current = null; };
      audio.onerror = () => { setState("idle"); setActiveId(null); audioRef.current = null; };
      setState("playing");
      audio.play().catch(() => { setState("idle"); setActiveId(null); });
    };

    // Free replay from cache
    const cached = audioCache.get(cacheKey);
    if (cached) { playUrl(cached); return; }

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang }),
      });
      if (!res.ok) { setState("idle"); setActiveId(null); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      audioCache.set(cacheKey, url);
      playUrl(url);
    } catch {
      setState("idle");
      setActiveId(null);
    }
  }, [activeId, stop]);

  return { speak, stop, state, activeId };
}
