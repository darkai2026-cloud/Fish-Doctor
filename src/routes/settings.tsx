import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Camera, Home, LogOut, MessageCircle, Plus, Settings, ShoppingBag, Store, Trash2, User, X,
} from "lucide-react";
import { toast } from "sonner";
import { compressImage } from "@/lib/media-utils";
import {
  clearSession,
  loadAuthUser,
  loadFarmProfile,
  saveFarmProfile,
  type AuthUser,
  type FarmProfile,
  type FishStockEntry,
} from "@/lib/farm-profile";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Fish Doctor" },
      { name: "description", content: "Manage your Fish Doctor farm profile and account." },
    ],
  }),
  component: SettingsPage,
});

const nav = [
  { label: "Summary", Icon: Home, to: "/" },
  { label: "AI Chat", Icon: MessageCircle, to: "/chat" },
  { label: "Shop", Icon: ShoppingBag, to: "/shop" },
  { label: "Sell", Icon: Store, to: "/sell" },
  { label: "Settings", Icon: Settings, to: "/settings" },
];

function SettingsPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [farmName, setFarmName] = useState("");
  const [pondImage, setPondImage] = useState<string | undefined>(undefined);
  const [pondCount, setPondCount] = useState("");
  const [fishStock, setFishStock] = useState<FishStockEntry[]>([{ species: "", count: "" }]);
  const [restockedAt, setRestockedAt] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const auth = loadAuthUser();
    if (!auth) {
      void navigate({ to: "/signup", replace: true });
      return;
    }
    setUser(auth);

    const local = loadFarmProfile();
    if (local) {
      setFarmName(local.farmName ?? "");
      setPondImage(local.pondImage);
      setPondCount(local.pondCount ?? "");
      if (local.fishStock && local.fishStock.length > 0) {
        setFishStock(local.fishStock);
      } else if (local.fishNames || local.fishCount) {
        setFishStock([{ species: local.fishNames ?? "", count: local.fishCount ?? "" }]);
      }
      setRestockedAt(local.restockedAt ?? "");
    }

    fetch(`/api/profile?userId=${encodeURIComponent(auth.id)}`)
      .then(r => r.json() as Promise<{ profile?: FarmProfile | null }>)
      .then(data => {
        const p = data.profile;
        if (!p) return;
        saveFarmProfile(p);
        setFarmName(p.farmName ?? "");
        setPondImage(p.pondImage);
        setPondCount(p.pondCount ?? "");
        if (p.fishStock && p.fishStock.length > 0) {
          setFishStock(p.fishStock);
        } else if (p.fishNames || p.fishCount) {
          setFishStock([{ species: p.fishNames ?? "", count: p.fishCount ?? "" }]);
        }
        setRestockedAt(p.restockedAt ?? "");
      })
      .catch(() => {});
  }, [navigate]);

  function updateFishRow(index: number, field: keyof FishStockEntry, value: string) {
    setFishStock(prev => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  function addFishRow() {
    setFishStock(prev => [...prev, { species: "", count: "" }]);
  }

  function removeFishRow(index: number) {
    setFishStock(prev => (prev.length <= 1 ? [{ species: "", count: "" }] : prev.filter((_, i) => i !== index)));
  }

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

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    const cleanStock = fishStock
      .map(f => ({ species: f.species.trim(), count: f.count.trim() }))
      .filter(f => f.species || f.count);
    const totalFish = cleanStock.reduce((sum, f) => sum + (Number(f.count) || 0), 0);
    const summaryNames = cleanStock
      .map(f => (f.count ? `${f.species || "Fish"} (${f.count})` : f.species))
      .join(", ");

    const profile: FarmProfile = {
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
    try {
      await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, ...profile }),
      });
    } catch {}
    setSaving(false);
    toast.success("Settings saved.");
  }

  function handleSignOut() {
    clearSession();
    toast.success("Signed out.");
    void navigate({ to: "/signup", replace: true });
  }

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background">
        <main className="px-4 pt-5 pb-[calc(96px+env(safe-area-inset-bottom))]">
          <header className="flex items-center justify-between">
            <h1 className="font-display text-xl font-bold text-primary">Settings</h1>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-1.5 rounded-full bg-urgent/10 px-3.5 py-2 text-xs font-semibold text-urgent transition-colors hover:bg-urgent/15"
            >
              <LogOut className="size-3.5" />
              Sign out
            </button>
          </header>

          {user && (
            <section className="mt-4 flex items-center gap-3 rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mind/15 text-mind">
                <User className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-primary">{user.name}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
              <span className="rounded-full bg-body/10 px-2.5 py-1 text-[10px] font-semibold uppercase text-body">
                {user.provider}
              </span>
            </section>
          )}

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Pond photo (shown on home card)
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
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-body/25 bg-card/70 py-5 text-sm font-medium text-primary hover:bg-card"
                >
                  <Camera className="size-5 text-mind" />
                  Upload pond photo
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoPick} />
            </div>

            <div>
              <label htmlFor="settings-farm-name" className="mb-1 block text-xs font-medium text-muted-foreground">
                Farm name
              </label>
              <input
                id="settings-farm-name"
                type="text"
                value={farmName}
                onChange={e => setFarmName(e.target.value)}
                placeholder="Fish Doctor"
                className="w-full rounded-2xl border border-body/15 bg-card px-4 py-3 text-sm text-primary outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="settings-ponds" className="mb-1 block text-xs font-medium text-muted-foreground">
                  Ponds
                </label>
                <input
                  id="settings-ponds"
                  type="number"
                  min="0"
                  value={pondCount}
                  onChange={e => setPondCount(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-2xl border border-body/15 bg-card px-4 py-3 text-sm text-primary outline-none focus:border-primary"
                />
              </div>
              <div>
                <label htmlFor="settings-restock" className="mb-1 block text-xs font-medium text-muted-foreground">
                  Last restocked
                </label>
                <input
                  id="settings-restock"
                  type="date"
                  value={restockedAt}
                  onChange={e => setRestockedAt(e.target.value)}
                  className="w-full rounded-2xl border border-body/15 bg-card px-3 py-3 text-sm text-primary outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="rounded-3xl border border-body/15 bg-card p-3.5 shadow-soft">
              <div className="mb-2 flex items-center justify-between">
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
              <div className="space-y-2">
                {fishStock.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={row.species}
                      onChange={e => updateFishRow(idx, "species", e.target.value)}
                      placeholder="Fish type"
                      className="min-w-0 flex-1 rounded-2xl border border-body/15 bg-background px-3 py-2.5 text-sm text-primary outline-none focus:border-primary"
                    />
                    <input
                      type="number"
                      min="0"
                      value={row.count}
                      onChange={e => updateFishRow(idx, "count", e.target.value)}
                      placeholder="Qty"
                      className="w-22 rounded-2xl border border-body/15 bg-background px-3 py-2.5 text-sm text-primary outline-none focus:border-primary"
                    />
                    {fishStock.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeFishRow(idx)}
                        aria-label="Remove fish type"
                        className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-urgent/10 hover:text-urgent"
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
              {saving ? "Saving…" : "Save changes"}
            </button>
          </form>
        </main>

        <nav
          aria-label="Main navigation"
          className="fixed bottom-0 left-1/2 z-50 grid w-full max-w-[420px] -translate-x-1/2 grid-cols-5 rounded-t-3xl bg-primary px-2 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]"
        >
          {nav.map(({ label, Icon, to }) => {
            const active = label === "Settings";
            return (
              <Link
                key={label}
                to={to}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-10 flex-col items-center justify-center gap-1 text-[10px] ${active ? "text-primary-foreground" : "text-primary-foreground/55"}`}
              >
                <Icon className="size-5" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
