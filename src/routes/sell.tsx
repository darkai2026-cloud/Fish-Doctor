import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera, Home, MessageCircle, Pencil, Settings, ShoppingBag, Store, Trash2, X,
} from "lucide-react";
import { toast } from "sonner";
import { compressImage } from "@/lib/media-utils";
import { loadAuthUser, loadFarmProfile, type AuthUser } from "@/lib/farm-profile";
import type { ProductItem } from "@/routes/api.products";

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
  { code: "USD", symbol: "$",   label: "US Dollar" },
  { code: "GBP", symbol: "£",   label: "Pounds" },
  { code: "EUR", symbol: "€",   label: "Euro" },
  { code: "NGN", symbol: "₦",   label: "Naira" },
];

/** Format a stored price string nicely, e.g. "GH₵ 120" → "GH₵ 120" */
export function formatPrice(raw: string): { symbol: string; amount: string } {
  for (const c of CURRENCIES) {
    if (raw.startsWith(c.symbol)) {
      return { symbol: c.symbol, amount: raw.slice(c.symbol.length).trim() };
    }
  }
  // Fallback: treat whole string as amount with no symbol
  return { symbol: "", amount: raw };
}

function SellPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [sellerName, setSellerName] = useState("Fish Keeper");
  const [listings, setListings] = useState<ProductItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState(CURRENCIES[0]!.symbol);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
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
    if (!auth) {
      void navigate({ to: "/signup", replace: true });
      return;
    }
    setUser(auth);
    const farm = loadFarmProfile();
    setSellerName(farm?.farmName?.trim() || auth.name || "Fish Keeper");
    void fetchMyListings(auth.id);
  }, [navigate, fetchMyListings]);

  async function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    if (images.length >= 1) {
      toast.error("Maximum 1 image per product.");
      return;
    }
    try {
      const compressed = await Promise.all(files.slice(0, 1).map(f => compressImage(f, 900)));
      setImages(prev => [...prev, ...compressed].slice(0, 1));
    } catch {
      toast.error("Could not load image.");
    }
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setCurrency(CURRENCIES[0]!.symbol);
    setAmount("");
    setDescription("");
    setPhone("");
    setImages([]);
  }

  function startEdit(item: ProductItem) {
    setEditingId(item.id);
    setName(item.name);
    const { symbol, amount: amt } = formatPrice(item.price);
    setCurrency(symbol || CURRENCIES[0]!.symbol);
    setAmount(amt);
    setDescription(item.description);
    setPhone(item.phone ?? "");
    setImages(item.images);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!name.trim() || !amount.trim()) {
      toast.error("Please enter a product name and price.");
      return;
    }
    if (images.length === 0) {
      toast.error("Please upload a product image.");
      return;
    }
    if (!phone.trim()) {
      toast.error("Please enter your WhatsApp number.");
      return;
    }

    const price = `${currency} ${amount.trim()}`;

    setSaving(true);
    try {
      const method = editingId ? "PUT" : "POST";
      const res = await fetch("/api/products", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId ?? undefined,
          sellerId: user.id,
          sellerName,
          name: name.trim(),
          price,
          description: description.trim(),
          phone: phone.trim(),
          images,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; product?: ProductItem };
      if (!res.ok || !data.product) {
        toast.error(data.error ?? "Failed to save product.");
        return;
      }

      if (editingId) {
        setListings(prev => prev.map(p => (p.id === editingId ? data.product! : p)));
        toast.success("Product updated!");
      } else {
        setListings(prev => [data.product!, ...prev]);
        toast.success("Listed in Shop!");
      }
      resetForm();
    } catch {
      toast.error("Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!user) return;
    try {
      const res = await fetch(
        `/api/products?id=${encodeURIComponent(id)}&sellerId=${encodeURIComponent(user.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        toast.error("Could not delete product.");
        return;
      }
      setListings(prev => prev.filter(p => p.id !== id));
      if (editingId === id) resetForm();
      toast.success("Product deleted.");
    } catch {
      toast.error("Could not delete product.");
    }
  }

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background">
        <main className="px-4 pt-5 pb-[calc(96px+env(safe-area-inset-bottom))]">
          <header className="flex items-center justify-between">
            <h1 className="font-display text-xl font-bold text-primary">
              {editingId ? "Edit Product" : "Sell a Product"}
            </h1>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-muted-foreground hover:text-primary"
              >
                Cancel edit
              </button>
            )}
          </header>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
            {/* Photo */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-muted-foreground">Photo</span>
              <div className="flex items-center gap-2.5">
                {images.map((src, idx) => (
                  <div key={idx} className="relative h-20 w-20 overflow-hidden rounded-2xl border border-body/15">
                    <img src={src} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages(prev => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove image"
                      className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-urgent text-white shadow"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
                {images.length < 1 && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-body/25 bg-background text-[11px] font-medium text-primary hover:bg-muted/40"
                  >
                    <Camera className="size-5 text-mind" />
                    Add photo
                  </button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImagePick} />
            </div>

            {/* Product name */}
            <div>
              <label htmlFor="sell-name" className="mb-1 block text-xs font-medium text-muted-foreground">
                Product name
              </label>
              <input
                id="sell-name"
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Fresh Tilapia (1 kg)"
                className="w-full rounded-2xl border border-body/15 bg-background px-3.5 py-2.5 text-sm text-primary outline-none focus:border-primary"
              />
            </div>

            {/* Price: currency selector + amount */}
            <div>
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Price</span>
              <div className="flex gap-2">
                <select
                  value={currency}
                  onChange={e => setCurrency(e.target.value)}
                  aria-label="Currency"
                  className="shrink-0 rounded-2xl border border-body/15 bg-background px-3 py-2.5 text-sm font-semibold text-primary outline-none focus:border-primary"
                >
                  {CURRENCIES.map(c => (
                    <option key={c.code} value={c.symbol}>
                      {c.symbol} — {c.label}
                    </option>
                  ))}
                </select>
                <input
                  id="sell-amount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  required
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="min-w-0 flex-1 rounded-2xl border border-body/15 bg-background px-3.5 py-2.5 text-sm text-primary outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label htmlFor="sell-desc" className="mb-1 block text-xs font-medium text-muted-foreground">
                Description
              </label>
              <textarea
                id="sell-desc"
                rows={3}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Size, quantity, pickup/delivery location…"
                className="w-full resize-none rounded-2xl border border-body/15 bg-background px-3.5 py-2.5 text-sm text-primary outline-none focus:border-primary"
              />
            </div>

            {/* WhatsApp */}
            <div>
              <label htmlFor="sell-phone" className="mb-1 block text-xs font-medium text-muted-foreground">
                WhatsApp number <span className="text-urgent">*</span>
              </label>
              <input
                id="sell-phone"
                type="tel"
                required
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="e.g. 0244123456"
                className="w-full rounded-2xl border border-body/15 bg-background px-3.5 py-2.5 text-sm text-primary outline-none focus:border-primary"
              />
              <p className="mt-1 text-[10px] text-muted-foreground">
                Buyers will contact you directly on WhatsApp.
              </p>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-soft transition-transform active:scale-[0.99] disabled:opacity-50"
            >
              {saving ? "Saving…" : editingId ? "Save Changes" : "Post to Shop"}
            </button>
          </form>

          {/* My posted listings */}
          <section className="mt-6">
            <h2 className="font-display text-base font-bold text-primary">
              My Listings ({listings.length})
            </h2>

            {loadingList ? (
              <p className="mt-3 text-xs text-muted-foreground">Loading your listings…</p>
            ) : listings.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-body/10 bg-card/60 p-4 text-center text-xs text-muted-foreground">
                You haven't posted any products yet.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {listings.map(item => {
                  const { symbol, amount: amt } = formatPrice(item.price);
                  return (
                    <div
                      key={item.id}
                      className="flex gap-3 rounded-3xl border border-body/15 bg-card p-3 shadow-soft"
                    >
                      {item.images[0] && (
                        <img src={item.images[0]} alt={item.name} className="size-20 shrink-0 rounded-2xl object-cover" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-bold text-primary">{item.name}</p>
                          <span className="shrink-0 rounded-full bg-mind/15 px-2.5 py-0.5 text-xs font-semibold text-mind">
                            {symbol && <span className="opacity-70">{symbol} </span>}{amt}
                          </span>
                        </div>
                        {item.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
                        )}
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            className="flex items-center gap-1 rounded-full bg-background px-3 py-1 text-[11px] font-semibold text-primary hover:bg-muted/60"
                          >
                            <Pencil className="size-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(item.id)}
                            className="flex items-center gap-1 rounded-full bg-urgent/10 px-3 py-1 text-[11px] font-semibold text-urgent hover:bg-urgent/15"
                          >
                            <Trash2 className="size-3" /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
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
