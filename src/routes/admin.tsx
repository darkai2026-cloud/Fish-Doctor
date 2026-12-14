import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Crown, Lock, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — Fish Doctor" },
      { name: "description", content: "Fish Doctor admin dashboard." },
    ],
  }),
  component: AdminPage,
});

interface AdminUser {
  id: string;
  name: string;
  email: string;
  provider: string;
  isPro: boolean;
  farmName: string;
  createdAt: string;
}

function AdminPage() {
  const [password, setPassword] = useState("");
  const [authedPassword, setAuthedPassword] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "pro" | "free">("all");

  async function loadUsers(pw: string) {
    setLoading(true);
    try {
      const res = await fetch("/api/admin", {
        headers: { "x-admin-password": pw },
      });
      if (!res.ok) throw new Error("Unauthorized");
      const data = (await res.json()) as { users?: AdminUser[] };
      setUsers(data.users ?? []);
    } catch {
      toast.error("Could not load accounts.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        setError("Incorrect admin password.");
        return;
      }
      setAuthedPassword(password);
      await loadUsers(password);
    } catch {
      setError("Could not verify password.");
    } finally {
      setLoading(false);
    }
  }

  async function togglePro(user: AdminUser) {
    if (!authedPassword) return;
    const nextPro = !user.isPro;
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": authedPassword,
        },
        body: JSON.stringify({ userId: user.id, isPro: nextPro }),
      });
      if (!res.ok) {
        toast.error("Failed to update status.");
        return;
      }
      setUsers(prev => prev.map(u => (u.id === user.id ? { ...u, isPro: nextPro } : u)));
      toast.success(`${user.email} is now ${nextPro ? "Pro" : "Free"}`);
    } catch {
      toast.error("Failed to update status.");
    }
  }

  if (!authedPassword) {
    return (
      <div className="min-h-dvh bg-background font-sans text-foreground">
        <div className="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center px-6">
          <div className="rounded-3xl border border-body/15 bg-card p-6 shadow-soft">
            <div className="flex items-center gap-2.5 text-primary">
              <Lock className="size-5 text-mind" />
              <h1 className="font-display text-xl font-bold">Admin Access</h1>
            </div>
            <form onSubmit={handleLogin} className="mt-5 space-y-3">
              {error && (
                <p className="rounded-2xl bg-urgent/10 px-3 py-2 text-xs text-urgent">{error}</p>
              )}
              <input
                type="password"
                autoFocus
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-2xl border border-body/15 bg-background px-4 py-3 text-sm text-primary outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {loading ? "Checking…" : "Unlock Admin"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const proCount = users.filter(u => u.isPro).length;
  const freeCount = users.length - proCount;
  const q = query.trim().toLowerCase();
  const filtered = users.filter(u => {
    if (filter === "pro" && !u.isPro) return false;
    if (filter === "free" && u.isPro) return false;
    if (
      q &&
      !u.email.toLowerCase().includes(q) &&
      !u.name.toLowerCase().includes(q) &&
      !u.farmName.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[480px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-mind" />
            <h1 className="font-display text-lg font-bold text-primary">Fish Doctor Admin</h1>
          </div>
          <button
            type="button"
            onClick={() => void loadUsers(authedPassword)}
            disabled={loading}
            aria-label="Refresh accounts"
            className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft disabled:opacity-50"
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </header>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-body/15 bg-card p-3 text-center shadow-soft">
            <p className="text-[11px] text-muted-foreground">Total</p>
            <p className="mt-0.5 font-display text-xl font-bold text-primary">{users.length}</p>
          </div>
          <div className="rounded-2xl border border-body/15 bg-card p-3 text-center shadow-soft">
            <p className="text-[11px] text-muted-foreground">Pro</p>
            <p className="mt-0.5 font-display text-xl font-bold text-mind">{proCount}</p>
          </div>
          <div className="rounded-2xl border border-body/15 bg-card p-3 text-center shadow-soft">
            <p className="text-[11px] text-muted-foreground">Free</p>
            <p className="mt-0.5 font-display text-xl font-bold text-primary">{freeCount}</p>
          </div>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search email, name, or farm…"
            className="w-full rounded-2xl border border-body/15 bg-card py-2.5 pl-10 pr-4 text-sm text-primary outline-none focus:border-primary"
          />
        </div>

        <div className="mt-3 flex gap-2">
          {(["all", "pro", "free"] as const).map(f => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${
                filter === f ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-2.5">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No accounts found.</p>
          ) : (
            filtered.map(u => (
              <div
                key={u.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-body/15 bg-card px-4 py-3 shadow-soft"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-bold text-primary">{u.email}</p>
                    <span className="rounded-full bg-background px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                      {u.provider}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {u.farmName ? `${u.farmName} · ` : ""}
                    {new Date(u.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void togglePro(u)}
                  className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                    u.isPro
                      ? "bg-mind/15 text-mind hover:bg-mind/25"
                      : "bg-background text-muted-foreground hover:text-primary"
                  }`}
                >
                  {u.isPro && <Crown className="size-3.5" />}
                  {u.isPro ? "Pro" : "Free"}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
