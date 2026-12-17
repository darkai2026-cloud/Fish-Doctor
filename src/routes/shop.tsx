import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Home, MessageCircle, Phone, Search, Settings, ShoppingBag, Store } from "lucide-react";
import { loadAuthUser } from "@/lib/farm-profile";
import type { ProductItem } from "@/routes/api.products";
import { formatPrice } from "@/routes/sell";
import { PageSkeleton } from "@/components/PageSkeleton";

export const Route = createFileRoute("/shop")({
  head: () => ({
    meta: [
      { title: "Shop — Fish Doctor" },
      { name: "description", content: "Browse fish, feeds, and pond supplies from local farmers." },
    ],
  }),
  component: ShopPage,
});

const nav = [
  { label: "Summary", Icon: Home, to: "/" },
  { label: "AI Chat", Icon: MessageCircle, to: "/chat" },
  { label: "Shop", Icon: ShoppingBag, to: "/shop" },
  { label: "Sell", Icon: Store, to: "/sell" },
  { label: "Settings", Icon: Settings, to: "/settings" },
];

function openWhatsApp(phone: string, productName: string, price: string) {
  const digits = phone.replace(/\D/g, "");
  const number = digits.startsWith("0") ? "233" + digits.slice(1) : digits;
  const msg = encodeURIComponent(
    `Hi! I saw your listing for *${productName}* (${price}) on Fish Doctor and I'd like to buy it. Is it still available?`
  );
  window.open(`https://wa.me/${number}?text=${msg}`, "_blank", "noopener,noreferrer");
}

function openCall(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const number = digits.startsWith("0") ? "+233" + digits.slice(1) : "+" + digits;
  window.location.href = `tel:${number}`;
}

function ProductCard({ item }: { item: ProductItem }) {
  const image = item.images[0];
  const phone = item.phone ?? "";
  const callPhone = item.callPhone ?? "";
  const { symbol, amount } = formatPrice(item.price);

  return (
    <article className="overflow-hidden rounded-2xl bg-white shadow-sm border border-gray-100">
      {/* Image */}
      <div className="relative h-40 w-full bg-gray-100">
        {image ? (
          <img src={image} alt={item.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-gray-300 text-4xl">🐟</div>
        )}
        {/* Price pill overlaid on image */}
        <div className="absolute bottom-2 left-2 flex items-baseline gap-0.5 rounded-full bg-black/60 px-2.5 py-1 backdrop-blur-sm">
          {symbol && <span className="text-[10px] font-medium text-white/70">{symbol}</span>}
          <span className="text-sm font-bold text-white">{amount}</span>
        </div>
      </div>

      {/* Body */}
      <div className="px-3 pt-2.5 pb-3">
        <h2 className="text-sm font-bold text-gray-900 leading-tight truncate">{item.name}</h2>
        {item.category && (
          <span className="inline-block mt-0.5 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-500">{item.category}</span>
        )}
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
          {item.quantity && (
            <p className="text-[11px] text-gray-600 font-medium">Qty: {item.quantity}</p>
          )}
          {item.location && (
            <p className="text-[11px] text-gray-500 flex items-center gap-0.5">
              <svg className="size-2.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.5"/></svg>
              {item.location}
            </p>
          )}
        </div>
        {item.description && (
          <p className="mt-0.5 text-xs text-gray-500 line-clamp-1">{item.description}</p>
        )}

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold text-gray-700">{item.sellerName}</p>
            <p className="text-[10px] text-gray-400">
              {new Date(item.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {phone && (
              <button
                type="button"
                onClick={() => openWhatsApp(phone, item.name, item.price)}
                className="flex items-center gap-1 rounded-full bg-[#25D366] px-2.5 py-1.5 text-[11px] font-bold text-white active:opacity-80"
              >
                <svg viewBox="0 0 24 24" className="size-3.5 fill-white" xmlns="http://www.w3.org/2000/svg">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                  <path d="M12 0C5.373 0 0 5.373 0 12c0 2.127.558 4.126 1.533 5.857L.057 23.743a.5.5 0 0 0 .6.6l5.945-1.47A11.95 11.95 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.885 0-3.65-.523-5.157-1.43l-.37-.22-3.828.947.964-3.735-.242-.386A9.953 9.953 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
                </svg>
                Buy
              </button>
            )}
            {callPhone && (
              <button
                type="button"
                onClick={() => openCall(callPhone)}
                className="flex items-center gap-1 rounded-full bg-primary px-2.5 py-1.5 text-[11px] font-bold text-primary-foreground active:opacity-80"
              >
                <Phone className="size-3" />
                Call
              </button>
            )}
            {!phone && !callPhone && (
              <span className="rounded-full bg-gray-100 px-3 py-1.5 text-[10px] text-gray-400">
                No contact
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function ShopPage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [pageLoading, setPageLoading] = useState(true);

  useEffect(() => {
    if (!loadAuthUser()) {
      void navigate({ to: "/signup", replace: true });
      return;
    }
    fetch("/api/products")
      .then(r => r.json() as Promise<{ products?: ProductItem[] }>)
      .then(data => setProducts(data.products ?? []))
      .catch(() => setProducts([]))
      .finally(() => { setLoading(false); setPageLoading(false); });
  }, [navigate]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? products.filter(
        p =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.sellerName.toLowerCase().includes(q)
      )
    : products;

  if (pageLoading) return <PageSkeleton variant="shop" />;

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background">
        <main className="px-4 pt-5 pb-[calc(96px+env(safe-area-inset-bottom))]">
          <header className="flex items-center justify-between">
            <h1 className="font-display text-xl font-bold text-primary">Shop</h1>
            <Link
              to="/sell"
              className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
            >
              + Sell item
            </Link>
          </header>

          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search fish, feed, equipment…"
              className="w-full rounded-2xl border border-body/15 bg-card py-2.5 pl-10 pr-4 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
            />
          </div>

          <div className="mt-4">
            {loading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Loading products…</p>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl border border-body/15 bg-card p-6 text-center">
                <p className="text-sm font-semibold text-primary">No products yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Be the first to list fish, feed, or pond supplies.
                </p>
                <Link
                  to="/sell"
                  className="mt-4 inline-block rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                >
                  Sell a product
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {filtered.map(item => <ProductCard key={item.id} item={item} />)}
              </div>
            )}
          </div>
        </main>

        <nav
          aria-label="Main navigation"
          className="fixed bottom-0 left-1/2 z-50 grid w-full max-w-[420px] -translate-x-1/2 grid-cols-5 rounded-t-3xl bg-primary px-2 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]"
        >
          {nav.map(({ label, Icon, to }) => {
            const active = label === "Shop";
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
