import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Home, MessageCircle, Pencil, Phone, Settings, ShoppingBag, Store, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { compressImage } from "@/lib/media-utils";
import { loadAuthUser, loadFarmProfile, type AuthUser } from "@/lib/farm-profile";
import type { ProductItem } from "@/routes/api.products";
import { PageSkeleton } from "@/components/PageSkeleton";

export const Route = createFileRoute("/sell")({
  head: () => ({
    meta: [
      { title: "Sell — Fish Doctor" },
      { name: "description", content: "List fish, feed, or pond supplies for sale." },
    ],
  }),
  component: SellPage,
});

const nav = [
  { label: "Summary", Icon: Home, to: "/" },
  { label: "AI Chat", Icon: MessageCircle, to: "/chat" },
  { label: "Shop", Icon: ShoppingBag, to: "/shop" },
  { label: "Sell", Icon: Store, to: "/sell" },
  { label: "Settings", Icon: Settings, to: "/settings" },
];

const CURRENCIES = [
  { code: "GHS", symbol: "GH₵", label: "Cedis" },
  { code: "USD", symbol: "$",   label: "USD" },
  { code: "GBP", symbol: "£",   label: "GBP" },
  { code: "EUR", symbol: "€",   label: "EUR" },
  { code: "NGN", symbol: "₦",   label: "Naira" },
  { code: "CNY", symbol: "¥",   label: "Yuan" },
];

const CATEGORIES = [
  "Fresh Fish",
  "Dried Fish",
  "Live Fish",
  "Fish Feed",
  "Pond Supplies",
  "Frozen Fish",
  "Fish Fingerlings",
  "Organic Fertiliser",
  "Equipment & Tools",
];

export function formatPrice(raw: string): { symbol: string; amount: string } {
  for (const c of CURRENCIES) {
    if (raw.startsWith(c.symbol)) {
      return { symbol: c.symbol, amount: raw.slice(c.symbol.length).trim() };
    }
  }
  return { symbol: "", amount: raw };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

const inputCls = "w-full border-b border-body/20 bg-transparent py-2 text-sm text-primary outline-none focus:border-primary placeholder:text-muted-foreground/50";

function SellPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [sellerName, setSellerName] = useState("Fish Keeper");
  const [listings, setListings] = useState<ProductItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [pageLoading, setPageLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState(CATEGORIES[0]!);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState(CURRENCIES[0]!.symbol);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [callPhone, setCallPhone] = useState("");
  const [chinaSupplier, setChinaSupplier] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const fetchMyListings = useCallback(async (uid: string) => {
    setLoadingList(true);
    try {
      const res = await fetch(`/api/products?sellerId=${encodeURIComponent(uid)}`);
      const data = (await res.json()) as { products?: ProductItem[] };
      setListings(data.products ?? []);
    } catch {
      setListings([]);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    const auth = loadAuthUser();
    if (!auth) { void navigate({ to: "/signup", replace: true }); return; }
    setUser(auth);
    const farm = loadFarmProfile();
    setSellerName(farm?.farmName?.trim() || auth.name || "Fish Keeper");
    void fetchMyListings(auth.id).finally(() => setPageLoading(false));
  }, [navigate, fetchMyListings]);

  async function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length || images.length >= 1) return;
    try {
      const compressed = await Promise.all(files.slice(0, 1).map(f => compressImage(f, 900)));
      setImages(prev => [...prev, ...compressed].slice(0, 1));
    } catch {
      toast.error("Could not load image.");
    }
  }

  function resetForm() {
    setEditingId(null); setCategory(CATEGORIES[0]!); setName(""); setCurrency(CURRENCIES[0]!.symbol);
    setAmount(""); setDescription(""); setPhone(""); setCallPhone(""); setChinaSupplier(false); setImages([]);
  }

  function startEdit(item: ProductItem) {
    setEditingId(item.id); setCategory(item.category || CATEGORIES[0]!); setName(item.name);
    const { symbol, amount: amt } = formatPrice(item.price);
    setCurrency(symbol || CURRENCIES[0]!.symbol); setAmount(amt);
    setDescription(item.description); setPhone(item.phone ?? "");
    setCallPhone(item.callPhone ?? ""); setChinaSupplier(item.chinaSupplier ?? false);
    setImages(item.images);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!name.trim() || !amount.trim()) { toast.error("Name and price required."); return; }
    if (!images.length) { toast.error("Add a photo."); return; }
    if (!phone.trim()) { toast.error("Add your WhatsApp number."); return; }

    setSaving(true);
    try {
      const res = await fetch("/api/products", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId ?? undefined,
          sellerId: user.id, sellerName,
          category,
          name: name.trim(),
          price: `${currency} ${amount.trim()}`,
          description: description.trim(),
          phone: phone.trim(),
          callPhone: callPhone.trim() || undefined,
          chinaSupplier,
          images,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; product?: ProductItem };
      if (!res.ok || !data.product) { toast.error(data.error ?? "Failed to save."); return; }
      if (editingId) {
        setListings(prev => prev.map(p => (p.id === editingId ? data.product! : p)));
        toast.success("Updated!");
      } else {
        setListings(prev => [data.product!, ...prev]);
        toast.success("Posted!");
      }
      resetForm();
    } catch { toast.error("Could not save."); }
    finally { setSaving(false); }
  }

  async function handleDelete(id: string) {
    if (!user) return;
    try {
      const res = await fetch(`/api/products?id=${encodeURIComponent(id)}&sellerId=${encodeURIComponent(user.id)}`, { method: "DELETE" });
      if (!res.ok) { toast.error("Could not delete."); return; }
      setListings(prev => prev.filter(p => p.id !== id));
      if (editingId === id) resetForm();
      toast.success("Deleted.");
    } catch { toast.error("Could not delete."); }
  }

  if (pageLoading) return <PageSkeleton variant="sell" />;

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background">
        <main className="px-5 pt-6 pb-[calc(96px+env(safe-area-inset-bottom))]">

          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-lg font-bold text-primary">
              {editingId ? "Edit listing" : "New listing"}
            </h1>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-muted-foreground hover:text-primary">
                Cancel
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Photo */}
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Photo</p>
              {images[0] ? (
                <div className="relative w-full h-44 rounded-xl overflow-hidden bg-muted/30">
                  <img src={images[0]} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImages([])}
                    aria-label="Remove photo"
                    className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-black/50 text-white"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex w-full h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-body/20 bg-card text-muted-foreground hover:bg-muted/30"
                >
                  <Camera className="size-6" />
                  <span className="text-xs">Tap to add photo</span>
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImagePick} />
            </div>

            {/* Category */}
            <Field label="Category">
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full border-b border-body/20 bg-transparent py-2 text-sm text-primary outline-none focus:border-primary"
              >
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>

            {/* Name */}
            <Field label="Product name">
              <input
                type="text" required value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Fresh Tilapia (1 kg)"
                className={inputCls}
              />
            </Field>

            {/* Price */}
            <Field label="Price">
              <div className="flex items-end gap-3">
                <select
                  value={currency}
                  onChange={e => setCurrency(e.target.value)}
                  className="border-b border-body/20 bg-transparent py-2 text-sm font-semibold text-primary outline-none focus:border-primary"
                >
                  {CURRENCIES.map(c => (
                    <option key={c.code} value={c.symbol}>{c.symbol} {c.label}</option>
                  ))}
                </select>
                <input
                  type="number" inputMode="decimal" min="0" step="any" required
                  value={amount} onChange={e => setAmount(e.target.value)}
                  placeholder="0.00"
                  className={`${inputCls} flex-1`}
                />
              </div>
            </Field>

            {/* Description */}
            <Field label="Description (optional)">
              <textarea
                rows={2} value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Size, quantity, location…"
                className={`${inputCls} resize-none`}
              />
            </Field>

            {/* WhatsApp */}
            <Field label="WhatsApp number">
              <input
                type="tel" required value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="e.g. 0244123456"
                className={inputCls}
              />
              <p className="text-[10px] text-muted-foreground mt-1">Buyers will message you here.</p>
            </Field>

            {/* Call number (optional) */}
            <Field label="Phone call number (optional)">
              <input
                type="tel" value={callPhone}
                onChange={e => setCallPhone(e.target.value)}
                placeholder="+233 XX XXX XXXX"
                className={inputCls}
              />
            </Field>

            {/* China supplier */}
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={chinaSupplier}
                onChange={e => setChinaSupplier(e.target.checked)}
                className="size-4 accent-primary"
              />
              <span className="text-sm text-primary">China supplier / imported stock 🇨🇳</span>
            </label>

            <button
              type="submit" disabled={saving}
              className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground active:opacity-80 disabled:opacity-40"
            >
              {saving ? "Saving…" : editingId ? "Save changes" : "Post listing"}
            </button>
          </form>

          {/* My listings */}
          <section className="mt-8">
            <h2 className="text-sm font-semibold text-muted-foreground mb-3">
              My listings {listings.length > 0 && `(${listings.length})`}
            </h2>

            {loadingList ? (
              <p className="text-xs text-muted-foreground">Loading…</p>
            ) : listings.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nothing posted yet.</p>
            ) : (
              <ul className="divide-y divide-body/10">
                {listings.map(item => {
                  const { symbol, amount: amt } = formatPrice(item.price);
                  return (
                    <li key={item.id} className="flex items-center gap-3 py-3">
                      {item.images[0] ? (
                        <img src={item.images[0]} alt={item.name} className="size-12 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <div className="size-12 shrink-0 rounded-lg bg-muted/30" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-primary">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{symbol}{amt}</p>
                        {item.chinaSupplier && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-600 border border-red-100">🇨🇳 Imported</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button" onClick={() => startEdit(item)}
                          className="grid size-7 place-items-center rounded-full bg-muted/30 text-muted-foreground hover:bg-muted/50"
                          aria-label="Edit"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button" onClick={() => void handleDelete(item.id)}
                          className="grid size-7 place-items-center rounded-full bg-urgent/10 text-urgent hover:bg-urgent/20"
                          aria-label="Delete"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </main>

        <nav
          aria-label="Main navigation"
          className="fixed bottom-0 left-1/2 z-50 grid w-full max-w-[420px] -translate-x-1/2 grid-cols-5 rounded-t-3xl bg-primary px-2 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]"
        >
          {nav.map(({ label, Icon, to }) => {
            const active = label === "Sell";
            return (
              <Link
                key={label} to={to}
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
