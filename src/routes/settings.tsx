import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell, Camera, Home, LogOut, MessageCircle, Plus, Settings, ShoppingBag, Store, Trash2, User, X,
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
import { requestNotificationPermission } from "@/hooks/use-notifications";
import { PageSkeleton } from "@/components/PageSkeleton";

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

async function persistProfile(userId: string, profile: FarmProfile) {
  saveFarmProfile(profile);
  try {
    await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...profile }),
    });
  } catch {}
}

function buildProfile(
  farmName: string,
  profileImage: string | undefined,
  pondImage: string | undefined,
  pondCount: string,
  fishStock: FishStockEntry[],
  restockedAt: string,
  existing: FarmProfile | null
): FarmProfile {
  const cleanStock = fishStock
    .map(f => ({ species: f.species.trim(), count: f.count.trim() }))
    .filter(f => f.species || f.count);
  const totalFish = cleanStock.reduce((sum, f) => sum + (Number(f.count) || 0), 0);
  const summaryNames = cleanStock
    .map(f => (f.count ? `${f.species || "Fish"} (${f.count})` : f.species))
    .join(", ");
  return {
    farmName: farmName.trim(),
    profileImage,
    pondImage,
    pondCount: pondCount.trim() || undefined,
    fishCount: totalFish > 0 ? String(totalFish) : undefined,
    fishNames: summaryNames || undefined,
    fishStock: cleanStock.length > 0 ? cleanStock : undefined,
    restockedAt: restockedAt || undefined,
    latitude: existing?.latitude,
    longitude: existing?.longitude,
    locationLabel: existing?.locationLabel,
    onboarded: true,
  };
}

function SettingsPage() {
  const navigate = useNavigate();
  const profileFileRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [pageLoading, setPageLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [existingProfile, setExistingProfile] = useState<FarmProfile | null>(null);
  const [farmName, setFarmName] = useState("");
  const [profileImage, setProfileImage] = useState<string | undefined>(undefined);
  const [pondImage, setPondImage] = useState<string | undefined>(undefined);
  const [pondCount, setPondCount] = useState("");
  const [fishStock, setFishStock] = useState<FishStockEntry[]>([{ species: "", count: "" }]);
  const [restockedAt, setRestockedAt] = useState("");
  const [saving, setSaving] = useState(false);

  // Notification permission state
  // Also track a user-side "opted out" preference (can't revoke OS permission via JS)
  const NOTIF_OPT_OUT_KEY = "fd-notif-opted-out";
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">("unsupported");
  const [notifOptedOut, setNotifOptedOut] = useState(false);
  // iOS Safari without PWA install cannot use push
  const [isIosBrowser, setIsIosBrowser] = useState(false);
  useEffect(() => {
    if ("Notification" in window) setNotifPerm(Notification.permission);
    setNotifOptedOut(localStorage.getItem(NOTIF_OPT_OUT_KEY) === "1");
    // Detect iOS Safari (not installed as PWA)
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const pwa = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as {standalone?: boolean}).standalone === true;
    setIsIosBrowser(ios && !pwa);
  }, []);

  const applyProfile = useCallback((p: FarmProfile) => {
    setExistingProfile(p);
    setFarmName(p.farmName ?? "");
    setProfileImage(p.profileImage);
    setPondImage(p.pondImage);
    setPondCount(p.pondCount ?? "");
    if (p.fishStock && p.fishStock.length > 0) {
      setFishStock(p.fishStock);
    } else if (p.fishNames || p.fishCount) {
      setFishStock([{ species: p.fishNames ?? "", count: p.fishCount ?? "" }]);
    }
    setRestockedAt(p.restockedAt ?? "");
  }, []);

  useEffect(() => {
    const auth = loadAuthUser();
    if (!auth) { void navigate({ to: "/signup", replace: true }); return; }
    setUser(auth);
    const local = loadFarmProfile();
    if (local) applyProfile(local);
    setPageLoading(false);
    fetch(`/api/profile?userId=${encodeURIComponent(auth.id)}`)
      .then(r => r.json() as Promise<{ profile?: FarmProfile | null }>)
      .then(data => { if (data.profile) { saveFarmProfile(data.profile); applyProfile(data.profile); } })
      .catch(() => {});
  }, [navigate, applyProfile]);

  // Debounced auto-save — fires 800ms after last change
  const scheduleAutoSave = useCallback((
    name: string,
    profImg: string | undefined,
    img: string | undefined,
    count: string,
    stock: FishStockEntry[],
    restock: string,
    uid: string,
    existing: FarmProfile | null
  ) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setSaving(true);
      const profile = buildProfile(name, profImg, img, count, stock, restock, existing);
      void persistProfile(uid, profile).finally(() => setSaving(false));
    }, 800);
  }, []);

  function onChange<T>(setter: React.Dispatch<React.SetStateAction<T>>, value: T) {
    setter(value);
    if (!user) return;
    scheduleAutoSave(
      setter === setFarmName ? (value as string) : farmName,
      setter === setProfileImage ? (value as string | undefined) : profileImage,
      setter === setPondImage ? (value as string | undefined) : pondImage,
      setter === setPondCount ? (value as string) : pondCount,
      setter === setFishStock ? (value as FishStockEntry[]) : fishStock,
      setter === setRestockedAt ? (value as string) : restockedAt,
      user.id,
      existingProfile
    );
  }

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    try {
      const compressed = await compressImage(file, 1024);
      setPondImage(compressed);
      setSaving(true);
      const profile = buildProfile(farmName, profileImage, compressed, pondCount, fishStock, restockedAt, existingProfile);
      await persistProfile(user.id, profile);
      setSaving(false);
      toast.success("Pond photo saved.");
    } catch {
      toast.error("Could not load that image.");
      setSaving(false);
    }
  }

  async function handleRemovePhoto() {
    if (!user) return;
    setPondImage(undefined);
    setSaving(true);
    const profile = buildProfile(farmName, profileImage, undefined, pondCount, fishStock, restockedAt, existingProfile);
    await persistProfile(user.id, profile);
    setSaving(false);
    toast.success("Photo removed.");
  }

  function updateFishRow(index: number, field: keyof FishStockEntry, value: string) {
    const updated = fishStock.map((row, i) => (i === index ? { ...row, [field]: value } : row));
    onChange(setFishStock, updated);
  }

  function addFishRow() {
    onChange(setFishStock, [...fishStock, { species: "", count: "" }]);
  }

  function removeFishRow(index: number) {
    const updated = fishStock.length <= 1 ? [{ species: "", count: "" }] : fishStock.filter((_, i) => i !== index);
    onChange(setFishStock, updated);
  }

  // Manual save button still available as a fallback
  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaving(true);
    const profile = buildProfile(farmName, profileImage, pondImage, pondCount, fishStock, restockedAt, existingProfile);
    await persistProfile(user.id, profile);
    setSaving(false);
    toast.success("Saved.");
  }

  function handleSignOut() {
    clearSession();
    void navigate({ to: "/signup", replace: true });
  }

  if (pageLoading) return <PageSkeleton variant="settings" />;

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background">
        <main className="px-4 pt-5 pb-[calc(96px+env(safe-area-inset-bottom))]">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl font-bold text-primary">Settings</h1>
              {saving && <span className="text-[10px] text-muted-foreground animate-pulse">Saving…</span>}
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-1.5 rounded-full bg-urgent/10 px-3.5 py-2 text-xs font-semibold text-urgent"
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
            {/* Profile picture */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Profile picture (shown top-left on home)
              </span>
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <img
                    src={profileImage || "/logo.png"}
                    alt="Profile"
                    className="size-16 rounded-full object-cover ring-2 ring-body/15"
                  />
                  {profileImage && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) return;
                        setProfileImage(undefined);
                        setSaving(true);
                        await persistProfile(user.id, buildProfile(farmName, undefined, pondImage, pondCount, fishStock, restockedAt, existingProfile));
                        setSaving(false);
                      }}
                      aria-label="Remove profile picture"
                      className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-urgent text-white shadow"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => profileFileRef.current?.click()}
                  className="flex items-center gap-2 rounded-2xl border border-dashed border-body/25 bg-card/70 px-4 py-2.5 text-sm font-medium text-primary hover:bg-card"
                >
                  <Camera className="size-4 text-mind" />
                  {profileImage ? "Change photo" : "Upload photo"}
                </button>
              </div>
              <input
                ref={profileFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file || !user) return;
                  try {
                    const compressed = await compressImage(file, 512);
                    setProfileImage(compressed);
                    setSaving(true);
                    await persistProfile(user.id, buildProfile(farmName, compressed, pondImage, pondCount, fishStock, restockedAt, existingProfile));
                    setSaving(false);
                    toast.success("Profile picture saved.");
                  } catch {
                    toast.error("Could not load that image.");
                    setSaving(false);
                  }
                }}
              />
            </div>

            {/* Pond photo */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Pond photo
              </span>
              {pondImage ? (
                <div className="relative overflow-hidden rounded-2xl border border-body/15 shadow-soft">
                  <img src={pondImage} alt="Your pond" className="h-36 w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => void handleRemovePhoto()}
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

            {/* Farm name */}
            <div>
              <label htmlFor="settings-farm-name" className="mb-1 block text-xs font-medium text-muted-foreground">
                Farm name
              </label>
              <input
                id="settings-farm-name"
                type="text"
                value={farmName}
                onChange={e => onChange(setFarmName, e.target.value)}
                placeholder="Fish Doctor"
                className="w-full rounded-2xl border border-body/15 bg-card px-4 py-3 text-sm text-primary outline-none focus:border-primary"
              />
            </div>

            {/* Ponds + restock */}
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
                  onChange={e => onChange(setPondCount, e.target.value)}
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
                  onChange={e => onChange(setRestockedAt, e.target.value)}
                  className="w-full rounded-2xl border border-body/15 bg-card px-3 py-3 text-sm text-primary outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* Fish stock */}
            <div className="rounded-3xl border border-body/15 bg-card p-3.5 shadow-soft">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Fish types &amp; numbers</span>
                <button
                  type="button"
                  onClick={addFishRow}
                  className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary"
                >
                  <Plus className="size-3" />
                  Add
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
                      className="w-20 rounded-2xl border border-body/15 bg-background px-3 py-2.5 text-sm text-primary outline-none focus:border-primary"
                    />
                    {fishStock.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeFishRow(idx)}
                        aria-label="Remove"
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

          {/* Notifications */}
          {notifPerm !== "unsupported" && (
            <section className="mt-5 rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notifications</h2>
              {isIosBrowser ? (
                <div className="rounded-2xl bg-body/8 px-3 py-3 text-[12px] text-muted-foreground leading-relaxed">
                  <p className="font-semibold text-primary mb-1">Enable Push on iPhone</p>
                  <p>Safari requires the app to be installed first:</p>
                  <ol className="mt-1.5 ml-4 list-decimal space-y-0.5">
                    <li>Tap <strong>Share</strong> in Safari</li>
                    <li>Tap <strong>"Add to Home Screen"</strong></li>
                    <li>Open Fish Doctor from your Home Screen</li>
                    <li>Return here and enable notifications</li>
                  </ol>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mind/15 text-mind">
                        <Bell className="size-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-primary">Push Notifications</p>
                        <p className="text-[11px] text-muted-foreground">Weather alerts, feeding reminders, and updates</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={notifPerm === "granted" && !notifOptedOut ? "Notifications on" : "Notifications off"}
                      onClick={async () => {
                        if (notifPerm === "denied") return;
                        if (notifPerm === "granted" && !notifOptedOut) {
                          localStorage.setItem(NOTIF_OPT_OUT_KEY, "1");
                          setNotifOptedOut(true);
                          return;
                        }
                        localStorage.removeItem(NOTIF_OPT_OUT_KEY);
                        setNotifOptedOut(false);
                        const granted = await requestNotificationPermission();
                        setNotifPerm(granted ? "granted" : Notification.permission as NotificationPermission);
                      }}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                        notifPerm === "granted" && !notifOptedOut ? "bg-[#4ade80]" : "bg-body/20"
                      }`}
                    >
                      <span className={`absolute size-5 rounded-full bg-white shadow transition-transform ${
                        notifPerm === "granted" && !notifOptedOut ? "translate-x-6" : "translate-x-1"
                      }`} />
                    </button>
                  </div>
                  {notifPerm === "denied" && (
                    <p className="mt-3 rounded-2xl bg-body/8 px-3 py-2.5 text-[11px] text-muted-foreground">
                      Notifications are blocked. Go to your browser or device settings to allow them for this site.
                    </p>
                  )}
                  {notifOptedOut && notifPerm !== "denied" && (
                    <p className="mt-3 rounded-2xl bg-body/8 px-3 py-2.5 text-[11px] text-muted-foreground">
                      Notifications paused. Toggle on to resume.
                    </p>
                  )}
                </>
              )}
            </section>
          )}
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
