/**
 * useTts
 * Uses the browser's built-in Web Speech API — no API key, no download, works instantly.
 */
import { useCallback, useRef, useState } from "react";

type TtsState = "idle" | "playing";

export function useKokoroTts() {
  const [state, setState] = useState<TtsState>("idle");
  const [activeId, setActiveId] = useState<string | null>(null);
  const uttRef = useRef<SpeechSynthesisUtterance | null>(null);

  const stop = useCallback(() => {
    window.speechSynthesis.cancel();
    uttRef.current = null;
    setState("idle");
    setActiveId(null);
  }, []);

  const speak = useCallback((id: string, text: string) => {
    if (activeId === id) { stop(); return; }
    stop();

    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = 0.95;
    utt.pitch = 1;
    utt.lang = "en-US";

    // Pick the best available female voice
    const voices = window.speechSynthesis.getVoices();
    const female = voices.find(v =>
      v.lang.startsWith("en") && /female|woman|girl|samantha|google us english|zira|hazel/i.test(v.name)
    ) ?? voices.find(v => v.lang.startsWith("en")) ?? null;
    if (female) utt.voice = female;

    utt.onend = () => { setState("idle"); setActiveId(null); };
    utt.onerror = () => { setState("idle"); setActiveId(null); };

    uttRef.current = utt;
    setState("playing");
    setActiveId(id);
    window.speechSynthesis.speak(utt);
  }, [activeId, stop]);

  return { speak, stop, state, activeId };
}
