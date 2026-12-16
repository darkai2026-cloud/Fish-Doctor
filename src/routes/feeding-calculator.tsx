import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Calculator } from "lucide-react";

export const Route = createFileRoute("/feeding-calculator")({
  head: () => ({
    meta: [
      { title: "Feeding Calculator — Fish Doctor" },
      { name: "description", content: "Calculate exactly how much feed your fish need daily." },
    ],
  }),
  component: FeedingCalculatorPage,
});

interface FeedRates {
  [species: string]: { [sizeRange: string]: number };
}

// Recommended feeding rates (% of body weight per day) by species and size
const FEED_RATES: FeedRates = {
  tilapia: {
    "< 10g (fry)": 10,
    "10–50g (fingerling)": 5,
    "50–150g (juvenile)": 4,
    "150–300g (grower)": 3,
    "> 300g (adult)": 2,
  },
  catfish: {
    "< 10g (fry)": 8,
    "10–50g (fingerling)": 6,
    "50–150g (juvenile)": 5,
    "150–300g (grower)": 4,
    "> 300g (adult)": 3,
  },
  carp: {
    "< 10g": 8,
    "10–50g": 5,
    "50–150g": 4,
    "150–300g": 3,
    "> 300g": 2,
  },
  catla: { "< 50g": 6, "50–200g": 4, "> 200g": 2.5 },
  rohu: { "< 50g": 6, "50–200g": 4, "> 200g": 2.5 },
  salmon: { "< 10g": 5, "10–100g": 3, "> 100g": 1.5 },
  other: { "any size": 3 },
};

const SPECIES_LABELS: Record<string, string> = {
  tilapia: "Tilapia",
  catfish: "African Catfish",
  carp: "Common Carp",
  catla: "Catla",
  rohu: "Rohu",
  salmon: "Salmon / Trout",
  other: "Other",
};

// Temperature adjustment (high temp = slightly less feed, low = less feed too)
function tempAdjustment(tempC: number): number {
  if (tempC < 18) return 0.6;
  if (tempC < 22) return 0.8;
  if (tempC >= 22 && tempC <= 30) return 1.0;
  if (tempC > 30 && tempC <= 33) return 0.9;
  return 0.7; // > 33°C, reduce feeding
}

function tempAdvice(tempC: number): string {
  if (tempC < 18) return `Water is cold (${tempC}°C) — fish metabolism slows down. Reduce feed by ~40% and use sinking pellets.`;
  if (tempC < 22) return `Water is cool (${tempC}°C) — feed 20% less than normal.`;
  if (tempC >= 22 && tempC <= 30) return `Temperature is ideal (${tempC}°C) — normal feeding applies.`;
  if (tempC > 30 && tempC <= 33) return `Water is warm (${tempC}°C) — reduce feed by ~10% and check oxygen levels.`;
  return `Water is very hot (${tempC}°C) — reduce feed by 30%+ and boost aeration urgently.`;
}

export default function FeedingCalculatorPage() {
  const [species, setSpecies] = useState("tilapia");
  const [fishCount, setFishCount] = useState("");
  const [avgWeight, setAvgWeight] = useState("");
  const [sizeKey, setSizeKey] = useState("");
  const [customRate, setCustomRate] = useState("");
  const [waterTemp, setWaterTemp] = useState("");
  const [result, setResult] = useState<null | {
    dailyKg: number;
    morningKg: number;
    eveningKg: number;
    weeklyKg: number;
    monthlyKg: number;
    effectiveRate: number;
    tempAdj: number;
  }>(null);

  const sizeOptions = Object.keys(FEED_RATES[species] ?? {});

  function calculate(e: React.FormEvent) {
    e.preventDefault();
    const count = Number(fishCount);
    const weight = Number(avgWeight); // grams
    const tempC = waterTemp ? Number(waterTemp) : 27;
    const tempAdj = tempAdjustment(tempC);
    const baseRate = customRate
      ? Number(customRate)
      : (sizeKey ? (FEED_RATES[species]?.[sizeKey] ?? 3) : 3);
    const effectiveRate = baseRate * tempAdj;

    const totalWeightKg = (count * weight) / 1000;
    const dailyKg = (totalWeightKg * effectiveRate) / 100;

    setResult({
      dailyKg: Math.round(dailyKg * 100) / 100,
      morningKg: Math.round(dailyKg * 0.6 * 100) / 100,
      eveningKg: Math.round(dailyKg * 0.4 * 100) / 100,
      weeklyKg: Math.round(dailyKg * 7 * 10) / 10,
      monthlyKg: Math.round(dailyKg * 30 * 10) / 10,
      effectiveRate: Math.round(effectiveRate * 10) / 10,
      tempAdj,
    });
  }

  const inputCls = "w-full rounded-2xl border border-body/15 bg-card px-4 py-2.5 text-sm text-primary outline-none focus:border-primary";
  const selectCls = "w-full rounded-2xl border border-body/15 bg-card px-4 py-2.5 text-sm text-primary outline-none focus:border-primary";

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
        <header className="flex items-center gap-3 mb-6">
          <Link to="/" aria-label="Back" className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft shrink-0">
            <ArrowLeft className="size-5" />
          </Link>
          <div className="flex items-center gap-2">
            <Calculator className="size-5 text-mind" />
            <h1 className="font-display text-lg font-bold text-primary">Feeding Calculator</h1>
          </div>
        </header>

        <form onSubmit={calculate} className="space-y-4">
          {/* Species */}
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Fish species</label>
            <select value={species} onChange={e => { setSpecies(e.target.value); setSizeKey(""); }} className={selectCls}>
              {Object.entries(SPECIES_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          {/* Fish count */}
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Number of fish</label>
            <input type="number" inputMode="numeric" min="1" required value={fishCount} onChange={e => setFishCount(e.target.value)} placeholder="e.g. 1000" className={inputCls} />
          </div>

          {/* Average weight */}
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Average fish weight (grams)</label>
            <input type="number" inputMode="decimal" min="0.1" step="any" required value={avgWeight} onChange={e => setAvgWeight(e.target.value)} placeholder="e.g. 50" className={inputCls} />
          </div>

          {/* Size range → auto feeding rate */}
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Fish size range (sets recommended feeding rate)</label>
            <select value={sizeKey} onChange={e => { setSizeKey(e.target.value); setCustomRate(""); }} className={selectCls}>
              <option value="">— select size —</option>
              {sizeOptions.map(k => (
                <option key={k} value={k}>{k} → {FEED_RATES[species]?.[k]}% per day</option>
              ))}
            </select>
          </div>

          {/* Custom rate override */}
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Or enter custom feeding rate (% of body weight/day)
            </label>
            <input type="number" inputMode="decimal" min="0.1" max="20" step="0.1" value={customRate} onChange={e => { setCustomRate(e.target.value); setSizeKey(""); }} placeholder="e.g. 3 (overrides size range above)" className={inputCls} />
          </div>

          {/* Water temperature */}
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Water temperature °C <span className="text-muted-foreground/60">(adjusts rate)</span>
            </label>
            <input type="number" inputMode="decimal" min="10" max="40" step="0.5" value={waterTemp} onChange={e => setWaterTemp(e.target.value)} placeholder="e.g. 27 (default)" className={inputCls} />
          </div>

          <button
            type="submit"
            disabled={!fishCount || !avgWeight || (!sizeKey && !customRate)}
            className="w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-soft disabled:opacity-40"
          >
            Calculate
          </button>
        </form>

        {result && (
          <section className="mt-6 space-y-3">
            {/* Main result */}
            <div className="rounded-3xl border border-mind/20 bg-mind/10 p-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-mind mb-1">Recommended Daily Feed</p>
              <p className="font-display text-5xl font-bold text-primary">{result.dailyKg} <span className="text-2xl">kg</span></p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                For {Number(fishCount).toLocaleString()} fish weighing {avgWeight}g each · effective rate {result.effectiveRate}%/day
              </p>
              {waterTemp && result.tempAdj !== 1 && (
                <p className="mt-2 text-xs font-medium text-warn">{tempAdvice(Number(waterTemp))}</p>
              )}
            </div>

            {/* Feed split */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-body/15 bg-card p-4 text-center shadow-soft">
                <p className="text-xs text-muted-foreground">Morning (60%)</p>
                <p className="mt-1 text-xl font-bold text-primary">{result.morningKg} kg</p>
              </div>
              <div className="rounded-2xl border border-body/15 bg-card p-4 text-center shadow-soft">
                <p className="text-xs text-muted-foreground">Evening (40%)</p>
                <p className="mt-1 text-xl font-bold text-primary">{result.eveningKg} kg</p>
              </div>
            </div>

            {/* Estimates */}
            <div className="rounded-2xl border border-body/15 bg-card p-4 shadow-soft">
              <p className="text-xs font-semibold text-muted-foreground mb-3">Feed estimates</p>
              <ul className="divide-y divide-body/10">
                <li className="flex items-center justify-between py-2">
                  <span className="text-sm text-primary">Weekly</span>
                  <span className="text-sm font-bold text-primary">{result.weeklyKg} kg</span>
                </li>
                <li className="flex items-center justify-between py-2">
                  <span className="text-sm text-primary">Monthly</span>
                  <span className="text-sm font-bold text-primary">{result.monthlyKg} kg</span>
                </li>
              </ul>
            </div>

            {/* Guidance note */}
            <div className="rounded-2xl border border-body/10 bg-card/60 p-4">
              <p className="text-xs text-muted-foreground leading-relaxed">
                <strong>Adjust as you go:</strong> Feed only what fish consume in 10–15 minutes. If feed is left over, reduce the amount. If fish eat quickly and crowd the surface, increase slightly. Always observe feeding response.
              </p>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
