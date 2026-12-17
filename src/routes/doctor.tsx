import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, CheckCircle2, ChevronRight, Clock, Play, Send, Stethoscope, Trash2, Video, X } from "lucide-react";
import { toast } from "sonner";
import { compressImage, extractVideoFrames } from "@/lib/media-utils";
import { loadAuthUser, loadFarmProfile } from "@/lib/farm-profile";
import { PageSkeleton } from "@/components/PageSkeleton";
import type { DiagnosisItem } from "@/routes/api.diagnoses";
import { isAtLimit, incrementFeatureUsage } from "@/lib/usage-limits";
import { UpgradePrompt } from "@/components/UpgradePrompt";

// ── Markdown renderer ────────────────────────────────────────────────────────
function renderMd(text: string) {
  const lines = text.split("\n");
  const out: React.ReactNode[] = [];
  let i = 0;

  function inline(str: string): React.ReactNode {
    const parts = str.split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
    return parts.map((p, j) => {
      if (p.startsWith("***") && p.endsWith("***")) return <strong key={j}><em>{p.slice(3,-3)}</em></strong>;
      if (p.startsWith("**") && p.endsWith("**")) return <strong key={j} className="font-semibold">{p.slice(2,-2)}</strong>;
      if (p.startsWith("*") && p.endsWith("*") && p.length > 2) return <em key={j}>{p.slice(1,-1)}</em>;
      if (p.startsWith("`") && p.endsWith("`")) return <code key={j} className="rounded bg-muted/50 px-1 font-mono text-[13px]">{p.slice(1,-1)}</code>;
      return p;
    });
  }

  while (i < lines.length) {
    const t = lines[i]!.trim();
    if (t === "") { out.push(<div key={i} className="h-2" />); i++; continue; }
    if (t.startsWith("### ")) { out.push(<h3 key={i} className="mt-3 mb-0.5 text-sm font-bold text-primary">{inline(t.slice(4))}</h3>); i++; continue; }
    if (t.startsWith("## ")) { out.push(<h2 key={i} className="mt-4 mb-1 text-base font-bold text-primary">{inline(t.slice(3))}</h2>); i++; continue; }
    if (t.startsWith("# ")) { out.push(<h1 key={i} className="mt-4 mb-1 text-lg font-bold text-primary">{inline(t.slice(2))}</h1>); i++; continue; }
    if (/^[-*_]{3,}$/.test(t)) { out.push(<hr key={i} className="my-3 border-body/15" />); i++; continue; }
    if (t.startsWith("⚠️") || t.startsWith("🚨")) {
      out.push(<div key={i} className="my-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-sm font-semibold text-warn">{inline(t)}</div>);
      i++; continue;
    }
    if (t.startsWith("|")) {
      const rows: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|")) { rows.push(lines[i]!.trim()); i++; }
      const data = rows.filter(r => !/^\|[-| :]+\|$/.test(r));
      const parse = (r: string) => r.split("|").slice(1,-1).map(c => c.trim());
      const [hdr, ...body] = data;
      out.push(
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
      out.push(<ul key={`ul${i}`} className="my-1.5 space-y-1 pl-4">{items.map((it,ii) => <li key={ii} className="flex gap-2 text-sm leading-relaxed text-primary"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary/60" /><span>{inline(it)}</span></li>)}</ul>);
      continue;
    }
    if (/^\d+\. /.test(t)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\. /.test(lines[i]!.trim())) { items.push(lines[i]!.trim().replace(/^\d+\. /,"")); i++; }
      out.push(<ol key={`ol${i}`} className="my-1.5 space-y-1 pl-4">{items.map((it,ii) => <li key={ii} className="flex gap-2 text-sm leading-relaxed text-primary"><span className="shrink-0 font-semibold text-primary/60">{ii+1}.</span><span>{inline(it)}</span></li>)}</ol>);
      continue;
    }
    out.push(<p key={i} className="text-sm leading-relaxed text-primary">{inline(t)}</p>);
    i++;
  }
  return out;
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

type View = "form" | "history" | "detail";

function DoctorPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [pageLoading, setPageLoading] = useState(true);
  const [view, setView] = useState<View>("form");
  const [media, setMedia] = useState<MediaAttachment | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [notes, setNotes] = useState("");
  const [diagnosing, setDiagnosing] = useState(false);
  const [result, setResult] = useState("");
  const [showUpgrade, setShowUpgrade] = useState(false);

  const [history, setHistory] = useState<DiagnosisItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [selected, setSelected] = useState<DiagnosisItem | null>(null);

  const user = loadAuthUser();

  useEffect(() => {
    if (!user) void navigate({ to: "/signup", replace: true });
    setPageLoading(false);
  }, [navigate, user]);

  const fetchHistory = useCallback(async () => {
    const auth = loadAuthUser();
    if (!auth) return;
    setLoadingHistory(true);
    setHistoryError(false);
    try {
      const res = await fetch(`/api/diagnoses?userId=${encodeURIComponent(auth.id)}`);
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { diagnoses?: DiagnosisItem[] };
      setHistory(data.diagnoses ?? []);
    } catch {
      setHistory([]);
      setHistoryError(true);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (view === "history") void fetchHistory();
  }, [view, fetchHistory]);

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
    } catch { toast.error("Could not load that file."); }
    finally { setExtracting(false); }
  }

  async function runDiagnosis(e: React.FormEvent) {
    e.preventDefault();
    if ((!media && !notes.trim()) || diagnosing || extracting) return;

    // Free-plan limit check
    if (isAtLimit("diagnose")) {
      setShowUpgrade(true);
      return;
    }

    setDiagnosing(true);
    setResult("");

    const promptText = media
      ? `${media.kind === "video" ? `[Video: ${media.frames.length} frames]` : "[Photo attached]"} Diagnose my fish. Tell me clearly if there is any illness, parasite, injury, or water problem and give exact step-by-step treatment. If everything looks healthy, say so and give a quick preventive tip.${notes.trim() ? ` Notes: ${notes.trim()}` : ""}`
      : `Diagnose this fish/pond issue and give step-by-step treatment: ${notes.trim()}`;

    const content = media
      ? [{ type: "text", text: promptText }, ...media.frames.map(url => ({ type: "image_url", image_url: { url } }))]
      : promptText;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [{ role: "user", content }], farmProfile: loadFarmProfile() }),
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
            const chunk = JSON.parse(payload) as { choices?: Array<{ delta?: { content?: string } }> };
            added += chunk.choices?.[0]?.delta?.content ?? "";
          } catch {}
        }
        if (added) { accumulated += added; setResult(accumulated); }
      }

      if (accumulated && user) {
        // Save to diagnoses DB
        const auth = loadAuthUser();
        if (auth) {
          void fetch("/api/diagnoses", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              userId: auth.id,
              notes: notes.trim() || (media?.kind === "video" ? "Video health check" : media ? "Photo health check" : ""),
              hasImage: !!media,
              result: accumulated,
            }),
          }).then(r => r.json() as Promise<{ diagnosis?: DiagnosisItem }>)
            .then(data => {
              if (data.diagnosis) setHistory(prev => [data.diagnosis!, ...prev]);
            })
            .catch(() => {});
        }
        // Increment usage after successful diagnosis
        incrementFeatureUsage("diagnose");
      }
    } catch {
      toast.error("Could not complete diagnosis. Please try again.");
    } finally {
      setDiagnosing(false);
    }
  }

  async function deleteDiagnosis(id: string) {
    const auth = loadAuthUser();
    if (!auth) return;
    try {
      await fetch(`/api/diagnoses?id=${encodeURIComponent(id)}&userId=${encodeURIComponent(auth.id)}`, { method: "DELETE" });
      setHistory(prev => prev.filter(d => d.id !== id));
      if (selected?.id === id) { setSelected(null); setView("history"); }
      toast.success("Deleted.");
    } catch { toast.error("Could not delete."); }
  }

  // ── Skeleton ─────────────────────────────────────────────────────────────────
  if (pageLoading) return <PageSkeleton variant="doctor" />;

  // ── Detail view ──────────────────────────────────────────────────────────────
  if (view === "detail" && selected) {
    return (
      <div className="min-h-dvh bg-background font-sans text-foreground">
        <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
          <header className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => { setView("history"); setSelected(null); }} className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft">
                <ArrowLeft className="size-5" />
              </button>
              <div>
                <h1 className="font-display text-base font-bold text-primary">Diagnosis</h1>
                <p className="text-xs text-muted-foreground">
                  {new Date(selected.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                  {" · "}
                  {new Date(selected.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void deleteDiagnosis(selected.id)}
              className="grid size-9 place-items-center rounded-full bg-urgent/10 text-urgent"
              aria-label="Delete"
            >
              <Trash2 className="size-4" />
            </button>
          </header>

          {selected.notes && (
            <div className="mt-4 rounded-2xl border border-body/15 bg-card px-3 py-2.5">
              <p className="text-xs font-medium text-muted-foreground mb-0.5">Your notes</p>
              <p className="text-sm text-primary">{selected.notes}</p>
            </div>
          )}

          <div className="mt-4 rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-mind">
              <CheckCircle2 className="size-4" />
              Diagnosis Report
            </div>
            <div className="space-y-0.5">{renderMd(selected.result)}</div>
          </div>
        </div>
      </div>
    );
  }

  // ── History view ─────────────────────────────────────────────────────────────
  if (view === "history") {
    return (
      <div className="min-h-dvh bg-background font-sans text-foreground">
        <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
          <header className="flex items-center gap-3">
            <button type="button" onClick={() => setView("form")} className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft">
              <ArrowLeft className="size-5" />
            </button>
            <h1 className="font-display text-lg font-bold text-primary">Diagnosis History</h1>
          </header>

          <div className="mt-5">
            {loadingHistory ? (
              <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
            ) : historyError ? (
              <div className="mt-16 text-center px-4">
                <p className="text-sm font-semibold text-urgent">Could not load history</p>
                <p className="mt-1 text-xs text-muted-foreground">Check your connection and try again.</p>
                <button type="button" onClick={() => void fetchHistory()} className="mt-4 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">Retry</button>
              </div>
            ) : history.length === 0 ? (
              <div className="mt-16 text-center px-4">
                <p className="text-sm font-semibold text-primary">No diagnoses yet</p>
                <p className="mt-1 text-xs text-muted-foreground">Run a Fish Doctor check and your reports will appear here.</p>
                <button
                  type="button"
                  onClick={() => setView("form")}
                  className="mt-5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
                >
                  Start a diagnosis
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-body/10">
                {history.map(item => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => { setSelected(item); setView("detail"); }}
                      className="flex w-full items-center gap-3 py-3 text-left"
                    >
                      <div className="grid size-9 shrink-0 place-items-center rounded-full bg-mind/15 text-mind">
                        {item.hasImage ? <Camera className="size-4" /> : <Stethoscope className="size-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-primary">
                          {item.notes || (item.hasImage ? "Photo health check" : "Symptom check")}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(item.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                          {" · "}
                          {new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── Form view ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label="Back" className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft">
              <ArrowLeft className="size-5" />
            </Link>
            <div className="flex items-center gap-2">
              <Stethoscope className="size-5 text-mind" />
              <h1 className="font-display text-lg font-bold text-primary">Fish Doctor</h1>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setView("history")}
            className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-primary shadow-soft"
          >
            <Clock className="size-3.5" />
            History
          </button>
        </header>

        <form onSubmit={runDiagnosis} className="mt-5 space-y-4">
          {media ? (
            <div className="relative overflow-hidden rounded-3xl border border-body/15 bg-black shadow-soft">
              {media.kind === "video"
                ? <video src={media.previewUrl} controls playsInline className="h-52 w-full object-cover" />
                : <img src={media.previewUrl} alt="Fish upload" className="h-52 w-full object-cover" />
              }
              <button type="button" onClick={() => setMedia(null)} aria-label="Remove media"
                className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-black/65 text-white">
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => fileRef.current?.click()} disabled={extracting}
              className="flex w-full flex-col items-center justify-center gap-2.5 rounded-3xl border border-dashed border-body/25 bg-card/70 py-10 text-center hover:bg-card">
              <div className="flex items-center gap-3 text-mind">
                <Camera className="size-6" /><Video className="size-6" /><Play className="size-5" />
              </div>
              <p className="text-sm font-semibold text-primary">
                {extracting ? "Preparing…" : "Upload fish photo or video"}
              </p>
              <p className="text-xs text-muted-foreground">Fish Doctor checks for illness, spots, fin rot, or distress</p>
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={handlePick} />

          <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)}
            placeholder="Describe symptoms (e.g. white spots, gasping, not eating)…"
            className="w-full resize-none rounded-3xl border border-body/15 bg-card p-4 text-sm text-primary shadow-soft outline-none placeholder:text-muted-foreground/60 focus:border-primary" />

          <button type="submit" disabled={(!media && !notes.trim()) || diagnosing || extracting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-soft transition-opacity disabled:opacity-40">
            <Send className="size-4" />
            {diagnosing ? "Inspecting…" : "Check Fish Health"}
          </button>
        </form>

        {result && (
          <section className="mt-6 rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-mind">
              <CheckCircle2 className="size-4" />
              Diagnosis Report
            </div>
            <div className="space-y-0.5">{renderMd(result)}</div>
          </section>
        )}
      </div>
      <UpgradePrompt open={showUpgrade} onClose={() => setShowUpgrade(false)} type="diagnose" />
    </div>
  );
}
