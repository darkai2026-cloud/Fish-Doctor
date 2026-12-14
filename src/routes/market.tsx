import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Minus, RefreshCw, Search, TrendingDown, TrendingUp } from "lucide-react";
import { loadAuthUser, loadFarmProfile } from "@/lib/farm-profile";
import type { LivePriceItem } from "@/routes/api.market";

export const Route = createFileRoute("/market")({
  head: () => ({
    meta: [
      { title: "Market Prices — Fish Doctor" },
      { name: "description", content: "Live 24/7 prices for fish, feeds, and aquaculture supplies." },
    ],
  }),
  component: MarketPage,
});

function MarketPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<LivePriceItem[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string>("");
  const [usdToGhs, setUsdToGhs] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"all" | "fish" | "feed" | "equipment">("all");
  const [query, setQuery] = useState("");

  const fetchPrices = useCallback(async () => {
    setLoading(true);
    const prof = loadFarmProfile();
    const loc = prof?.locationLabel || "Ghana";
    try {
      const res = await fetch(`/api/market?location=${encodeURIComponent(loc)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        updatedAt?: string;
        usdToGhs?: number;
        items?: LivePriceItem[];
      };
      setItems(data.items ?? []);
      setUpdatedAt(data.updatedAt ?? new Date().toISOString());
      setUsdToGhs(data.usdToGhs ?? null);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!loadAuthUser()) {
      void navigate({ to: "/signup", replace: true });
      return;
    }
    void fetchPrices();
  }, [navigate, fetchPrices]);

  const q = query.trim().toLowerCase();
  const filtered = items.filter(item => {
    if (tab !== "all" && item.category !== tab) return false;
    if (q && !item.name.toLowerCase().includes(q) && !item.unit.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label="Back" className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft">
              <ArrowLeft className="size-5" />
            </Link>
            <div>
              <h1 className="font-display text-lg font-bold text-primary">Live Market Prices</h1>
              {updatedAt && (
                <p className="text-[10px] text-muted-foreground">
                  Updated {new Date(updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  {usdToGhs ? ` · $1 = GH₵${usdToGhs}` : ""}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchPrices()}
            disabled={loading}
            aria-label="Refresh live prices"
            className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft disabled:opacity-50"
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </header>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search fish or feed…"
            className="w-full rounded-2xl border border-body/15 bg-card py-2.5 pl-10 pr-4 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
          />
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
          {(["all", "fish", "feed", "equipment"] as const).map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-colors ${
                tab === t ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground"
              }`}
            >
              {t === "all" ? "All" : t === "fish" ? "Fishes" : t === "feed" ? "Feeds" : "Equipment"}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-2.5">
          {loading && items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Checking live prices…</p>
          ) : filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No matching prices found.</p>
          ) : (
            filtered.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 rounded-2xl border border-body/15 bg-card px-4 py-3 shadow-soft"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-primary">{item.name}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {item.unit} · {item.source}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm font-bold text-primary">{item.price}</span>
                  {item.trend === "up" ? (
                    <TrendingUp className="size-4 text-warn" />
                  ) : item.trend === "down" ? (
                    <TrendingDown className="size-4 text-mind" />
                  ) : (
                    <Minus className="size-4 text-muted-foreground" />
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
