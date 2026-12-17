import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Home, MapPin, MessageCircle, Pencil, Phone, Settings, ShoppingBag, Store, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { compressImage } from "@/lib/media-utils";
import { loadAuthUser, loadFarmProfile, type AuthUser } from "@/lib/farm-profile";
import type { ProductItem } from "@/routes/api.products";
import { PageSkeleton } from "@/components/PageSkeleton";

export const Route = createFileRoute("/sell")({
  head: () => ({
    meta: [
      { title: "Sell â€” Fish Doctor" },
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
  { code: "GHS", symbol: "GHâ‚µ", label: "Cedis" },
  { code: "USD", symbol: "$",   label: "USD" },
  { code: "GBP", symbol: "Â£",   label: "GBP" },
  { code: "EUR", symbol: "â‚¬",   label: "EUR" },
  { code: "NGN", symbol: "â‚¦",   label: "Naira" },
  { code: "CNY", symbol: "Â¥",   label: "Yuan" },
];

const CATEGORIES = [
  "Fresh Fish", "Dried Fish", "Live Fish", "Fish Feed", "Pond Supplies",
  "Frozen Fish", "Fish Fingerlings", "Organic Fertiliser", "Equipment & Tools",
];

// Common countries + African countries for autocomplete
const COUNTRIES = [
  "Ghana","Nigeria","South Africa","Kenya","Tanzania","Uganda","Ethiopia","Senegal",
  "Cameroon","CÃ´te d'Ivoire","Ivory Coast","Togo","Benin","Zambia","Zimbabwe",
  "Malawi","Mozambique","Rwanda","Madagascar","Egypt","Morocco","Tunisia","Algeria",
  "United States","United Kingdom","Canada","Australia","Germany","France","China",
  "India","Brazil","Netherlands","Spain","Italy","Portugal","United Arab Emirates",
  "Saudi Arabia","Qatar","Singapore","Malaysia","Japan","South Korea",
];

export function formatPrice(raw: string): { symbol: string; amount: string } {
  for (const c of CURRENCIES) {
    if (raw.startsWith(c.symbol)) {
      return { symbol: c.symbol, amount: raw.slice(c.symbol.length).trim() };
    }
  }
  return { symbol: "", amount: raw };
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-muted-foreground">
        {label}{required && <span className="text-urgent ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputCls = "w-full border-b border-body/20 bg-transparent py-2 text-sm text-primary outline-none focus:border-primary placeholder:text-muted-foreground/50";

function LocationInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  function handleChange(v: string) {
    onChange(v);
    if (v.trim().length < 1) { setSuggestions([]); setOpen(false); return; }
    const q = v.toLowerCase();
    const filtered = COUNTRIES.filter(c => c.toLowerCase().startsWith(q)).slice(0, 6);
    setSuggestions(filtered);
    setOpen(filtered.length > 0);
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-1">
        <MapPin className="size-3.5 text-muted-foreground shrink-0" />
        <input
          type="text" value={value}
          onChange={e => handleChange(e.target.value)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="e.g. Ghana, South Africaâ€¦"
          className={inputCls}
        />
      </div>
      {open && (
        <ul className="absolute z-10 mt-1 w-full rounded-xl border border-body/15 bg-card shadow-soft overflow-hidden">
          {suggestions.map(s => (
            <li key={s}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm text-primary hover:bg-muted/30"
                onMouseDown={() => { onChange(s); setOpen(false); }}
              >
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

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
  const [quantity, setQuantity] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [callPhone, setCallPhone] = useState("");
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
    // Pre-fill location from farm profile
    if (farm?.locationLabel) setLocation(farm.locationLabel);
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
    setAmount(""); setQuantity(""); setDescription(""); setPhone(""); setCallPhone(""); setImages([]);
    // Keep location pre-filled from profile
    const farm = loadFarmProfile();
    if (farm?.locationLabel) setLocation(farm.locationLabel);
    else setLocation("");
  }

  function startEdit(item: ProductItem) {
    setEditingId(item.id); setCategory(item.category || CATEGORIES[0]!); setName(item.name);
    const { symbol, amount: amt } = formatPrice(item.price);
    setCurrency(symbol || CURRENCIES[0]!.symbol); setAmount(amt);
    setQuantity(item.quantity ?? ""); setLocation(item.location ?? "");
    setDescription(item.description); setPhone(item.phone ?? "");
    setCallPhone(item.callPhone ?? "");
    setImages(item.images);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!images.length)   { toast.error("Add a product photo."); return; }
    if (!name.trim())     { toast.error("Enter a product name."); return; }
    if (!category)        { toast.error("Choose a category."); return; }
    if (!amount.trim())   { toast.error("Enter a price."); return; }
    if (!quantity.trim()) { toast.error("Enter the quantity available."); return; }
    if (!location.trim()) { toast.error("Enter your location."); return; }
    if (!phone.trim())    { toast.error("Add your WhatsApp number."); return; }

    setSaving(true);
    try {
      const res = await fetch("/api/products", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId ?? undefined,
          sellerId: user.id, sellerName,
          category, name: name.trim(),
          price: `${currency} ${amount.trim()}`,
          description: description.trim(),
          phone: phone.trim(),
          callPhone: callPhone.trim() || undefined,
          location: location.trim(),
          quantity: quantity.trim(),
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

            {/* Photo â€” required */}
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Photo <span className="text-urgent">*</span></p>
              {images[0] ? (
                <div className="relative w-full h-44 rounded-xl overflow-hidden bg-muted/30">
                  <img src={images[0]} alt="" className="w-full h-full object-cover" />
                  <button type="button" onClick={() => setImages([])} aria-label="Remove photo"
                    className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-black/50 text-white">
                    <X className="size-3.5" />
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => fileRef.current?.click()}
                  className="flex w-full h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-body/20 bg-card text-muted-foreground hover:bg-muted/30">
                  <Camera className="size-6" />
                  <span className="text-xs">Tap to add photo</span>
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImagePick} />
            </div>

            {/* Category â€” required */}
            <Field label="Category" required>
              <select value={category} onChange={e => setCategory(e.target.value)}
                className="w-full border-b border-body/20 bg-transparent py-2 text-sm text-primary outline-none focus:border-primary">
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>

            {/* Product name â€” required */}
            <Field label="Product name" required>
              <input type="text" required value={name} onChange={e => setName(e.target.value)}
                placeholder="e.g. Fresh Tilapia (1 kg)" className={inputCls} />
            </Field>

            {/* Price â€” required */}
            <Field label="Price" required>
              <div className="flex items-end gap-3">
                <select value={currency} onChange={e => setCurrency(e.target.value)}
                  className="border-b border-body/20 bg-transparent py-2 text-sm font-semibold text-primary outline-none focus:border-primary">
                  {CURRENCIES.map(c => <option key={c.code} value={c.symbol}>{c.symbol} {c.label}</option>)}
                </select>
                <input type="number" inputMode="decimal" min="0" step="any" required
                  value={amount} onChange={e => setAmount(e.target.value)}
                  placeholder="0.00" className={`${inputCls} flex-1`} />
              </div>
            </Field>

            {/* Quantity â€” required */}
            <Field label="Quantity available" required>
              <input type="text" required value={quantity} onChange={e => setQuantity(e.target.value)}
                placeholder="e.g. 50 kg, 200 pieces, 10 bags" className={inputCls} />
            </Field>

            {/* Location â€” required, with autocomplete */}
            <Field label="Your location (country)" required>
              <LocationInput value={location} onChange={setLocation} />
            </Field>

            {/* Description â€” optional */}
            <Field label="Description (optional)">
              <textarea rows={2} value={description} onChange={e => setDescription(e.target.value)}
                placeholder="Extra details about your productâ€¦"
                className={`${inputCls} resize-none`} />
            </Field>

            {/* WhatsApp â€” required */}
            <Field label="WhatsApp number" required>
              <input type="tel" required value={phone} onChange={e => setPhone(e.target.value)}
                placeholder="e.g. 0244123456" className={inputCls} />
              <p className="text-[10px] text-muted-foreground mt-1">Buyers will message you here.</p>
            </Field>

            {/* Call number â€” optional */}
            <Field label="Phone call number (optional)">
              <input type="tel" value={callPhone} onChange={e => setCallPhone(e.target.value)}
                placeholder="+233 XX XXX XXXX" className={inputCls} />
            </Field>

            <button type="submit" disabled={saving}
              className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground active:opacity-80 disabled:opacity-40">
              {saving ? "Savingâ€¦" : editingId ? "Save changes" : "Post listing"}
            </button>
          </form>

          {/* My listings */}
          <section className="mt-8">
            <h2 className="text-sm font-semibold text-muted-foreground mb-3">
              My listings {listings.length > 0 && `(${listings.length})`}
            </h2>
            {loadingList ? (
              <p className="text-xs text-muted-foreground">Loadingâ€¦</p>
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
                        {item.location && (
                          <p className="text-[10px] text-muted-foreground/70 flex items-center gap-0.5 mt-0.5">
                            <MapPin className="size-2.5" />{item.location}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button type="button" onClick={() => startEdit(item)}
                          className="grid size-7 place-items-center rounded-full bg-muted/30 text-muted-foreground hover:bg-muted/50" aria-label="Edit">
                          <Pencil className="size-3.5" />
                        </button>
                        <button type="button" onClick={() => void handleDelete(item.id)}
                          className="grid size-7 place-items-center rounded-full bg-urgent/10 text-urgent hover:bg-urgent/20" aria-label="Delete">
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

        <nav aria-label="Main navigation"
          className="fixed bottom-0 left-1/2 z-50 grid w-full max-w-[420px] -translate-x-1/2 grid-cols-5 rounded-t-3xl bg-primary px-2 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]">
          {nav.map(({ label, Icon, to }) => {
            const active = label === "Sell";
            return (
              <Link key={label} to={to} aria-current={active ? "page" : undefined}
                className={`flex min-h-10 flex-col items-center justify-center gap-1 text-[10px] ${active ? "text-primary-foreground" : "text-primary-foreground/55"}`}>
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
