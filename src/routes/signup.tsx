import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff, Fish, Mail } from "lucide-react";
import { toast } from "sonner";
import {
  loadAuthUser,
  loadFarmProfile,
  saveAuthUser,
  saveFarmProfile,
  type AuthUser,
  type FarmProfile,
} from "@/lib/farm-profile";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Sign up — Fish Doctor" },
      { name: "description", content: "Create your Fish Doctor account with Google or email." },
    ],
  }),
  component: SignUpPage,
});

function GoogleIcon() {
  return (
    <svg className="size-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function SignUpPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Auto sign-in if user already has an active account, or surface OAuth errors
  useEffect(() => {
    const existing = loadAuthUser();
    if (existing) {
      const prof = loadFarmProfile();
      void navigate({ to: prof?.onboarded ? "/" : "/onboarding", replace: true });
      return;
    }
    const errParam = new URLSearchParams(window.location.search).get("error");
    if (errParam === "google_not_configured") {
      setError("Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Render Environment.");
    } else if (errParam === "google_cancelled") {
      setError("Google sign-in was cancelled.");
    } else if (errParam) {
      setError("Google sign-in failed. Please try again or use email.");
    }
  }, [navigate]);

  async function saveAndContinue(user: {
    name: string;
    email: string;
    password?: string;
    provider: "google" | "email";
  }) {
    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...user, mode }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        user?: AuthUser;
        profile?: FarmProfile | null;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not authenticate.");
        return;
      }
      const savedUser: AuthUser = data.user ?? {
        id: crypto.randomUUID(),
        name: user.name,
        email: user.email,
        provider: user.provider,
        createdAt: new Date().toISOString(),
      };
      saveAuthUser(savedUser);
      if (data.profile) {
        saveFarmProfile(data.profile);
      }

      toast.success(`Welcome to Fish Doctor${savedUser.name ? `, ${savedUser.name}` : ""}!`);
      if (data.profile?.onboarded) {
        void navigate({ to: "/", replace: true });
      } else {
        void navigate({ to: "/onboarding", replace: true });
      }
    } catch {
      const fallbackUser: AuthUser = {
        id: crypto.randomUUID(),
        name: user.name,
        email: user.email,
        provider: user.provider,
        createdAt: new Date().toISOString(),
      };
      saveAuthUser(fallbackUser);
      toast.success(`Welcome to Fish Doctor${user.name ? `, ${user.name}` : ""}!`);
      void navigate({ to: "/onboarding", replace: true });
    } finally {
      setLoading(false);
    }
  }

  function handleGoogleSignUp() {
    setError(null);
    setLoading(true);
    window.location.href = "/api/auth/google";
  }

  function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    void saveAndContinue({
      name: name.trim() || trimmedEmail.split("@")[0] || "Fish Keeper",
      email: trimmedEmail,
      password,
      provider: "email",
    });
  }

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto flex min-h-dvh max-w-[420px] flex-col bg-linear-to-b from-surface to-background px-5 pt-6 pb-8">
        <div className="my-auto py-6">
          <div className="flex flex-col items-center text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-mind/15 text-mind shadow-soft">
              <Fish className="size-7" />
            </span>
            <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-primary">
              {mode === "signup" ? "Create your Fish Doctor account" : "Welcome back"}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {mode === "signup"
                ? "Sign up to save your farm, ponds, and Fish Doctor chats."
                : "Sign in to access your fish farm and AI history."}
            </p>
          </div>

          <div className="mt-7 space-y-4">
            <button
              type="button"
              onClick={handleGoogleSignUp}
              disabled={loading}
              className="flex w-full items-center justify-center gap-3 rounded-2xl border border-body/15 bg-card px-4 py-3 text-sm font-semibold text-primary shadow-soft transition-transform hover:bg-card/80 active:scale-[0.99] disabled:opacity-50"
            >
              <GoogleIcon />
              Continue with Google
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-body/15" />
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">or</span>
              <div className="h-px flex-1 bg-body/15" />
            </div>

            {error && (
              <div className="rounded-2xl border border-urgent/20 bg-urgent/8 px-3.5 py-2.5 text-xs text-urgent">
                {error}
              </div>
            )}

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {mode === "signup" && (
                <div>
                  <label htmlFor="signup-name" className="mb-1 block text-xs font-medium text-muted-foreground">
                    Full name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Ama Mensah"
                    className="w-full rounded-2xl border border-body/15 bg-card px-4 py-3 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
                  />
                </div>
              )}

              <div>
                <label htmlFor="signup-email" className="mb-1 block text-xs font-medium text-muted-foreground">
                  Email address
                </label>
                <div className="relative">
                  <input
                    id="signup-email"
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-2xl border border-body/15 bg-card px-4 py-3 pr-10 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
                  />
                  <Mail className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>

              <div>
                <label htmlFor="signup-password" className="mb-1 block text-xs font-medium text-muted-foreground">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-2xl border border-body/15 bg-card px-4 py-3 pr-10 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(s => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-soft transition-transform hover:opacity-95 active:scale-[0.99] disabled:opacity-50"
              >
                {mode === "signup" ? "Sign up with email" : "Sign in with email"}
              </button>
            </form>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          {mode === "signup" ? "Already have an account?" : "New to Fish Doctor?"}{" "}
          <button
            type="button"
            onClick={() => { setError(null); setMode(m => (m === "signup" ? "signin" : "signup")); }}
            className="font-semibold text-primary underline underline-offset-2"
          >
            {mode === "signup" ? "Sign in" : "Create account"}
          </button>
        </p>
      </div>
    </div>
  );
}
