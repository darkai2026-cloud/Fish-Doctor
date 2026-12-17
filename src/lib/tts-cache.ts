/**
 * Persistent TTS audio cache backed by IndexedDB.
 * Stores raw audio blobs keyed by `${notifId}::${lang}`.
 * Falls back to a memory-only Map if IndexedDB is unavailable.
 *
 * Also handles pre-warming: on app load call prewarmNotifications()
 * to silently translate + fetch audio for all inbox items so the
 * first play is instant.
 */

const DB_NAME = "fd-tts-cache";
const STORE   = "audio";
const DB_VER  = 1;

// In-memory fallback / hot layer
const memCache = new Map<string, Blob>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror   = () => reject(req.error);
  });
}

export async function getCachedAudio(key: string): Promise<Blob | null> {
  // Hot layer first
  if (memCache.has(key)) return memCache.get(key)!;
  try {
    const db  = await openDb();
    const tx  = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(key);
    return await new Promise<Blob | null>((res, rej) => {
      req.onsuccess = () => {
        const blob = req.result as Blob | undefined;
        if (blob) memCache.set(key, blob); // promote to hot layer
        res(blob ?? null);
      };
      req.onerror = () => rej(req.error);
    });
  } catch { return null; }
}

export async function setCachedAudio(key: string, blob: Blob): Promise<void> {
  memCache.set(key, blob);
  try {
    const db  = await openDb();
    const tx  = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, key);
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror    = () => rej(tx.error);
    });
  } catch { /* non-fatal — memory cache still works */ }
}

/**
 * Pre-warm: for every inbox notification, translate (if lang=twi) and
 * fetch TTS audio in the background. Skips items already cached.
 */
export async function prewarmNotifications(
  items: Array<{ id: string; title: string; body: string }>,
  lang: string
): Promise<void> {
  if (typeof window === "undefined") return;
  for (const item of items) {
    const cacheKey = `${item.id}::${lang}`;
    const existing = await getCachedAudio(cacheKey);
    if (existing) continue; // already cached

    // Fire and forget — errors are silent
    void (async () => {
      try {
        const rawText = `${item.title}. ${item.body}`;

        // Translate if needed
        let text = rawText;
        if (lang === "twi") {
          const tr = await fetch("/api/translate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: rawText, lang: "eng-twi" }),
          });
          if (tr.ok) {
            const data = await tr.json() as unknown;
            if (Array.isArray(data) && typeof data[0] === "string") text = data[0] as string;
            else if (data && typeof (data as Record<string,unknown>).translated === "string") text = (data as Record<string,unknown>).translated as string;
          }
        }

        // Fetch TTS
        const tts = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: text.slice(0, 500), lang }),
        });
        if (!tts.ok) return;
        const blob = await tts.blob();
        await setCachedAudio(cacheKey, blob);
      } catch { /* silent */ }
    })();

    // Small gap between items to avoid hammering the API
    await new Promise(r => setTimeout(r, 800));
  }
}
