/**
 * Market price cache — stores prices in localStorage so they're
 * available instantly when market page opens, and refreshes in background.
 */
import type { LivePriceItem } from "@/routes/api.market";

const CACHE_KEY = "fd-market-cache";
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

interface MarketCache {
  items: LivePriceItem[];
  updatedAt: string;
  usdToGhs: number | null;
  fetchedAt: number;
}

export function getMarketCache(): MarketCache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MarketCache;
  } catch { return null; }
}

export function setMarketCache(data: Omit<MarketCache, "fetchedAt">) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ...data, fetchedAt: Date.now() }));
  } catch {}
}

export function isCacheStale(): boolean {
  const cache = getMarketCache();
  if (!cache) return true;
  return Date.now() - cache.fetchedAt > CACHE_TTL;
}

export async function fetchMarketPrices(location: string): Promise<MarketCache> {
  const res = await fetch(`/api/market?location=${encodeURIComponent(location)}`, {
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error("Market fetch failed");
  const data = (await res.json()) as {
    items?: LivePriceItem[];
    updatedAt?: string;
    usdToGhs?: number;
  };
  const cache: MarketCache = {
    items: data.items ?? [],
    updatedAt: data.updatedAt ?? new Date().toISOString(),
    usdToGhs: data.usdToGhs ?? null,
    fetchedAt: Date.now(),
  };
  setMarketCache(cache);
  return cache;
}
