import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowUpRight, Crown, Lock, LogOut, RefreshCw, Search, ShieldCheck, Trash2 } from "lucide-react";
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
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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
      toast.success(nextPro ? `Promoted ${user.email} to Pro` : `Changed ${user.email} to Free`);
    } catch {
      toast.error("Failed to update status.");
    }
  }

  async function deleteUser(user: AdminUser) {
    if (!authedPassword) return;
    try {
      const res = await fetch(`/api/admin?userId=${encodeURIComponent(user.id)}`, {
        method: "DELETE",
        headers: { "x-admin-password": authedPassword },
      });
      if (!res.ok) {
        toast.error("Could not delete account.");
        return;
      }
      setUsers(prev => prev.filter(u => u.id !== user.id));
      setConfirmDeleteId(null);
      toast.success(`Deleted ${user.email}`);
    } catch {
      toast.error("Could not delete account.");
    }
  }

  if (!authedPassword) {
    return (
      <div className="min-h-dvh bg-background font-sans text-foreground">
        <div className="mx-auto flex min-h-dvh max-w-[400px] flex-col justify-center px-6">
          <div className="rounded-3xl border border-body/15 bg-card p-6 shadow-soft">
            <div className="flex items-center gap-2.5 text-primary">
              <span className="grid size-10 place-items-center rounded-2xl bg-mind/15 text-mind">
                <Lock className="size-5" />
              </span>
              <div>
                <h1 className="font-display text-lg font-bold">Admin Console</h1>
                <p className="text-xs text-muted-foreground">Fish Doctor</p>
              </div>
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
                className="w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-50"
              >
                {loading ? "Checking…" : "Unlock"}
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
      <div className="mx-auto min-h-dvh max-w-2xl bg-linear-to-b from-surface to-background px-4 pt-6 pb-12">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-2xl bg-mind/15 text-mind">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <h1 className="font-display text-lg font-bold text-primary">Fish Doctor Admin</h1>
              <p className="text-xs text-muted-foreground">Manage accounts, Pro plans, and farms</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadUsers(authedPassword)}
              disabled={loading}
              aria-label="Refresh accounts"
              className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft hover:bg-card/80 disabled:opacity-50"
            >
              <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => { setAuthedPassword(null); setPassword(""); setUsers([]); }}
              aria-label="Lock admin"
              className="grid size-9 place-items-center rounded-full bg-card text-muted-foreground shadow-soft hover:text-urgent"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </header>

        {/* Stats */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
            <p className="text-xs font-medium text-muted-foreground">Total Accounts</p>
            <p className="mt-1 font-display text-2xl font-bold text-primary">{users.length}</p>
          </div>
          <div className="rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
            <p className="text-xs font-medium text-muted-foreground">Pro Plan</p>
            <p className="mt-1 font-display text-2xl font-bold text-mind">{proCount}</p>
          </div>
          <div className="rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
            <p className="text-xs font-medium text-muted-foreground">Free Plan</p>
            <p className="mt-1 font-display text-2xl font-bold text-primary">{freeCount}</p>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search by email, name, or farm…"
              className="w-full rounded-2xl border border-body/15 bg-card py-2.5 pl-10 pr-4 text-sm text-primary outline-none focus:border-primary"
            />
          </div>
          <div className="flex gap-2">
            {(["all", "pro", "free"] as const).map(f => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-full px-4 py-2 text-xs font-semibold capitalize transition-colors ${
                  filter === f ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-primary"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Accounts list */}
        <div className="mt-4 space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-3xl border border-body/15 bg-card p-8 text-center shadow-soft">
              <p className="text-sm font-semibold text-primary">No accounts found</p>
              <p className="mt-1 text-xs text-muted-foreground">Try clearing your search or filter.</p>
            </div>
          ) : (
            filtered.map(u => {
              const initial = (u.farmName || u.name || u.email || "?").charAt(0).toUpperCase();
              const confirming = confirmDeleteId === u.id;
              return (
                <div
                  key={u.id}
                  className="rounded-3xl border border-body/15 bg-card p-4 shadow-soft"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`grid size-10 shrink-0 place-items-center rounded-2xl font-display text-sm font-bold ${
                        u.isPro ? "bg-mind/15 text-mind" : "bg-primary/10 text-primary"
                      }`}>
                        {initial}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-bold text-primary">{u.email}</p>
                          <span className="rounded-full bg-background px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                            {u.provider}
                          </span>
                          {u.isPro ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-mind/15 px-2 py-0.5 text-[10px] font-bold text-mind">
                              <Crown className="size-3" /> PRO
                            </span>
                          ) : (
                            <span className="rounded-full bg-background px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                              FREE
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {u.farmName ? `Farm: ${u.farmName} · ` : ""}
                          Joined {new Date(u.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-body/10 pt-3">
                    <button
                      type="button"
                      onClick={() => void togglePro(u)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        u.isPro
                          ? "bg-background text-muted-foreground hover:text-primary"
                          : "bg-mind/15 text-mind hover:bg-mind/25"
                      }`}
                    >
                      {u.isPro ? (
                        <>Demote to Free</>
                      ) : (
                        <>
                          <ArrowUpRight className="size-3.5" />
                          Promote to Pro
                        </>
                      )}
                    </button>

                    {confirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void deleteUser(u)}
                          className="rounded-full bg-urgent px-3.5 py-1.5 text-xs font-semibold text-white"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-full bg-background px-3 py-1.5 text-xs font-semibold text-muted-foreground"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(u.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-urgent/10 px-3.5 py-1.5 text-xs font-semibold text-urgent hover:bg-urgent/15"
                      >
                        <Trash2 className="size-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
