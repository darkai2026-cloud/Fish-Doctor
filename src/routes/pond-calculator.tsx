import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Waves } from "lucide-react";
import { PageSkeleton } from "@/components/PageSkeleton";

export const Route = createFileRoute("/pond-calculator")({
  head: () => ({
    meta: [
      { title: "Pond Calculator — Fish Doctor" },
      { name: "description", content: "Calculate pond surface area, water volume, and stocking capacity." },
    ],
  }),
  component: PondCalculatorPage,
});

type PondType = "rectangular" | "circular" | "oval";

interface PondResults {
  areaSqM: number;
  volumeM3: number;
  litres: number;
  stockingKg: number;
}

function fmtNum(n: number): string {
  return n < 100 ? n.toFixed(2) : n.toFixed(1);
}

function PondCalculatorPage() {
  const [pageLoading, setPageLoading] = useState(true);
  useEffect(() => { setPageLoading(false); }, []);

  const [pondType, setPondType] = useState<PondType>("rectangular");

  // Rectangular / Oval
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  const [depth, setDepth] = useState("");

  // Circular
  const [diameter, setDiameter] = useState("");

  // Stocking density
  const [density, setDensity] = useState("10");

  const [results, setResults] = useState<PondResults | null>(null);
  const [error, setError] = useState("");

  if (pageLoading) return <PageSkeleton variant="generic" />;

  const inputCls = "w-full rounded-2xl border border-body/15 bg-card px-4 py-2.5 text-sm text-primary outline-none focus:border-primary/60";

  function validate(): string {
    const d = Number(depth);
    if (d <= 0) return "Depth must be greater than 0.";
    if (pondType === "rectangular" || pondType === "oval") {
      const l = Number(length);
      const w = Number(width);
      if (l <= 0) return "Length must be greater than 0.";
      if (w <= 0) return "Width must be greater than 0.";
    }
    if (pondType === "circular") {
      const dia = Number(diameter);
      if (dia <= 0) return "Diameter must be greater than 0.";
    }
    const den = Number(density);
    if (den <= 0) return "Stocking density must be greater than 0.";
    return "";
  }

  function handleCalculate(e: React.FormEvent) {
    e.preventDefault();
    const err = validate();
    if (err) { setError(err); return; }
    setError("");

    const d = Number(depth);
    const den = Number(density);
    let areaSqM = 0;
    let volumeM3 = 0;

    if (pondType === "rectangular") {
      const l = Number(length);
      const w = Number(width);
      areaSqM = l * w;
      volumeM3 = l * w * d;
    } else if (pondType === "circular") {
      const r = Number(diameter) / 2;
      areaSqM = Math.PI * r * r;
      volumeM3 = areaSqM * d;
    } else {
      // oval
      const l = Number(length);
      const w = Number(width);
      areaSqM = Math.PI * (l / 2) * (w / 2);
      volumeM3 = areaSqM * d;
    }

    const litres = volumeM3 * 1000;
    const stockingKg = areaSqM * den;

    setResults({
      areaSqM: Math.round(areaSqM * 100) / 100,
      volumeM3: Math.round(volumeM3 * 100) / 100,
      litres: Math.round(litres * 10) / 10,
      stockingKg: Math.round(stockingKg * 10) / 10,
    });
  }

  function handleReset() {
    setLength(""); setWidth(""); setDepth(""); setDiameter(""); setDensity("10");
    setResults(null); setError("");
  }

  const pondTypes: { key: PondType; label: string }[] = [
    { key: "rectangular", label: "Rectangular" },
    { key: "circular",    label: "Circular" },
    { key: "oval",        label: "Oval" },
  ];

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">

        <header className="flex items-center gap-3 mb-6">
          <Link to="/" aria-label="Back" className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft shrink-0">
            <ArrowLeft className="size-5" />
          </Link>
          <div className="flex items-center gap-2">
            <Waves className="size-5 text-mind" />
            <h1 className="font-display text-lg font-bold text-primary">Pond Calculator</h1>
          </div>
        </header>

        {/* Pond type selector */}
        <div className="mb-5 flex rounded-2xl border border-body/15 bg-card p-1 gap-1">
          {pondTypes.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => { setPondType(key); setResults(null); setError(""); }}
              className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors ${pondType === key ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleCalculate} className="space-y-4">

          {(pondType === "rectangular" || pondType === "oval") && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Length (m)</label>
                <input type="number" inputMode="decimal" min="0.01" step="any" required value={length} onChange={e => setLength(e.target.value)} placeholder="e.g. 10" className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Width (m)</label>
                <input type="number" inputMode="decimal" min="0.01" step="any" required value={width} onChange={e => setWidth(e.target.value)} placeholder="e.g. 5" className={inputCls} />
              </div>
            </>
          )}

          {pondType === "circular" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Diameter (m)</label>
              <input type="number" inputMode="decimal" min="0.01" step="any" required value={diameter} onChange={e => setDiameter(e.target.value)} placeholder="e.g. 8" className={inputCls} />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Depth (m)</label>
            <input type="number" inputMode="decimal" min="0.01" step="any" required value={depth} onChange={e => setDepth(e.target.value)} placeholder="e.g. 1.5" className={inputCls} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Stocking Density (kg/m²)</label>
            <input type="number" inputMode="decimal" min="0.1" step="0.1" required value={density} onChange={e => setDensity(e.target.value)} placeholder="e.g. 10" className={inputCls} />
            <p className="mt-1 text-[11px] text-muted-foreground">Default 10 kg/m². Adjust for your species and management system.</p>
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

        {results && (
          <section className="mt-6 space-y-3" aria-label="Pond calculation results">
            <div className="rounded-3xl border border-mind/20 bg-mind/10 p-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-mind mb-1">Water Capacity</p>
              <p className="font-display text-5xl font-bold text-primary">
                {fmtNum(results.litres).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} <span className="text-2xl">L</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground capitalize">{pondType} pond</p>
            </div>

            <div className="rounded-2xl border border-body/15 bg-card p-4 shadow-soft">
              <ul className="divide-y divide-body/10">
                <li className="flex items-center justify-between py-2">
                  <span className="text-sm text-primary">Surface Area</span>
                  <span className="text-sm font-bold text-primary">{fmtNum(results.areaSqM)} m²</span>
                </li>
                <li className="flex items-center justify-between py-2">
                  <span className="text-sm text-primary">Water Volume</span>
                  <span className="text-sm font-bold text-primary">{fmtNum(results.volumeM3)} m³</span>
                </li>
                <li className="flex items-center justify-between py-2">
                  <span className="text-sm text-primary">Water Capacity</span>
                  <span className="text-sm font-bold text-primary">{fmtNum(results.litres).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} L</span>
                </li>
                <li className="flex items-center justify-between py-2">
                  <span className="text-sm text-primary">Stocking Capacity</span>
                  <span className="text-sm font-bold text-primary">{fmtNum(results.stockingKg)} kg</span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-body/10 bg-card/60 p-4">
              <p className="text-xs text-muted-foreground leading-relaxed">
                <strong>Note:</strong> Water capacity is an estimate assuming straight-sided ponds with uniform depth. Actual capacity varies with pond shape and slope.
              </p>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
