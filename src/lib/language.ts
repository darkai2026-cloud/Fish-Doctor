/**
 * Shared language preference — stored in localStorage so it persists across pages.
 * "en" = English, "twi" = Twi
 */
const KEY = "fd-language";

export type Lang = "en" | "twi";

export function getLang(): Lang {
  try { return (localStorage.getItem(KEY) as Lang) ?? "en"; } catch { return "en"; }
}

export function setLang(lang: Lang) {
  try { localStorage.setItem(KEY, lang); } catch {}
}

/**
 * Translate text to Twi via /api/translate.
 * Returns original text on failure so the app never breaks.
 * Cache keyed by `${lang}::${text}` to avoid re-fetching.
 */
const translateCache = new Map<string, string>();

export async function maybeTranslate(text: string, lang: Lang): Promise<string> {
  if (lang === "en" || !text.trim()) return text;
  const cacheKey = `twi::${text}`;
  if (translateCache.has(cacheKey)) return translateCache.get(cacheKey)!;
  try {
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang: "eng-twi" }),
    });
    if (!res.ok) return text;
    const data = (await res.json()) as { translated?: string };
    const result = data.translated ?? text;
    translateCache.set(cacheKey, result);
    return result;
  } catch { return text; }
}
