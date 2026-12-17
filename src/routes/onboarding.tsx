import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Check, MapPin, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { compressImage } from "@/lib/media-utils";
import {
  loadAuthUser,
  loadFarmProfile,
  saveFarmProfile,
  saveUserRegion,
  type FarmProfile,
  type FishStockEntry,
} from "@/lib/farm-profile";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Setup — Fish Doctor" },
      { name: "description", content: "Set up your pond and fish profile." },
    ],
  }),
  component: OnboardingPage,
});

const TOTAL_STEPS = 5;

function OnboardingPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(0);
  const [farmName, setFarmName] = useState("");
  const [fishStock, setFishStock] = useState<FishStockEntry[]>([{ species: "", count: "" }]);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number; label?: string } | null>(null);
  const [manualLocation, setManualLocation] = useState("");
  const [locBusy, setLocBusy] = useState(false);
  const [pondImage, setPondImage] = useState<string | undefined>(undefined);
  const [pondCount, setPondCount] = useState("");
  const [restockedAt, setRestockedAt] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const user = loadAuthUser();
    if (!user) {
      void navigate({ to: "/signup", replace: true });
      return;
    }
    const existing = loadFarmProfile();
    if (existing?.onboarded && existing.farmName?.trim()) {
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

  async function fallbackIpLocation() {
    try {
      const res = await fetch("/api/location", { signal: AbortSignal.timeout(7000) });
      const data = (await res.json()) as {
        ok?: boolean;
        latitude?: number;
        longitude?: number;
        label?: string;
      };
      if (typeof data.latitude === "number" && typeof data.longitude === "number") {
        const label = data.label || "Your area";
        setCoords({ latitude: data.latitude, longitude: data.longitude, label });
        setManualLocation(label);
        toast.success(`Location set: ${label}`);
        return;
      }
    } catch {}
    toast.error("Could not detect location automatically — you can type your city below.");
  }

  function requestLocation() {
    setLocBusy(true);
    if (!navigator.geolocation) {
      void fallbackIpLocation().finally(() => setLocBusy(false));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async pos => {
        const latitude = pos.coords.latitude;
        const longitude = pos.coords.longitude;
        let label = `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
            { signal: AbortSignal.timeout(5000) }
          );
          if (res.ok) {
            const data = (await res.json()) as {
              address?: { city?: string; town?: string; state?: string; country?: string };
            };
            const city = data.address?.city || data.address?.town || data.address?.state;
            const country = data.address?.country;
            if (city || country) label = [city, country].filter(Boolean).join(", ");
          }
        } catch {}
        setCoords({ latitude, longitude, label });
        setManualLocation(label);
        setLocBusy(false);
        toast.success(`Location saved: ${label}`);
      },
      () => {
        void fallbackIpLocation().finally(() => setLocBusy(false));
      },
      { timeout: 8000, maximumAge: 300000 }
    );
  }

  // Steps: 0=farmName, 1=fishStock, 2=pondPhoto, 3=pondCount, 4=location (required, last)
  function handleNext() {
    if (step === 0 && !farmName.trim()) {
      toast.error("Please enter your pond or farm name.");
      return;
    }
    if (step === 1 && !fishStock.some(f => f.species.trim().length > 0)) {
      toast.error("Please enter at least one fish name or species.");
      return;
    }
    if (step === TOTAL_STEPS - 1) {
      // Last step: location is required
      const locationValue = manualLocation.trim() || coords?.label;
      if (!locationValue) {
        toast.error("Please select or enter your location to continue.");
        return;
      }
      void finish();
      return;
    }
    setStep(s => s + 1);
  }

  async function finish() {
    setSaving(true);
    const user = loadAuthUser();

    const cleanStock = fishStock
      .map(f => ({ species: f.species.trim(), count: f.count.trim() }))
      .filter(f => f.species);

    const totalFish = cleanStock.reduce((sum, f) => sum + (Number(f.count) || 0), 0);
    const summaryNames = cleanStock
      .map(f => (f.count ? `${f.species} (${f.count})` : f.species))
      .join(", ");

    const locationLabel = manualLocation.trim() || coords?.label;

    const profile: FarmProfile = {
      farmName: farmName.trim(),
      pondImage,
      pondCount: pondCount.trim() || undefined,
      fishCount: totalFish > 0 ? String(totalFish) : undefined,
      fishNames: summaryNames || undefined,
      fishStock: cleanStock,
      restockedAt: restockedAt || undefined,
      latitude: coords?.latitude,
      longitude: coords?.longitude,
      locationLabel,
      onboarded: true,
    };

    saveFarmProfile(profile);

    // Store region based on location label
    if (locationLabel) {
      saveUserRegion(locationLabel);
    }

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

  // Location step is last (step 4) and required
  const locationValue = manualLocation.trim() || coords?.label;
  const canProceed =
    step === 0
      ? farmName.trim().length > 0
      : step === 1
        ? fishStock.some(f => f.species.trim().length > 0)
        : step === TOTAL_STEPS - 1
          ? !!locationValue
          : true;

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

          <span className="w-9 text-right text-xs font-medium text-muted-foreground">
            {step + 1}/{TOTAL_STEPS}
          </span>
        </div>

        {/* Step content */}
        <div className="my-auto py-10">
          {/* Step 0: Farm name */}
          {step === 0 && (
            <div>
              <h1 className="font-display text-2xl font-bold text-primary">
                What's your pond or farm name?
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

          {/* Step 1: Fish stock */}
          {step === 1 && (
            <div>
              <h1 className="font-display text-2xl font-bold text-primary">
                What fish are in your ponds?
              </h1>
              <div className="mt-6 space-y-3">
                {fishStock.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2.5">
                    <input
                      type="text"
                      autoFocus={idx === 0}
                      value={row.species}
                      onChange={e => updateFishRow(idx, "species", e.target.value)}
                      placeholder="Fish name (e.g. Tilapia)"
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

          {/* Step 2: Pond photo */}
          {step === 2 && (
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
                    Choose photo (optional)
                  </button>
                )}
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoPick} />
              </div>
            </div>
          )}

          {/* Step 3: Pond count + restock */}
          {step === 3 && (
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
                placeholder="e.g. 3 (optional)"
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

          {/* Step 4: Location (required, last step) */}
          {step === 4 && (
            <div>
              <h1 className="font-display text-2xl font-bold text-primary">
                Where is your farm?
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Required — helps Fish Doctor give weather-aware and local pond advice.
              </p>
              <button
                type="button"
                onClick={requestLocation}
                disabled={locBusy}
                className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-2xl border border-body/20 bg-card py-4 text-sm font-semibold text-primary shadow-soft transition-colors hover:bg-card/80 disabled:opacity-50"
              >
                {coords ? <Check className="size-5 text-mind" /> : <MapPin className="size-5 text-mind" />}
                {locBusy ? "Getting location…" : coords ? `Saved: ${coords.label}` : "Allow location access"}
              </button>
              <input
                type="text"
                value={manualLocation}
                onChange={e => setManualLocation(e.target.value)}
                placeholder="Or type your city / country"
                className="mt-4 w-full border-b-2 border-body/20 bg-transparent pb-2.5 text-sm text-primary outline-none placeholder:text-muted-foreground/50 focus:border-primary"
              />
              {!locationValue && (
                <p className="mt-2 text-xs text-urgent">Location is required to continue.</p>
              )}
            </div>
          )}
        </div>

        {/* Bottom action */}
        <button
          type="button"
          disabled={saving || !canProceed}
          onClick={handleNext}
          className="w-full rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-40"
        >
          {saving ? "Saving…" : step < TOTAL_STEPS - 1 ? "Next" : "Done"}
        </button>
      </div>
    </div>
  );
}
