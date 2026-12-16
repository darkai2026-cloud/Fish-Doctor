import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, CheckCircle2, Play, Send, Stethoscope, Video, X } from "lucide-react";
import { toast } from "sonner";
import { compressImage, extractVideoFrames } from "@/lib/media-utils";
import { loadAuthUser, loadFarmProfile } from "@/lib/farm-profile";

function renderMarkdownSimple(text: string) {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;

  function inline(str: string): React.ReactNode {
    const parts = str.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
    return parts.map((p, j) => {
      if (p.startsWith("**") && p.endsWith("**")) return <strong key={j} className="font-semibold">{p.slice(2,-2)}</strong>;
      if (p.startsWith("*") && p.endsWith("*") && p.length > 2) return <em key={j}>{p.slice(1,-1)}</em>;
      if (p.startsWith("`") && p.endsWith("`")) return <code key={j} className="rounded bg-muted/50 px-1 font-mono text-[13px]">{p.slice(1,-1)}</code>;
      return p;
    });
  }

  while (i < lines.length) {
    const line = lines[i]!;
    const t = line.trim();

    if (t === "") { elements.push(<div key={i} className="h-2" />); i++; continue; }

    if (t.startsWith("### ")) { elements.push(<h3 key={i} className="mt-3 mb-0.5 text-sm font-bold text-primary">{inline(t.slice(4))}</h3>); i++; continue; }
    if (t.startsWith("## ")) { elements.push(<h2 key={i} className="mt-4 mb-1 text-base font-bold text-primary">{inline(t.slice(3))}</h2>); i++; continue; }
    if (t.startsWith("# ")) { elements.push(<h1 key={i} className="mt-4 mb-1 text-lg font-bold text-primary">{inline(t.slice(2))}</h1>); i++; continue; }

    if (/^[-*_]{3,}$/.test(t)) { elements.push(<hr key={i} className="my-3 border-body/15" />); i++; continue; }

    if (t.startsWith("⚠️") || t.toUpperCase().startsWith("WARNING") || t.startsWith("🚨")) {
      elements.push(<div key={i} className="my-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-sm font-semibold text-warn">{inline(t)}</div>);
      i++; continue;
    }

    if (t.startsWith("|")) {
      const rows: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|")) { rows.push(lines[i]!.trim()); i++; }
      const data = rows.filter(r => !/^\|[-| :]+\|$/.test(r));
      const parse = (r: string) => r.split("|").slice(1,-1).map(c => c.trim());
      const [hdr, ...body] = data;
      elements.push(
        <div key={`t${i}`} className="my-2 overflow-x-auto rounded-xl border border-body/15">
          <table className="w-full text-[13px]">
            {hdr && <thead className="bg-muted/40"><tr>{parse(hdr).map((c,ci) => <th key={ci} className="px-3 py-1.5 text-left font-semibold text-primary">{inline(c)}</th>)}</tr></thead>}
            <tbody>{body.map((r,ri) => <tr key={ri} className="border-t border-body/10">{parse(r).map((c,ci) => <td key={ci} className="px-3 py-1.5 text-muted-foreground">{inline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
      continue;
    }

    if (/^[-*+] /.test(t)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+] /.test(lines[i]!.trim())) { items.push(lines[i]!.trim().slice(2)); i++; }
      elements.push(<ul key={`ul${i}`} className="my-1.5 space-y-1 pl-4">{items.map((it,ii) => <li key={ii} className="flex gap-2 text-sm leading-relaxed text-primary"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary/60" /><span>{inline(it)}</span></li>)}</ul>);
      continue;
    }

    if (/^\d+\. /.test(t)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\. /.test(lines[i]!.trim())) { items.push(lines[i]!.trim().replace(/^\d+\. /,"")); i++; }
      elements.push(<ol key={`ol${i}`} className="my-1.5 space-y-1 pl-4">{items.map((it,ii) => <li key={ii} className="flex gap-2 text-sm leading-relaxed text-primary"><span className="shrink-0 font-semibold text-primary/60">{ii+1}.</span><span>{inline(it)}</span></li>)}</ol>);
      continue;
    }

    elements.push(<p key={i} className="text-sm leading-relaxed text-primary">{inline(t)}</p>);
    i++;
  }
  return elements;
}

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
        signal: AbortSignal.timeout(120000),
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
            <div className="space-y-0.5">
              {renderMarkdownSimple(result)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
