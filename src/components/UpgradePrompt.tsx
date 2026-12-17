import { useNavigate } from "@tanstack/react-router";
import { Lock, X } from "lucide-react";

interface UpgradePromptProps {
  open: boolean;
  onClose: () => void;
  type: "chat" | "diagnose" | "calc";
}

const MESSAGES: Record<UpgradePromptProps["type"], string> = {
  chat:     "Free plan includes 3 AI messages. Upgrade to chat without limits.",
  diagnose: "Free plan includes 1 health check. Upgrade for unlimited diagnoses.",
  calc:     "Free plan includes 3 calculations. Upgrade for unlimited access.",
};

export function UpgradePrompt({ open, onClose, type }: UpgradePromptProps) {
  const navigate = useNavigate();

  if (!open) return null;

  function handleUpgrade() {
    onClose();
    void navigate({ to: "/settings" });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-4 pb-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[420px] rounded-3xl border border-body/15 bg-background p-6 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Lock className="size-5" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted/60"
          >
            <X className="size-4" />
          </button>
        </div>

        <h2 className="mt-4 font-display text-lg font-bold text-primary">
          You've reached your limit
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {MESSAGES[type]}
        </p>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={handleUpgrade}
            className="flex-1 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95"
          >
            Upgrade
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-2xl border border-body/15 bg-card py-3 text-sm font-semibold text-primary"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
