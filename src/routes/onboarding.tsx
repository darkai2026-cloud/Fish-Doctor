import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Plus, X } from "lucide-react";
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
      { title: "Setup — Fish Doctor" },
      { name: "description", content: "Set up your farm profile." },
    ],
  }),
  component: OnboardingPage,
});

const TOTAL_STEPS = 4;

function OnboardingPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(0);
  const [farmName, setFarmName] = useState("");
  const [pondImage, setPondImage] = useState<string | undefined>(undefined);
  const [pondCount, setPondCount] = useState("");
  const [restockedAt, setRestockedAt] = useState("");
  const [fishStock, setFishStock] = useState<FishStockEntry[]>([{ species: "", count: "" }]);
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

  async function finish(skipAll = false) {
    setSaving(true);
    const user = loadAuthUser();

    const cleanStock = fishStock
      .map(f => ({ species: f.species.trim(), count: f.count.trim() }))
      .filter(f => f.species || f.count);

    const totalFish = cleanStock.reduce((sum, f) => sum + (Number(f.count) || 0), 0);
    const summaryNames = cleanStock
      .map(f => (f.count ? `${f.species || "Fish"} (${f.count})` : f.species))
      .join(", ");

    const profile: FarmProfile = skipAll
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
      <div className="mx-auto flex min-h-dvh max-w-[420px] flex-col px-6 pt-6 pb-8">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep(s => s - 1)}
              aria-label="Back"
              className="grid size-9 place-items-center rounded-full text-primary hover:bg-card"
            >
              <ArrowLeft className="size-5" />
            </button>
          ) : (
            <span className="size-9" />
          )}

          <div className="flex flex-1 gap-1.5">
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  i <= step ? "bg-primary" : "bg-body/15"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => void finish(true)}
            disabled={saving}
            className="px-2 py-1 text-xs font-medium text-muted-foreground hover:text-primary"
          >
            Skip
          </button>
        </div>

        {/* Step content */}
        <div className="my-auto py-10">
          {step === 0 && (
            <div>
              <h1 className="font-display text-2xl font-bold text-primary">
                What’s your farm name?
              </h1>
              <input
                type="text"
                autoFocus
                value={farmName}
                onChange={e => setFarmName(e.target.value)}
                placeholder="e.g. Volta Tilapia Farm"
                className="mt-6 w-full border-b-2 border-body/20 bg-transparent pb-3 text-lg text-primary outline-none placeholder:text-muted-foreground/50 focus:border-primary"
              />
            </div>
          )}

          {step === 1 && (
            <div>
              <h1 className="font-display text-2xl font-bold text-primary">
                Add a photo of your pond
              </h1>
              <div className="mt-6">
                {pondImage ? (
                  <div className="relative overflow-hidden rounded-3xl">
                    <img src={pondImage} alt="Your pond" className="h-52 w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPondImage(undefined)}
                      aria-label="Remove photo"
                      className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-black/60 text-white"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex h-44 w-full flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-body/25 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    <Camera className="size-6" />
                    Choose photo
                  </button>
                )}
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoPick} />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <h1 className="font-display text-2xl font-bold text-primary">
                How many ponds?
              </h1>
              <input
                type="number"
                min="0"
                autoFocus
                value={pondCount}
                onChange={e => setPondCount(e.target.value)}
                placeholder="e.g. 3"
                className="w-full border-b-2 border-body/20 bg-transparent pb-3 text-lg text-primary outline-none placeholder:text-muted-foreground/50 focus:border-primary"
              />
              <div>
                <label htmlFor="restock-date" className="block text-xs font-medium text-muted-foreground">
                  Last restocked (optional)
                </label>
                <input
                  id="restock-date"
                  type="date"
                  value={restockedAt}
                  onChange={e => setRestockedAt(e.target.value)}
                  className="mt-2 w-full border-b-2 border-body/20 bg-transparent pb-2.5 text-base text-primary outline-none focus:border-primary"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h1 className="font-display text-2xl font-bold text-primary">
                What fish do you have?
              </h1>
              <div className="mt-6 space-y-3">
                {fishStock.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2.5">
                    <input
                      type="text"
                      value={row.species}
                      onChange={e => updateFishRow(idx, "species", e.target.value)}
                      placeholder="Fish type (e.g. Tilapia)"
                      className="min-w-0 flex-1 border-b border-body/20 bg-transparent py-2.5 text-base text-primary outline-none placeholder:text-muted-foreground/50 focus:border-primary"
                    />
                    <input
                      type="number"
                      min="0"
                      value={row.count}
                      onChange={e => updateFishRow(idx, "count", e.target.value)}
                      placeholder="Qty"
                      className="w-20 border-b border-body/20 bg-transparent py-2.5 text-base text-primary outline-none placeholder:text-muted-foreground/50 focus:border-primary"
                    />
                    {fishStock.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setFishStock(prev => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove"
                        className="grid size-8 shrink-0 place-items-center text-muted-foreground hover:text-urgent"
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => setFishStock(prev => [...prev, { species: "", count: "" }])}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary"
                >
                  <Plus className="size-4" />
                  Add another fish
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom action */}
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            if (step < TOTAL_STEPS - 1) {
              setStep(s => s + 1);
            } else {
              void finish(false);
            }
          }}
          className="w-full rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-50"
        >
          {saving ? "Saving…" : step < TOTAL_STEPS - 1 ? "Next" : "Done"}
        </button>
      </div>
    </div>
  );
}
