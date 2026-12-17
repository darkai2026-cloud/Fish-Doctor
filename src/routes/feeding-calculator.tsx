import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Calculator, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { PageSkeleton } from "@/components/PageSkeleton";
import { isAtLimit, incrementFeatureUsage } from "@/lib/usage-limits";
import { UpgradePrompt } from "@/components/UpgradePrompt";

export const Route = createFileRoute("/feeding-calculator")({
  head: () => ({
    meta: [
      { title: "Feeding Calculator — Fish Doctor" },
      { name: "description", content: "Calculate exactly how much feed your fish need daily." },
    ],
  }),
  component: FeedingCalculatorPage,
});

interface CalcResults {
  biomassKg: number;
  dailyKg: number;
  weeklyKg: number;
  monthlyKg: number;
  perSessionKg: number;
}

interface HistoryEntry {
  id: string;
  date: string;
  species: string;
  count: number;
  weightG: number;
  ratePercent: number;
  frequency: number;
  results: CalcResults;
}

const HISTORY_KEY = "feeding-history";
const MAX_HISTORY = 20;

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch { return []; }
}

function saveHistory(entries: HistoryEntry[]): void {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY))); } catch {}
}

function fmt(val: number, unit: "kg" | "g"): string {
  const v = unit === "g" ? val * 1000 : val;
  return v < 10 ? v.toFixed(2) : v.toFixed(1);
}

function FeedingCalculatorPage() {
  const [pageLoading, setPageLoading] = useState(true);
  useEffect(() => { setPageLoading(false); }, []);

  // Form state
  const [species, setSpecies] = useState("tilapia");
  const [fishCount, setFishCount] = useState("");
  const [weightG, setWeightG] = useState("");
  const [ratePercent, setRatePercent] = useState("");
  const [frequency, setFrequency] = useState("2");
  const [unit, setUnit] = useState<"kg" | "g">("kg");

  // Results
  const [results, setResults] = useState<CalcResults | null>(null);
  const [error, setError] = useState("");

  // History
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());

  // Accordion
  const [accordionOpen, setAccordionOpen] = useState(false);

  // Upgrade prompt
  const [showUpgrade, setShowUpgrade] = useState(false);

  if (pageLoading) return <PageSkeleton variant="feeding-calculator" />;

  function validate(): string {
    const c = Number(fishCount);
    const w = Number(weightG);
    const r = Number(ratePercent);
    const f = Number(frequency);
    if (!Number.isInteger(c) || c <= 0) return "Number of fish must be a positive integer.";
    if (w <= 0) return "Average fish weight must be greater than 0.";
    if (r < 0.1 || r > 10) return "Feeding rate must be between 0.1% and 10%.";
    if (![1, 2, 3, 4].includes(f)) return "Feeding frequency must be 1, 2, 3 or 4.";
    return "";
  }

  function handleCalculate(e: React.FormEvent) {
    e.preventDefault();
    const err = validate();
    if (err) { setError(err); return; }
    setError("");

    // Free-plan limit check
    if (isAtLimit("calc")) {
      setShowUpgrade(true);
      return;
    }

    const c = Number(fishCount);
    const w = Number(weightG);
    const r = Number(ratePercent);
    const f = Number(frequency);

    const biomassKg = (c * w) / 1000;
    const dailyKg = (biomassKg * r) / 100;
    const weeklyKg = dailyKg * 7;
    const monthlyKg = dailyKg * 30;
    const perSessionKg = dailyKg / f;

    setResults({
      biomassKg: Math.round(biomassKg * 1000) / 1000,
      dailyKg: Math.round(dailyKg * 1000) / 1000,
      weeklyKg: Math.round(weeklyKg * 1000) / 1000,
      monthlyKg: Math.round(monthlyKg * 1000) / 1000,
      perSessionKg: Math.round(perSessionKg * 1000) / 1000,
    });

    // Increment usage after successful calculation
    incrementFeatureUsage("calc");
  }

  function handleReset() {
    setSpecies("tilapia");
    setFishCount("");
    setWeightG("");
    setRatePercent("");
    setFrequency("2");
    setUnit("kg");
    setResults(null);
    setError("");
  }

  function handleSave() {
    if (!results) return;
    const entry: HistoryEntry = {
      id: crypto.randomUUID(),
      date: new Date().toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" }),
      species,
      count: Number(fishCount),
      weightG: Number(weightG),
      ratePercent: Number(ratePercent),
      frequency: Number(frequency),
      results,
    };
    const updated = [entry, ...history].slice(0, MAX_HISTORY);
    setHistory(updated);
    saveHistory(updated);
  }

  function handleDeleteHistory(id: string) {
    const updated = history.filter(e => e.id !== id);
    setHistory(updated);
    saveHistory(updated);
  }

  const inputCls = "w-full rounded-2xl border border-body/15 bg-card px-4 py-2.5 text-sm text-primary outline-none focus:border-primary/60";

  const speciesLabel: Record<string, string> = {
    tilapia: "Tilapia",
    catfish: "Catfish",
    other: "Other",
  };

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

        {/* Unit toggle */}
        <div className="mb-5 flex items-center justify-end gap-1 rounded-full border border-body/15 bg-card p-1 w-fit ml-auto">
          {(["kg", "g"] as const).map(u => (
            <button
              key={u}
              type="button"
              onClick={() => setUnit(u)}
              className={`rounded-full px-4 py-1 text-xs font-semibold transition-colors ${unit === u ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {u}
            </button>
          ))}
        </div>

        <form onSubmit={handleCalculate} className="space-y-4">

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Fish Species</label>
            <select value={species} onChange={e => setSpecies(e.target.value)} className={inputCls}>
              <option value="tilapia">Tilapia</option>
              <option value="catfish">Catfish</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Number of Fish</label>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              required
              value={fishCount}
              onChange={e => setFishCount(e.target.value)}
              placeholder="e.g. 1000"
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Average Fish Weight (g)</label>
            <input
              type="number"
              inputMode="decimal"
              min="0.1"
              step="any"
              required
              value={weightG}
              onChange={e => setWeightG(e.target.value)}
              placeholder="e.g. 100"
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Feeding Rate (% body weight/day)</label>
            <input
              type="number"
              inputMode="decimal"
              min="0.1"
              max="10"
              step="0.1"
              required
              value={ratePercent}
              onChange={e => setRatePercent(e.target.value)}
              placeholder="e.g. 3"
              className={inputCls}
            />
            <p className="mt-1 text-[11px] text-muted-foreground leading-relaxed">
              Appropriate feeding rate depends on species, size, feed type and farming conditions.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Feeding Frequency (times/day)</label>
            <select value={frequency} onChange={e => setFrequency(e.target.value)} className={inputCls}>
              <option value="1">1 — Once daily</option>
              <option value="2">2 — Twice daily</option>
              <option value="3">3 — Three times daily</option>
              <option value="4">4 — Four times daily</option>
            </select>
          </div>

          {error && (
            <p role="alert" className="text-xs text-urgent font-medium">{error}</p>
          )}

          <div className="flex gap-3">
            <button type="submit" className="flex-1 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-soft">
              Calculate
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-2xl border border-body/15 bg-card px-5 py-3 text-sm font-semibold text-primary shadow-soft"
            >
              Reset
            </button>
          </div>
        </form>

        {/* Results */}
        {results && (
          <section className="mt-6 space-y-3" aria-label="Calculation results">
            {/* Daily — most prominent */}
            <div className="rounded-3xl border border-mind/20 bg-mind/10 p-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-mind mb-1">Daily Feed Required</p>
              <p className="font-display text-5xl font-bold text-primary">
                {fmt(results.dailyKg, unit)} <span className="text-2xl">{unit}</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                For {Number(fishCount).toLocaleString()} {speciesLabel[species]} · {weightG}g avg weight · {ratePercent}% rate
              </p>
            </div>

            <div className="rounded-2xl border border-body/15 bg-card p-4 shadow-soft">
              <p className="text-xs font-semibold text-muted-foreground mb-3">All results ({unit})</p>
              <ul className="divide-y divide-body/10">
                <li className="flex items-center justify-between py-2">
                  <span className="text-sm text-primary">Total Biomass</span>
                  <span className="text-sm font-bold text-primary">{fmt(results.biomassKg, unit)} {unit}</span>
                </li>
                <li className="flex items-center justify-between py-2">
                  <span className="text-sm text-primary">Per Session ({frequency}×/day)</span>
                  <span className="text-sm font-bold text-primary">{fmt(results.perSessionKg, unit)} {unit}</span>
                </li>
                <li className="flex items-center justify-between py-2">
                  <span className="text-sm text-primary">Weekly</span>
                  <span className="text-sm font-bold text-primary">{fmt(results.weeklyKg, unit)} {unit}</span>
                </li>
                <li className="flex items-center justify-between py-2">
                  <span className="text-sm text-primary">Monthly</span>
                  <span className="text-sm font-bold text-primary">{fmt(results.monthlyKg, unit)} {unit}</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={handleSave}
              className="w-full rounded-2xl border border-body/15 bg-card py-3 text-sm font-semibold text-primary shadow-soft"
            >
              Save Calculation
            </button>
          </section>
        )}

        {/* How it works accordion */}
        <div className="mt-6 rounded-2xl border border-body/15 bg-card shadow-soft overflow-hidden">
          <button
            type="button"
            onClick={() => setAccordionOpen(o => !o)}
            className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-primary"
          >
            <span>How the calculation works</span>
            {accordionOpen ? <ChevronUp className="size-4 text-muted-foreground" /> : <ChevronDown className="size-4 text-muted-foreground" />}
          </button>
          {accordionOpen && (
            <div className="border-t border-body/10 px-4 py-3 text-xs text-muted-foreground leading-relaxed space-y-2">
              <p><strong className="text-primary">Total Biomass (kg)</strong> = Number of fish × Average weight (g) ÷ 1,000</p>
              <p><strong className="text-primary">Daily Feed (kg)</strong> = Total Biomass × Feeding Rate (%) ÷ 100</p>
              <p><strong className="text-primary">Weekly Feed</strong> = Daily Feed × 7</p>
              <p><strong className="text-primary">Monthly Feed</strong> = Daily Feed × 30</p>
              <p><strong className="text-primary">Feed Per Session</strong> = Daily Feed ÷ Feeding Frequency</p>
              <p className="pt-1 italic">Feed only what fish consume in 10–15 minutes. Adjust based on actual feeding response.</p>
            </div>
          )}
        </div>

        {/* Feeding History */}
        {history.length > 0 && (
          <section className="mt-6" aria-label="Feeding history">
            <h2 className="font-display text-base font-bold text-primary mb-3">Feeding History</h2>
            <div className="space-y-2">
              {history.map(entry => (
                <div key={entry.id} className="rounded-2xl border border-body/15 bg-card p-4 shadow-soft">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-primary">
                        {speciesLabel[entry.species] ?? entry.species} · {entry.count.toLocaleString()} fish · {entry.weightG}g
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {entry.date} · {entry.ratePercent}% rate · {entry.frequency}×/day
                      </p>
                      <p className="mt-1 text-xs font-medium text-primary">
                        Daily: {fmt(entry.results.dailyKg, unit)} {unit} · Monthly: {fmt(entry.results.monthlyKg, unit)} {unit}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteHistory(entry.id)}
                      aria-label="Delete entry"
                      className="shrink-0 grid size-7 place-items-center rounded-full text-muted-foreground hover:text-urgent hover:bg-urgent/10"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
      <UpgradePrompt open={showUpgrade} onClose={() => setShowUpgrade(false)} type="calc" />
    </div>
  );
}
