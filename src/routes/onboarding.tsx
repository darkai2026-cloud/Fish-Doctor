import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, Fish, X } from "lucide-react";
import { toast } from "sonner";
import { compressImage } from "@/lib/media-utils";
import {
  loadAuthUser,
  loadFarmProfile,
  saveFarmProfile,
  type FarmProfile,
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
  const [fishCount, setFishCount] = useState("");
  const [fishNames, setFishNames] = useState("");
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

  async function submitProfile(skip = false) {
    setSaving(true);
    const user = loadAuthUser();
    const profile: FarmProfile = skip
      ? { farmName: "", onboarded: true }
      : {
          farmName: farmName.trim(),
          pondImage,
          pondCount: pondCount.trim() || undefined,
          fishCount: fishCount.trim() || undefined,
          fishNames: fishNames.trim() || undefined,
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
    toast.success("Farm profile saved! Fish Doctor is tailored for you.");
    void navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto flex min-h-dvh max-w-[420px] flex-col bg-linear-to-b from-surface to-background px-5 pt-6 pb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-mind/15 text-mind">
              <Fish className="size-5" />
            </span>
            <span className="font-display text-base font-bold text-primary">Fish Doctor</span>
          </div>
          <button
            type="button"
            onClick={() => void submitProfile(true)}
            disabled={saving}
            className="text-xs font-semibold text-muted-foreground hover:text-primary"
          >
            Skip
          </button>
        </div>

        <div className="mt-6">
          <h1 className="font-display text-2xl font-bold tracking-tight text-primary">
            Tell us about your farm
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            All fields are optional — Fish Doctor uses this to tailor advice to your ponds.
          </p>
        </div>

        <form
          onSubmit={e => { e.preventDefault(); void submitProfile(false); }}
          className="mt-6 flex-1 space-y-4"
        >
          {/* Optional pond image */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Pond photo (optional — shown on your home card)
            </span>
            {pondImage ? (
              <div className="relative overflow-hidden rounded-2xl border border-body/15 shadow-soft">
                <img src={pondImage} alt="Your pond" className="h-36 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPondImage(undefined)}
                  aria-label="Remove pond photo"
                  className="absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-full bg-urgent text-white shadow"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-dashed border-body/25 bg-card/70 py-6 text-sm font-medium text-primary transition-colors hover:bg-card"
              >
                <Camera className="size-5 text-mind" />
                Upload a photo of your pond
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoPick} />
          </div>

          <div>
            <label htmlFor="farm-name" className="mb-1 block text-xs font-medium text-muted-foreground">
              Farm name (shown at top left)
            </label>
            <input
              id="farm-name"
              type="text"
              value={farmName}
              onChange={e => setFarmName(e.target.value)}
              placeholder="e.g. Volta Tilapia Farm"
              className="w-full rounded-2xl border border-body/15 bg-card px-4 py-3 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pond-count" className="mb-1 block text-xs font-medium text-muted-foreground">
                Number of ponds
              </label>
              <input
                id="pond-count"
                type="number"
                min="0"
                value={pondCount}
                onChange={e => setPondCount(e.target.value)}
                placeholder="e.g. 3"
                className="w-full rounded-2xl border border-body/15 bg-card px-4 py-3 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
              />
            </div>

            <div>
              <label htmlFor="fish-count" className="mb-1 block text-xs font-medium text-muted-foreground">
                Number of fish
              </label>
              <input
                id="fish-count"
                type="number"
                min="0"
                value={fishCount}
                onChange={e => setFishCount(e.target.value)}
                placeholder="e.g. 1500"
                className="w-full rounded-2xl border border-body/15 bg-card px-4 py-3 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label htmlFor="fish-names" className="mb-1 block text-xs font-medium text-muted-foreground">
              Fish species / names
            </label>
            <input
              id="fish-names"
              type="text"
              value={fishNames}
              onChange={e => setFishNames(e.target.value)}
              placeholder="e.g. Nile Tilapia, Catfish"
              className="w-full rounded-2xl border border-body/15 bg-card px-4 py-3 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
            />
          </div>

          <div>
            <label htmlFor="restocked-at" className="mb-1 block text-xs font-medium text-muted-foreground">
              When did you last restock?
            </label>
            <input
              id="restocked-at"
              type="date"
              value={restockedAt}
              onChange={e => setRestockedAt(e.target.value)}
              className="w-full rounded-2xl border border-body/15 bg-card px-4 py-3 text-sm text-primary outline-none focus:border-primary"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-2 w-full rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-soft transition-transform hover:opacity-95 active:scale-[0.99] disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save & Continue"}
          </button>
        </form>
      </div>
    </div>
  );
}
