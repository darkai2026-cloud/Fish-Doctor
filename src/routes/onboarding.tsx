import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { compressImage } from "@/lib/media-utils";
import {
  loadAuthUser,
  loadFarmProfile,
  saveFarmProfile,
  type FarmProfile,
  type FishStockEntry,
} from "@/lib/farm-profile";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Set up your farm — Fish Doctor" },
      { name: "description", content: "Tell Fish Doctor about your ponds and fish." },
    ],
  }),
  component: OnboardingPage,
});

function OnboardingPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [farmName, setFarmName] = useState("");
  const [pondImage, setPondImage] = useState<string | undefined>(undefined);
  const [pondCount, setPondCount] = useState("");
  const [fishStock, setFishStock] = useState<FishStockEntry[]>([{ species: "", count: "" }]);
  const [restockedAt, setRestockedAt] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const user = loadAuthUser();
    if (!user) {
      void navigate({ to: "/signup", replace: true });
      return;
    }
    const existing = loadFarmProfile();
    if (existing?.onboarded) {
      void navigate({ to: "/", replace: true });
    }
  }, [navigate]);

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const compressed = await compressImage(file, 1024);
      setPondImage(compressed);
    } catch {
      toast.error("Could not load that image.");
    }
  }

  function updateFishRow(index: number, field: keyof FishStockEntry, value: string) {
    setFishStock(prev => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  function addFishRow() {
    setFishStock(prev => [...prev, { species: "", count: "" }]);
  }

  function removeFishRow(index: number) {
    setFishStock(prev => (prev.length <= 1 ? [{ species: "", count: "" }] : prev.filter((_, i) => i !== index)));
  }

  async function submitProfile(skip = false) {
    setSaving(true);
    const user = loadAuthUser();

    const cleanStock = fishStock
      .map(f => ({ species: f.species.trim(), count: f.count.trim() }))
      .filter(f => f.species || f.count);

    const totalFish = cleanStock.reduce((sum, f) => sum + (Number(f.count) || 0), 0);
    const summaryNames = cleanStock
      .map(f => (f.count ? `${f.species || "Fish"} (${f.count})` : f.species))
      .join(", ");

    const profile: FarmProfile = skip
      ? { farmName: "", onboarded: true }
      : {
          farmName: farmName.trim(),
          pondImage,
          pondCount: pondCount.trim() || undefined,
          fishCount: totalFish > 0 ? String(totalFish) : undefined,
          fishNames: summaryNames || undefined,
          fishStock: cleanStock.length > 0 ? cleanStock : undefined,
          restockedAt: restockedAt || undefined,
          onboarded: true,
        };

    saveFarmProfile(profile);
    if (user) {
      try {
        await fetch("/api/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.id, ...profile }),
        });
      } catch {}
    }
    setSaving(false);
    void navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto flex min-h-dvh max-w-[420px] flex-col bg-linear-to-b from-surface to-background px-5 pt-6 pb-8">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-xl font-bold text-primary">Your Farm</h1>
          <button
            type="button"
            onClick={() => void submitProfile(true)}
            disabled={saving}
            className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-card hover:text-primary"
          >
            Skip
          </button>
        </div>

        <form
          onSubmit={e => { e.preventDefault(); void submitProfile(false); }}
          className="mt-5 flex-1 space-y-5"
        >
          {/* Pond photo */}
          <div>
            {pondImage ? (
              <div className="relative overflow-hidden rounded-3xl border border-body/15 shadow-soft">
                <img src={pondImage} alt="Your pond" className="h-40 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPondImage(undefined)}
                  aria-label="Remove pond photo"
                  className="absolute right-3 top-3 grid size-7 place-items-center rounded-full bg-black/60 text-white"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full items-center gap-3 rounded-3xl border border-body/15 bg-card px-4 py-4 text-left shadow-soft transition-colors hover:bg-card/80"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-mind/12 text-mind">
                  <Camera className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-primary">Add a pond photo</p>
                  <p className="text-xs text-muted-foreground">Optional</p>
                </div>
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoPick} />
          </div>

          <div className="space-y-4 rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
            <div>
              <label htmlFor="farm-name" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Farm name
              </label>
              <input
                id="farm-name"
                type="text"
                value={farmName}
                onChange={e => setFarmName(e.target.value)}
                placeholder="e.g. Volta Tilapia Farm"
                className="w-full rounded-2xl border border-body/15 bg-background px-3.5 py-2.5 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pond-count" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Number of ponds
                </label>
                <input
                  id="pond-count"
                  type="number"
                  min="0"
                  value={pondCount}
                  onChange={e => setPondCount(e.target.value)}
                  placeholder="e.g. 3"
                  className="w-full rounded-2xl border border-body/15 bg-background px-3.5 py-2.5 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
                />
              </div>

              <div>
                <label htmlFor="restocked-at" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Last restocked
                </label>
                <input
                  id="restocked-at"
                  type="date"
                  value={restockedAt}
                  onChange={e => setRestockedAt(e.target.value)}
                  className="w-full rounded-2xl border border-body/15 bg-background px-3 py-2.5 text-sm text-primary outline-none focus:border-primary"
                />
              </div>
            </div>
          </div>

          {/* Fish types and counts */}
          <div className="rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Fish types &amp; numbers</span>
              <button
                type="button"
                onClick={addFishRow}
                className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/15"
              >
                <Plus className="size-3" />
                Add fish type
              </button>
            </div>

            <div className="space-y-2.5">
              {fishStock.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={row.species}
                    onChange={e => updateFishRow(idx, "species", e.target.value)}
                    placeholder="Fish type (e.g. Tilapia)"
                    className="min-w-0 flex-1 rounded-2xl border border-body/15 bg-background px-3 py-2.5 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
                  />
                  <input
                    type="number"
                    min="0"
                    value={row.count}
                    onChange={e => updateFishRow(idx, "count", e.target.value)}
                    placeholder="Qty"
                    className="w-24 rounded-2xl border border-body/15 bg-background px-3 py-2.5 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
                  />
                  {fishStock.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeFishRow(idx)}
                      aria-label="Remove fish type"
                      className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-urgent/10 hover:text-urgent"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-soft transition-transform active:scale-[0.99] disabled:opacity-50"
          >
            {saving ? "Saving…" : "Continue"}
          </button>
        </form>
      </div>
    </div>
  );
}
