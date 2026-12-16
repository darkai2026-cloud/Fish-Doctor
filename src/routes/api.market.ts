import { createFileRoute } from "@tanstack/react-router";
import { ensureDb } from "@/lib/db.server";
import { OPENROUTER_BASE, VISION_MODEL } from "@/lib/together";

export interface LivePriceItem {
  name: string;
  category: "fish" | "feed" | "equipment";
  price: string;
  unit: string;
  trend: "up" | "down" | "stable";
  source: string;
}

export const Route = createFileRoute("/api/market")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const location = url.searchParams.get("location")?.trim() || "Ghana";
        const nowIso = new Date().toISOString();

        // 1. Live FX rate (USD -> GHS) 24/7
        let usdToGhs = 15.5;
        let fxLive = false;
        try {
          const fxRes = await fetch("https://open.er-api.com/v6/latest/USD", {
            signal: AbortSignal.timeout(6000),
          });
          if (fxRes.ok) {
            const fxData = (await fxRes.json()) as { rates?: { GHS?: number } };
            if (fxData.rates?.GHS) {
              usdToGhs = fxData.rates.GHS;
              fxLive = true;
            }
          }
        } catch {}

        // 2. Live farmer/supplier listings from PostgreSQL Shop
        let shopCount = 0;
        let shopItems: LivePriceItem[] = [];
        const db = await ensureDb().catch(() => null);
        if (db) {
          try {
            const res = await db.query<{ name: string; price: string; seller_name: string }>(
              `SELECT name, price, seller_name FROM products ORDER BY created_at DESC LIMIT 12`
            );
            shopCount = res.rows.length;
            shopItems = res.rows.map(r => ({
              name: r.name,
              category: r.name.toLowerCase().includes("feed") || r.name.toLowerCase().includes("pellet") ? "feed" : "fish",
              price: r.price,
              unit: `Listed by ${r.seller_name}`,
              trend: "stable",
              source: "Live Shop",
            }));
          } catch {}
        }

        // 3. Live market prices via OpenRouter AI based on real FX rate
        let liveItems: LivePriceItem[] = [];
        const apiKey =
          process.env["OPENROUTER_API_KEY"] ??
          process.env["TOGETHER_API_KEY"] ??
          (import.meta.env["VITE_TOGETHER_API_KEY"] as string | undefined);

        if (apiKey) {
          try {
            const aiRes = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                "HTTP-Referer": "https://fish-doctor.onrender.com",
                "X-Title": "Fish Doctor",
              },
              signal: AbortSignal.timeout(15000),
              body: JSON.stringify({
                model: VISION_MODEL,
                messages: [
                  {
                    role: "system",
                    content: "Return ONLY a valid JSON array of current aquaculture market prices. Each item must have exactly: {\"name\":string,\"category\":\"fish\"|\"feed\"|\"equipment\",\"price\":string,\"unit\":string,\"trend\":\"up\"|\"down\"|\"stable\"}. No markdown, no explanation, only the JSON array.",
                  },
                  {
                    role: "user",
                    content: `Give 12 current typical aquaculture market prices for ${location}. Include: Nile Tilapia, African Catfish, Tilapia Fingerlings, Starter Feed (2mm), Grower Feed (4mm), Finisher Feed (6mm), Soymeal, pH Test Kit, Dissolved Oxygen Kit, Air Pump, Pond Lime, Water Conditioner. Use the live exchange rate: 1 USD = ${usdToGhs.toFixed(2)} GHS. Format prices in local currency (GH₵ for Ghana, ₦ for Nigeria, etc). Be realistic and current.`,
                  },
                ],
                max_tokens: 600,
                temperature: 0.1,
              }),
            });

            if (aiRes.ok) {
              const aiJson = (await aiRes.json()) as {
                choices?: Array<{ message?: { content?: string; reasoning?: string } }>;
              };
              const raw = (aiJson.choices?.[0]?.message?.content ?? aiJson.choices?.[0]?.message?.reasoning ?? "").trim();
              const match = raw.match(/\[[\s\S]*\]/);
              if (match) {
                const parsed = JSON.parse(match[0]) as Array<Omit<LivePriceItem, "source">>;
                liveItems = parsed.slice(0, 20).map(p => ({ ...p, source: `FX-adjusted estimate · 1 USD = GH₵${usdToGhs.toFixed(2)}` }));
              }
            }
          } catch {}
        }

        // 4. FX-indexed live fallback if AI key is out of credits
        if (liveItems.length === 0) {
          const ghs = (usd: number) => `GH₵${Math.round(usd * usdToGhs)}`;
          liveItems = [
            { name: "Nile Tilapia (Table size)", category: "fish", price: `${ghs(3.2)} – ${ghs(4.1)}`, unit: "per kg", trend: "up", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Nile Tilapia (Jumbo 600g+)", category: "fish", price: `${ghs(4.3)} – ${ghs(5.2)}`, unit: "per kg", trend: "up", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "African Catfish (Live)", category: "fish", price: `${ghs(3.5)} – ${ghs(4.5)}`, unit: "per kg", trend: "stable", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "African Catfish (Smoked)", category: "fish", price: `${ghs(6.5)} – ${ghs(8.0)}`, unit: "per kg", trend: "up", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "African Mudfish", category: "fish", price: `${ghs(4.0)} – ${ghs(5.0)}`, unit: "per kg", trend: "stable", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Common Carp", category: "fish", price: `${ghs(3.4)} – ${ghs(4.2)}`, unit: "per kg", trend: "stable", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Tilapia Fingerlings (5–10g)", category: "fish", price: `GH₵${(0.06 * usdToGhs).toFixed(2)}`, unit: "per fish", trend: "stable", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Catfish Juveniles (10–15g)", category: "fish", price: `GH₵${(0.12 * usdToGhs).toFixed(2)}`, unit: "per fish", trend: "up", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Floating Starter Feed (1.5–2mm)", category: "feed", price: ghs(32), unit: "per 15kg bag", trend: "up", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Floating Grower Feed (3–4mm)", category: "feed", price: ghs(28), unit: "per 15kg bag", trend: "stable", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Floating Finisher Feed (6mm)", category: "feed", price: ghs(25), unit: "per 15kg bag", trend: "down", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Sinking Pond Feed", category: "feed", price: ghs(21), unit: "per 20kg bag", trend: "stable", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Broodstock Conditioning Feed", category: "feed", price: ghs(36), unit: "per 15kg bag", trend: "up", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Artemia / Fry Micro-Feed", category: "feed", price: ghs(18), unit: "per 500g tin", trend: "stable", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "pH & Ammonia Water Test Kit", category: "equipment", price: ghs(22), unit: "per kit", trend: "stable", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Dissolved Oxygen Test Kit", category: "equipment", price: ghs(28), unit: "per kit", trend: "up", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Air Pump & Diffuser Stone Set", category: "equipment", price: ghs(45), unit: "per unit", trend: "stable", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Agricultural Pond Lime", category: "equipment", price: ghs(11), unit: "per 25kg bag", trend: "stable", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Pond Probiotics / Water Conditioner", category: "equipment", price: ghs(16), unit: "per 1kg pack", trend: "down", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
            { name: "Fish Grading & Harvest Net", category: "equipment", price: ghs(38), unit: "per net", trend: "stable", source: fxLive ? "FX-adjusted estimate · live rate" : "Indicative estimate" },
          ];
        }

        return new Response(
          JSON.stringify({
            updatedAt: nowIso,
            location,
            usdToGhs: Number(usdToGhs.toFixed(2)),
            fxLive,
            shopCount,
            items: [...shopItems, ...liveItems],
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
            },
          }
        );
      },
    },
  },
});
