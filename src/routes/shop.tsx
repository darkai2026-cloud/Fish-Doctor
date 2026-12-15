import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Home, MessageCircle, Search, Settings, ShoppingBag, Store } from "lucide-react";
import { loadAuthUser } from "@/lib/farm-profile";
import type { ProductItem } from "@/routes/api.products";
import { formatPrice } from "@/routes/sell";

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

function PriceBadge({ raw }: { raw: string }) {
  const { symbol, amount } = formatPrice(raw);
  return (
    <div className="flex items-baseline gap-0.5">
      {symbol && (
        <span className="text-[11px] font-semibold text-mind/70">{symbol}</span>
      )}
      <span className="text-base font-extrabold leading-none text-mind">{amount}</span>
    </div>
  );
}

function ProductCard({ item }: { item: ProductItem }) {
  const image = item.images[0];
  const phone = item.phone ?? "";

  return (
    <article className="flex items-stretch gap-0 overflow-hidden rounded-2xl border border-body/10 bg-card shadow-soft">
      {/* Left: image */}
      <div className="relative w-[88px] shrink-0">
        {image ? (
          <img src={image} alt={item.name} className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full bg-muted/30" />
        )}
      </div>

      {/* Right: content */}
      <div className="flex flex-1 flex-col justify-between gap-1.5 px-3 py-2.5">
        {/* Top row: name + price */}
        <div className="flex items-start justify-between gap-2">
          <h2 className="line-clamp-2 text-sm font-bold leading-snug text-primary flex-1">{item.name}</h2>
          <PriceBadge raw={item.price} />
        </div>

        {/* Description */}
        {item.description && (
          <p className="line-clamp-1 text-[11px] leading-relaxed text-muted-foreground">
            {item.description}
          </p>
        )}

        {/* Bottom row: seller + date + buy button */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold text-primary">{item.sellerName}</p>
            <p className="text-[10px] text-muted-foreground">
              {new Date(item.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}
            </p>
          </div>
          {phone ? (
            <button
              type="button"
              onClick={() => openWhatsApp(phone, item.name, item.price)}
              className="shrink-0 rounded-xl bg-[#25D366] px-3.5 py-1.5 text-[11px] font-bold text-white shadow-sm active:opacity-80"
            >
              Buy
            </button>
          ) : (
            <span className="shrink-0 rounded-xl bg-muted/40 px-3 py-1.5 text-[10px] text-muted-foreground">
              No contact
            </span>
          )}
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

  useEffect(() => {
    if (!loadAuthUser()) {
      void navigate({ to: "/signup", replace: true });
      return;
    }
    fetch("/api/products")
      .then(r => r.json() as Promise<{ products?: ProductItem[] }>)
      .then(data => setProducts(data.products ?? []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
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

          <div className="mt-4 space-y-2.5">
            {loading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Loading products…</p>
            ) : filtered.length === 0 ? (
              <div className="rounded-3xl border border-body/15 bg-card p-6 text-center shadow-soft">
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
              filtered.map(item => <ProductCard key={item.id} item={item} />)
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
