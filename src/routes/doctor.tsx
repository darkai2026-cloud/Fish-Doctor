import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, CheckCircle2, Play, Send, Stethoscope, Video, X } from "lucide-react";
import { toast } from "sonner";
import { compressImage, extractVideoFrames } from "@/lib/media-utils";
import { loadAuthUser, loadFarmProfile } from "@/lib/farm-profile";

export const Route = createFileRoute("/doctor")({
  head: () => ({
    meta: [
      { title: "Fish Doctor — Diagnosis" },
      { name: "description", content: "Upload a fish photo or video for instant AI diagnosis." },
    ],
  }),
  component: DoctorPage,
});

interface MediaAttachment {
  kind: "image" | "video";
  previewUrl: string;
  frames: string[];
}

function DoctorPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [media, setMedia] = useState<MediaAttachment | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [notes, setNotes] = useState("");
  const [diagnosing, setDiagnosing] = useState(false);
  const [result, setResult] = useState("");

  useEffect(() => {
    if (!loadAuthUser()) {
      void navigate({ to: "/signup", replace: true });
    }
  }, [navigate]);

  async function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setExtracting(true);
    try {
      if (file.type.startsWith("video/")) {
        const { previewUrl, frames } = await extractVideoFrames(file, 4);
        setMedia({ kind: "video", previewUrl, frames });
      } else {
        const compressed = await compressImage(file, 1024);
        setMedia({ kind: "image", previewUrl: compressed, frames: [compressed] });
      }
    } catch {
      toast.error("Could not load that file.");
    } finally {
      setExtracting(false);
    }
  }

  async function runDiagnosis(e: React.FormEvent) {
    e.preventDefault();
    if ((!media && !notes.trim()) || diagnosing || extracting) return;

    setDiagnosing(true);
    setResult("");

    const promptText = media
      ? `${media.kind === "video" ? `[Video attached: ${media.frames.length} sequential frames from user's fish/pond video]` : "[Photo attached]"} Diagnose my fish. Tell me clearly if there is any illness, parasite, injury, or water problem and exact step-by-step treatment. If everything looks healthy with no error, tell me they look healthy and give quick preventive tips.${notes.trim() ? ` User notes: ${notes.trim()}` : ""}`
      : `Diagnose this fish/pond issue and give step-by-step treatment (or reassure if everything sounds normal): ${notes.trim()}`;

    const content = media
      ? [
          { type: "text", text: promptText },
          ...media.frames.map(url => ({ type: "image_url", image_url: { url } })),
        ]
      : promptText;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content }],
          farmProfile: loadFarmProfile(),
        }),
        signal: AbortSignal.timeout(60000),
      });

      if (!res.ok || !res.body) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Failed to reach Fish Doctor");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        let added = "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (payload === "[DONE]") break;
          try {
            const chunk = JSON.parse(payload) as {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            added += chunk.choices?.[0]?.delta?.content ?? "";
          } catch {}
        }
        if (added) {
          accumulated += added;
          setResult(accumulated);
        }
      }

      if (accumulated) {
        const user = loadAuthUser();
        if (user) {
          const userDisplay = notes.trim() || (media?.kind === "video" ? "Video health check" : "Photo health check");
          void fetch("/api/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: crypto.randomUUID(),
              userId: user.id,
              title: `Fish Doctor: ${userDisplay.slice(0, 28)}`,
              createdAt: new Date().toISOString(),
              messages: [
                { role: "user", text: userDisplay, mediaKind: media?.kind, ts: new Date().toISOString() },
                { role: "ai", text: accumulated, ts: new Date().toISOString() },
              ],
            }),
          }).catch(() => {});
        }
      }
    } catch {
      toast.error("Could not complete diagnosis. Please try again.");
    } finally {
      setDiagnosing(false);
    }
  }

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
        <header className="flex items-center gap-3">
          <Link to="/" aria-label="Back" className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft">
            <ArrowLeft className="size-5" />
          </Link>
          <div className="flex items-center gap-2">
            <Stethoscope className="size-5 text-mind" />
            <h1 className="font-display text-lg font-bold text-primary">Fish Doctor</h1>
          </div>
        </header>

        <form onSubmit={runDiagnosis} className="mt-5 space-y-4">
          {/* Media upload */}
          {media ? (
            <div className="relative overflow-hidden rounded-3xl border border-body/15 bg-black shadow-soft">
              {media.kind === "video" ? (
                <video src={media.previewUrl} controls playsInline className="h-52 w-full object-cover" />
              ) : (
                <img src={media.previewUrl} alt="Fish upload" className="h-52 w-full object-cover" />
              )}
              <button
                type="button"
                onClick={() => setMedia(null)}
                aria-label="Remove media"
                className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-black/65 text-white"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={extracting}
              className="flex w-full flex-col items-center justify-center gap-2.5 rounded-3xl border border-dashed border-body/25 bg-card/70 py-10 text-center transition-colors hover:bg-card"
            >
              <div className="flex items-center gap-3 text-mind">
                <Camera className="size-6" />
                <Video className="size-6" />
                <Play className="size-5" />
              </div>
              <p className="text-sm font-semibold text-primary">
                {extracting ? "Preparing video frames…" : "Upload fish photo or video"}
              </p>
              <p className="text-xs text-muted-foreground">
                Fish Doctor checks for illness, spots, fin rot, or distress
              </p>
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={handlePick} />

          {/* Text description */}
          <textarea
            rows={3}
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Describe symptoms (e.g. white spots, gasping at surface, not eating)…"
            className="w-full resize-none rounded-3xl border border-body/15 bg-card p-4 text-sm text-primary shadow-soft outline-none placeholder:text-muted-foreground/60 focus:border-primary"
          />

          <button
            type="submit"
            disabled={(!media && !notes.trim()) || diagnosing || extracting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-soft transition-opacity disabled:opacity-40"
          >
            <Send className="size-4" />
            {diagnosing ? "Inspecting…" : "Check Fish Health"}
          </button>
        </form>

        {/* Diagnosis result */}
        {result && (
          <section className="mt-6 rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-mind">
              <CheckCircle2 className="size-4" />
              Diagnosis Report
            </div>
            <div className="space-y-1.5 text-sm leading-relaxed text-primary">
              {result.split("\n").map((line, i) =>
                line.trim() === "" ? (
                  <div key={i} className="h-2" />
                ) : (
                  <p key={i}>
                    {line.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
                      part.startsWith("**") && part.endsWith("**") ? (
                        <strong key={idx} className="font-semibold">{part.slice(2, -2)}</strong>
                      ) : (
                        part
                      )
                    )}
                  </p>
                )
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
