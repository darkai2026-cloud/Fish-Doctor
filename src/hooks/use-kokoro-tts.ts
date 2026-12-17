/**
 * useTts
 * Calls /api/tts — Fish Audio S3 Pro for English, Abena AI for Twi.
 * Cache is backed by IndexedDB so replays survive app restarts — no API call ever repeats.
 */
import { useCallback, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { getCachedAudio, setCachedAudio } from "@/lib/tts-cache";

type TtsState = "idle" | "loading" | "playing";

export function useKokoroTts() {
  const [state, setState] = useState<TtsState>("idle");
  const [activeId, setActiveId] = useState<string | null>(null);
  const audioRef  = useRef<HTMLAudioElement | null>(null);
  const urlRef    = useRef<string | null>(null); // current object URL

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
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

    const playBlob = (blob: Blob) => {
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        urlRef.current = null;
        audioRef.current = null;
        flushSync(() => {
          setState("idle");
          setActiveId(null);
        });
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        urlRef.current = null;
        audioRef.current = null;
        flushSync(() => {
          setState("idle");
          setActiveId(null);
        });
      };
      setState("playing");
      audio.play().catch(() => {
        flushSync(() => {
          setState("idle");
          setActiveId(null);
        });
      });
    };

    // Check persistent IndexedDB cache first — free replay even after app restart
    const cached = await getCachedAudio(cacheKey);
    if (cached) { playBlob(cached); return; }

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang }),
      });
      if (!res.ok) { setState("idle"); setActiveId(null); return; }
      const blob = await res.blob();
      await setCachedAudio(cacheKey, blob); // persist to IndexedDB
      playBlob(blob);
    } catch {
      setState("idle");
      setActiveId(null);
    }
  }, [activeId, stop]);

  return { speak, stop, state, activeId };
}
