import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff, Mail } from "lucide-react";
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

function TermsContent() {
  return (
    <div className="space-y-4 text-sm text-foreground leading-relaxed">
      <p className="text-xs text-muted-foreground">Last updated: January 2026</p>
      <p>Welcome to Fish Doctor ("we", "us", "our"). By creating an account and using our application, you agree to these Terms of Service. Please read them carefully.</p>
      <h3 className="font-bold">1. Acceptance of Terms</h3>
      <p>By accessing or using Fish Doctor, you confirm that you are at least 18 years old and agree to be bound by these Terms. If you do not agree, do not use the app.</p>
      <h3 className="font-bold">2. Description of Service</h3>
      <p>Fish Doctor provides AI-assisted fish health diagnosis, pond management tools, weather alerts, a fish guide, and a marketplace for fish and aquaculture products. The AI diagnosis is for general guidance only and does not replace professional veterinary advice.</p>
      <h3 className="font-bold">3. User Accounts</h3>
      <p>You are responsible for maintaining the confidentiality of your account credentials. You must provide accurate information when creating an account. We reserve the right to suspend or terminate accounts that violate these Terms.</p>
      <h3 className="font-bold">4. Marketplace</h3>
      <p>The Shop feature allows users to list and purchase fish and aquaculture products. Fish Doctor acts as a platform only and is not responsible for the quality, safety, or legality of items listed. All transactions are between buyers and sellers directly. We use Paystack (for users in Africa) and PayPal (for users outside Africa) to process payments securely.</p>
      <h3 className="font-bold">5. Payments</h3>
      <p>Payments for Pro plan upgrades are processed through Paystack for users in Africa and PayPal for users outside Africa. By making a payment, you authorise the charge to your selected payment method. All sales are final unless otherwise stated. We comply with Paystack's, PayPal's, and applicable consumer protection laws.</p>
      <h3 className="font-bold">6. Regional Payment Methods</h3>
      <p>Fish Doctor uses your registered location to determine your payment method. Users located in Africa are served by Paystack. Users outside Africa are served by PayPal. Your location is recorded during onboarding and can be updated in Settings. Payment method assignment is automatic and cannot be manually overridden.</p>
      <h3 className="font-bold">7. Acceptable Use</h3>
      <p>You agree not to: use the app for any unlawful purpose; post false, misleading, or harmful content in the marketplace; attempt to reverse-engineer or interfere with the app; or use the AI for purposes other than fish and pond care.</p>
      <h3 className="font-bold">8. AI Disclaimer</h3>
      <p>The Fish Doctor AI provides general guidance based on the information you provide. It is not a substitute for professional veterinary or aquaculture advice. We are not liable for any harm or loss resulting from acting on AI-generated advice.</p>
      <h3 className="font-bold">9. Intellectual Property</h3>
      <p>All content, branding, and technology in Fish Doctor are owned by us or our licensors. You may not copy, distribute, or create derivative works without our written permission.</p>
      <h3 className="font-bold">10. Limitation of Liability</h3>
      <p>To the maximum extent permitted by law, Fish Doctor is not liable for any indirect, incidental, or consequential damages arising from your use of the app.</p>
      <h3 className="font-bold">11. Changes to Terms</h3>
      <p>We may update these Terms at any time. We will notify you of significant changes via the app. Continued use after changes constitutes acceptance.</p>
      <h3 className="font-bold">12. Contact</h3>
      <p>For questions about these Terms, contact us at support@fishdoctor.app</p>
    </div>
  );
}

function PrivacyContent() {
  return (
    <div className="space-y-4 text-sm text-foreground leading-relaxed">
      <p className="text-xs text-muted-foreground">Last updated: January 2026</p>
      <p>Fish Doctor ("we", "us", "our") is committed to protecting your privacy. This policy explains what data we collect, how we use it, and your rights.</p>
      <h3 className="font-bold">1. Information We Collect</h3>
      <p><strong>Account information:</strong> Name, email address, and authentication provider (Google or email/password).</p>
      <p><strong>Farm profile:</strong> Farm name, fish species and quantities, pond count, location (GPS coordinates or city name), pond photo, and profile picture — provided voluntarily by you.</p>
      <p><strong>Usage data:</strong> AI chat history, Fish Doctor diagnoses, marketplace listings, and app activity.</p>
      <p><strong>Device data:</strong> Device type, browser, and notification preferences.</p>
      <h3 className="font-bold">2. How We Use Your Data</h3>
      <p>We use your data to: provide and improve the app; personalise AI advice to your farm; send weather and health notifications you opt into; process marketplace transactions; and comply with legal obligations.</p>
      <h3 className="font-bold">3. Data Storage and Security</h3>
      <p>Your data is stored in a secure PostgreSQL database hosted on Render.com. We use HTTPS encryption for all data in transit. Passwords are hashed and never stored in plain text. We do not sell your personal data to third parties.</p>
      <h3 className="font-bold">4. Sharing of Data</h3>
      <p>We share your data only with: Paystack (for payment processing); Google (if you sign in with Google); and service providers who help us operate the app, bound by confidentiality agreements. We do not share your data with advertisers.</p>
      <h3 className="font-bold">5. Marketplace Listings</h3>
      <p>When you post a product in the Shop, your seller name, product details, price, and WhatsApp number are visible to other users. You choose what information to share in your listing.</p>
      <h3 className="font-bold">6. Notifications</h3>
      <p>If you grant notification permission, we may send you weather alerts, fish health reminders, and check-in messages. You can withdraw permission at any time in your device settings.</p>
      <h3 className="font-bold">7. Location Data</h3>
      <p>Location is used only to provide weather forecasts and local market prices. We do not track your real-time location or share it with third parties.</p>
      <h3 className="font-bold">8. Your Rights</h3>
      <p>You have the right to: access the data we hold about you; correct inaccurate data; request deletion of your account and data; and withdraw consent for notifications at any time. To exercise these rights, contact support@fishdoctor.app</p>
      <h3 className="font-bold">9. Data Retention</h3>
      <p>We retain your data for as long as your account is active. If you delete your account, your personal data is permanently deleted within 30 days, except where required by law.</p>
      <h3 className="font-bold">10. Children's Privacy</h3>
      <p>Fish Doctor is not directed at children under 13. We do not knowingly collect data from children under 13.</p>
      <h3 className="font-bold">11. Changes to this Policy</h3>
      <p>We may update this Privacy Policy. We will notify you of significant changes via the app.</p>
      <h3 className="font-bold">12. Contact</h3>
      <p>For privacy questions or data requests, email us at privacy@fishdoctor.app</p>
    </div>
  );
}

function SignUpPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showTerms, setShowTerms] = useState<"terms" | "privacy" | null>(null);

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
      name: trimmedEmail.split("@")[0] || "Fish Keeper",
      email: trimmedEmail,
      password,
      provider: "email",
    });
  }

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto flex min-h-dvh max-w-[420px] flex-col bg-linear-to-b from-surface to-background px-5 pt-6 pb-8">
        <div className="my-auto py-6">
          <div className="text-center">
            <h1 className="font-display text-2xl font-bold tracking-tight text-primary">
              {mode === "signup" ? "Create your Fish Doctor account" : "Welcome back"}
            </h1>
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
        {mode === "signup" && (
          <p className="mt-3 text-center text-[11px] text-muted-foreground leading-relaxed">
            By creating an account you agree to our{" "}
            <button type="button" onClick={() => setShowTerms("terms")} className="underline underline-offset-2 text-primary">Terms of Service</button>
            {" "}and{" "}
            <button type="button" onClick={() => setShowTerms("privacy")} className="underline underline-offset-2 text-primary">Privacy Policy</button>.
          </p>
        )}
      </div>

      {/* Terms / Privacy modal */}
      {showTerms && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={() => setShowTerms(null)}>
          <div className="w-full max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-background px-5 pt-5 pb-10" onClick={e => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-primary">{showTerms === "terms" ? "Terms of Service" : "Privacy Policy"}</h2>
              <button type="button" onClick={() => setShowTerms(null)} className="text-muted-foreground text-lg leading-none">✕</button>
            </div>
            {showTerms === "terms" ? <TermsContent /> : <PrivacyContent />}
          </div>
        </div>
      )}
    </div>
  );
}
