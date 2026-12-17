import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import { PageSkeleton } from "@/components/PageSkeleton";
import {
  Send, Plus, Trash2,
  ChevronDown, X, AlertCircle, ArrowLeft,
  Copy, Check, ThumbsUp, ThumbsDown,
  SquarePen, History, Play, Pause, Volume2,
} from "lucide-react";
import { compressImage, extractVideoFrames } from "@/lib/media-utils";
import { loadFarmProfile } from "@/lib/farm-profile";
import { markChatActive } from "@/hooks/use-notifications";
import { getLang, maybeTranslate } from "@/lib/language";
import { getCachedAudio, setCachedAudio } from "@/lib/tts-cache";
import { isAtLimit, incrementFeatureUsage } from "@/lib/usage-limits";
import { UpgradePrompt } from "@/components/UpgradePrompt";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "Fish Doctor — AI Chat" },
      { name: "description", content: "Fish Doctor AI — instant fish disease detection, water quality, and pond care." },
    ],
  }),
  component: ChatPage,
});

// ── types ──────────────────────────────────────────────────────────────────────
type Role = "user" | "ai";

interface PendingMedia {
  kind: "image" | "video";
  previewUrl: string;
  frames: string[];
}

interface ChatMessage {
  id: number;
  role: Role;
  text: string;
  image?: string;
  video?: string;
  frames?: string[];
  ts: Date;
}

interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
}

// ── TTS audio cache — keyed by `messageId::lang`, backed by IndexedDB via tts-cache.ts ──

// ── storage helpers ────────────────────────────────────────────────────────────
function getStorageKey(): string {
  try {
    const raw = localStorage.getItem("fish-doctor-user");
    if (raw) {
      const parsed = JSON.parse(raw) as { id?: string };
      if (parsed.id) return `limehealth-chat-history:${parsed.id}`;
    }
  } catch {}
  return "limehealth-chat-history:guest";
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(getStorageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<{
      id: string; title: string; createdAt: string;
      messages: Array<{ id: number; role: Role; text: string; image?: string; ts: string }>;
    }>;
    return parsed.map(c => ({
      ...c,
      createdAt: new Date(c.createdAt),
      messages: c.messages.map(m => ({ ...m, ts: new Date(m.ts) })),
    }));
  } catch { return []; }
}

function saveConversations(convos: Conversation[]) {
  try {
    const stripped = convos.map(c => ({
      ...c,
      messages: c.messages.map(({ image: _image, video: _video, frames: _frames, ...m }) => m),
    }));
    localStorage.setItem(getStorageKey(), JSON.stringify(stripped));
  } catch {}
}

function getClientUserId(): string {
  try {
    const rawUser = localStorage.getItem("fish-doctor-user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser) as { id?: string };
      if (parsed.id) return parsed.id;
    }
    let clientId = localStorage.getItem("fish-doctor-client-id");
    if (!clientId) {
      clientId = crypto.randomUUID();
      localStorage.setItem("fish-doctor-client-id", clientId);
    }
    return clientId;
  } catch {
    return "guest";
  }
}

async function syncConversationToDb(convo: Conversation) {
  try {
    await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: convo.id,
        userId: getClientUserId(),
        title: convo.title,
        createdAt: convo.createdAt.toISOString(),
        messages: convo.messages.map(m => ({
          role: m.role,
          text: m.text,
          mediaKind: m.video ? "video" : m.image ? "image" : undefined,
          ts: m.ts.toISOString(),
        })),
      }),
    });
  } catch { /* non-blocking background sync */ }
}

function newConvo(): Conversation {
  return { id: crypto.randomUUID(), title: "New conversation", messages: [], createdAt: new Date() };
}

function titleFromMessages(msgs: ChatMessage[]): string {
  const first = msgs.find(m => m.role === "user");
  if (!first) return "New conversation";
  const text = first.text === "(image)"
    ? "Photo check"
    : first.text === "(video)"
      ? "Video check"
      : first.text;
  return text.slice(0, 36) + (text.length > 36 ? "…" : "");
}

// ── build Together-compatible message history ──────────────────────────────────
function buildApiMessages(messages: ChatMessage[]) {
  return messages
    .filter(m => (m.text !== "(image)" && m.text !== "(video)") || m.image || m.frames?.length)
    .filter(m => m.text.trim() || m.image || m.frames?.length)
    .map(m => {
      const role = m.role === "ai" ? "assistant" as const : "user" as const;
      const mediaFrames = m.frames?.length ? m.frames : m.image ? [m.image] : [];
      if (mediaFrames.length > 0) {
        const hasUserText = m.text && m.text !== "(image)" && m.text !== "(video)";
        const textPrompt = m.video
          ? `[Video attached: ${mediaFrames.length} sequential frames from the user's fish/pond video. Inspect behavior, swimming, surface gasping, and any visible signs of illness.]${hasUserText ? ` ${m.text}` : ""}`
          : hasUserText
            ? m.text
            : "Please inspect this photo of my fish/pond and warn me immediately if you see any illness or distress.";
        return {
          role,
          content: [
            { type: "text" as const, text: textPrompt },
            ...mediaFrames.map(url => ({ type: "image_url" as const, image_url: { url } })),
          ],
        };
      }
      return { role, content: m.text };
    });
}

// ── component ──────────────────────────────────────────────────────────────────
function ChatPage() {
  const [pageLoading, setPageLoading] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const loaded = loadConversations();
    return loaded.length > 0 ? loaded : [newConvo()];
  });
  const [activeId, setActiveId] = useState<string>(() => {
    const loaded = loadConversations();
    return loaded.length > 0 ? loaded[0]!.id : conversations[0]!.id;
  });
  const [input, setInput]           = useState("");
  const [streaming, setStreaming]   = useState(false);
  const [showScroll, setShowScroll] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<PendingMedia | null>(null);
  const [extractingMedia, setExtractingMedia] = useState(false);
  const [apiError, setApiError]     = useState<string | null>(null);
  const [showUpgrade, setShowUpgrade] = useState(false);

  const bottomRef  = useRef<HTMLDivElement>(null);
  const listRef    = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLTextAreaElement>(null);
  const fileRef    = useRef<HTMLInputElement>(null);
  const nextId     = useRef(1000);

  const active = conversations.find(c => c.id === activeId) ?? conversations[0]!;

  useEffect(() => { setPageLoading(false); }, []);
  useEffect(() => { saveConversations(conversations); }, [conversations]);

  // Hydrate saved conversations from Render Postgres on mount
  useEffect(() => {
    let cancelled = false;
    const userId = getClientUserId();
    fetch(`/api/conversations?userId=${encodeURIComponent(userId)}`)
      .then(r => r.json() as Promise<{
        persisted?: boolean;
        conversations?: Array<{
          id: string;
          title: string;
          createdAt: string;
          messages: Array<{ id: number; role: Role; text: string; ts: string }>;
        }>;
      }>)
      .then(data => {
        if (cancelled || !data.persisted || !data.conversations?.length) return;
        const remote: Conversation[] = data.conversations.map(c => ({
          id: c.id,
          title: c.title,
          createdAt: new Date(c.createdAt),
          messages: c.messages.map(m => ({ ...m, ts: new Date(m.ts) })),
        }));
        setConversations(remote);
        setActiveId(prev => (remote.some(c => c.id === prev) ? prev : remote[0]!.id));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active.messages, streaming]);

  function handleScroll() {
    const el = listRef.current;
    if (!el) return;
    setShowScroll(el.scrollHeight - el.scrollTop - el.clientHeight > 80);
  }

  function updateActive(updater: (c: Conversation) => Conversation) {
    setConversations(prev => prev.map(c => c.id === activeId ? updater(c) : c));
  }

  const startNew = useCallback(() => {
    const c = newConvo();
    setConversations(prev => [c, ...prev]);
    setActiveId(c.id);
    setRecentOpen(false);
    setInput("");
    setPendingMedia(null);
    setApiError(null);
    setStreaming(false);
  }, []);

  function deleteConvo(id: string) {
    void fetch(`/api/conversations?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    setConversations(prev => {
      const next = prev.filter(c => c.id !== id);
      if (next.length === 0) {
        const fresh = newConvo();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (id === activeId) setActiveId(next[0]!.id);
      return next;
    });
  }

  function switchTo(id: string) {
    setActiveId(id);
    setRecentOpen(false);
    setApiError(null);
    setStreaming(false);
  }

  // ── send ─────────────────────────────────────────────────────────────────────
  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if ((!trimmed && !pendingMedia) || streaming || extractingMedia) return;

    // Free-plan limit check
    if (isAtLimit("chat")) {
      setShowUpgrade(true);
      return;
    }

    setApiError(null);
    markChatActive();
    const media = pendingMedia;
    const userMsg: ChatMessage = {
      id: nextId.current++,
      role: "user",
      text: trimmed || (media?.kind === "video" ? "(video)" : "(image)"),
      image: media?.kind === "image" ? media.previewUrl : undefined,
      video: media?.kind === "video" ? media.previewUrl : undefined,
      frames: media?.frames,
      ts: new Date(),
    };

    // Snapshot current messages + add user message synchronously
    const currentMessages = [...active.messages, userMsg];
    setConversations(prev => prev.map(c => {
      if (c.id !== activeId) return c;
      return { ...c, messages: currentMessages, title: titleFromMessages(currentMessages) };
    }));

    setInput("");
    setPendingMedia(null);
    if (inputRef.current) inputRef.current.style.height = "auto";

    // Placeholder AI message for streaming into
    const aiId = nextId.current++;
    const aiMsg: ChatMessage = { id: aiId, role: "ai", text: "", ts: new Date() };
    setConversations(prev => prev.map(c =>
      c.id === activeId ? { ...c, messages: [...c.messages, aiMsg] } : c
    ));
    setStreaming(true);

    try {
      const apiMessages = buildApiMessages(currentMessages);
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiMessages, farmProfile: loadFarmProfile() }),
        signal: AbortSignal.timeout(120000),
      });

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: res.statusText })) as { error?: string };
        throw new Error(err.error ?? `Server error ${res.status}`);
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
          } catch { /* skip malformed */ }
        }
        if (added) {
          accumulated += added;
          const snapshot = accumulated;
          setConversations(prev => prev.map(c => {
            if (c.id !== activeId) return c;
            return {
              ...c,
              messages: c.messages.map(m =>
                m.id === aiId ? { ...m, text: snapshot } : m
              ),
            };
          }));
        }
      }

      const finalReply = accumulated || "Sorry, I didn't get a response. Please try again.";
      if (!accumulated) {
        setConversations(prev => prev.map(c => {
          if (c.id !== activeId) return c;
          return {
            ...c,
            messages: c.messages.map(m =>
              m.id === aiId ? { ...m, text: finalReply } : m
            ),
          };
        }));
      }
      void syncConversationToDb({
        ...active,
        title: titleFromMessages(currentMessages),
        messages: [...currentMessages, { ...aiMsg, text: finalReply }],
      });
      // Increment usage after successful send
      incrementFeatureUsage("chat");
    } catch (err) {
      console.error("Chat error:", err);
      const msg = err instanceof Error ? err.message : "Could not reach Fish Doctor. Please try again.";
      setApiError(msg);
      // Remove the empty AI placeholder
      setConversations(prev => prev.map(c => {
        if (c.id !== activeId) return c;
        return { ...c, messages: c.messages.filter(m => m.id !== aiId) };
      }));
    } finally {
      setStreaming(false);
    }
  }

  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(input); }
  }

  function autoResize(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
  }

  async function handleMediaPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setApiError(null);
    setExtractingMedia(true);
    try {
      if (file.type.startsWith("video/")) {
        const { previewUrl, frames } = await extractVideoFrames(file, 4);
        setPendingMedia({ kind: "video", previewUrl, frames });
      } else {
        const compressed = await compressImage(file);
        setPendingMedia({ kind: "image", previewUrl: compressed, frames: [compressed] });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not load file";
      setApiError(msg);
    } finally {
      setExtractingMedia(false);
    }
  }

  // ── render ───────────────────────────────────────────────────────────────────
  if (pageLoading) return <PageSkeleton variant="chat" />;
  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="relative mx-auto flex min-h-dvh max-w-[420px] flex-col bg-linear-to-b from-surface to-background">

        {/* full-screen recent chats takeover */}
        {recentOpen && (
          <div className="fixed inset-0 z-50 flex flex-col bg-background">
            <div className="mx-auto flex h-full w-full max-w-[420px] flex-col">
              <div className="flex items-center justify-between border-b border-body/10 px-4 pt-5 pb-3">
                <span className="font-display text-[17px] font-bold text-primary">Recent Chats</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={startNew}
                    aria-label="New chat"
                    className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft transition-colors hover:bg-muted/60"
                  >
                    <SquarePen className="size-4" />
                  </button>
                  <button
                    onClick={() => setRecentOpen(false)}
                    aria-label="Close recent chats"
                    className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft transition-colors hover:bg-muted/60"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-3" style={{ scrollbarWidth: "none" }}>
                {conversations.map(c => (
                  <div key={c.id} className="group relative mb-1.5">
                    <button
                      onClick={() => switchTo(c.id)}
                      className={`w-full rounded-2xl px-3.5 py-3 pr-11 text-left transition-colors ${c.id === activeId ? "bg-primary/10 text-primary" : "bg-card/60 text-foreground hover:bg-card"}`}
                    >
                      <p className="truncate text-[14px] font-medium leading-snug">{c.title}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {c.messages.length} message{c.messages.length !== 1 ? "s" : ""} · {c.createdAt.toLocaleDateString([], { month: "short", day: "numeric" })}
                      </p>
                    </button>
                    <button
                      onClick={() => deleteConvo(c.id)}
                      aria-label="Delete conversation"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-urgent/10 hover:text-urgent"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="border-t border-body/10 px-4 py-3">
                <Link
                  to="/signup"
                  onClick={() => setRecentOpen(false)}
                  className="flex w-full items-center justify-center rounded-2xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Sign up / Account
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* header */}
        <header className="sticky top-0 z-30 flex items-center gap-3 bg-surface/90 px-4 pt-5 pb-3 backdrop-blur-sm">
          <Link to="/" aria-label="Go back" className="grid size-9 shrink-0 place-items-center rounded-full bg-card/70 text-primary">
            <ArrowLeft className="size-5" />
          </Link>
          <div className="flex-1 min-w-0">
            <p className="truncate text-[15px] font-bold text-primary">Fish Doctor</p>
            {active.title !== "New conversation" && (
              <p className="truncate text-[11px] text-muted-foreground leading-none mt-0.5">{active.title}</p>
            )}
          </div>
          <button
            onClick={startNew}
            aria-label="New chat"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-card/80 text-primary transition-colors hover:bg-card"
          >
            <SquarePen className="size-[18px]" />
          </button>
          <button
            onClick={() => setRecentOpen(true)}
            aria-label="Recent chats"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-card/80 text-primary transition-colors hover:bg-card"
          >
            <History className="size-[18px]" />
          </button>
        </header>

        {/* message list */}
        <div ref={listRef} onScroll={handleScroll} className="flex-1 overflow-y-auto px-4 py-3 pb-4" style={{ scrollbarWidth: "none" }}>

          {/* empty state */}
          {active.messages.length === 0 && !streaming && (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div>
                <p className="text-sm font-semibold text-primary">Ask me anything</p>
                <p className="mt-1 max-w-[220px] text-[12px] leading-relaxed text-muted-foreground">
                  Feeding schedules, water quality, disease diagnosis — your pond AI is ready.
                </p>
              </div>
              <div className="mt-2 grid w-full grid-cols-2 gap-2">
                {["My fish won't eat", "Water is cloudy", "Best feeding times", "Fin rot treatment"].map(prompt => (
                  <button key={prompt} onClick={() => void sendMessage(prompt)}
                    className="rounded-2xl border border-body/15 bg-card px-3 py-2.5 text-left text-[12px] font-medium text-primary shadow-soft transition-transform active:scale-95">
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* error banner */}
          {apiError && (
            <div className="mb-3 flex items-start gap-2 rounded-2xl border border-urgent/20 bg-urgent/8 px-3 py-2.5">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-urgent" />
              <p className="text-[12px] leading-relaxed text-urgent">
                {apiError.includes("OPENROUTER_API_KEY") || apiError.includes("not configured")
                  ? "AI key not set on the server. Add OPENROUTER_API_KEY in Render → Environment and redeploy."
                  : apiError.includes("unavailable") || apiError.includes("502")
                    ? "AI is busy right now. Wait a moment and try again."
                    : apiError}
              </p>
            </div>
          )}

          {/* messages */}
          <div className="flex flex-col gap-5">
            {active.messages.map(msg => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            {streaming && active.messages[active.messages.length - 1]?.role !== "ai" && (
              <div className="py-1">
                <TypingDots />
              </div>
            )}
          </div>
          <div ref={bottomRef} />
        </div>

        {/* scroll to bottom */}
        {showScroll && (
          <button onClick={() => bottomRef.current?.scrollIntoView({ behavior: "smooth" })}
            className="absolute bottom-[100px] right-5 z-20 grid size-9 place-items-center rounded-full bg-primary text-primary-foreground shadow-soft transition-transform hover:scale-105 active:scale-95">
            <ChevronDown className="size-4" />
          </button>
        )}

        {/* input bar */}
        <div className="sticky bottom-0 z-30 bg-background/80 px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-2 backdrop-blur-sm">
          {(pendingMedia || extractingMedia) && (
            <div className="mb-2 flex items-center justify-start">
              {extractingMedia ? (
                <div className="grid h-14 w-14 place-items-center rounded-xl border border-body/15 bg-card shadow-soft">
                  <TypingDots />
                </div>
              ) : pendingMedia && (
                <div className="relative inline-block">
                  {pendingMedia.kind === "video" ? (
                    <div className="relative h-14 w-14 overflow-hidden rounded-xl bg-black shadow-soft">
                      <video
                        src={pendingMedia.previewUrl}
                        muted
                        playsInline
                        className="h-full w-full object-cover"
                      />
                      <span className="pointer-events-none absolute inset-0 grid place-items-center bg-black/25 text-white">
                        <Play className="size-4 fill-white" />
                      </span>
                    </div>
                  ) : (
                    <img
                      src={pendingMedia.previewUrl}
                      alt=""
                      className="h-14 w-14 rounded-xl object-cover shadow-soft"
                    />
                  )}
                  <button
                    onClick={() => setPendingMedia(null)}
                    aria-label="Remove media"
                    className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-urgent text-white shadow"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 rounded-3xl border border-body/15 bg-card px-3 py-2.5 shadow-soft">
            <button onClick={() => fileRef.current?.click()} aria-label="Add photo or video"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-muted/60 text-muted-foreground transition-colors hover:bg-mind/15 hover:text-mind">
              <Plus className="size-4" />
            </button>
            <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={handleMediaPick} />

            <textarea
              ref={inputRef} rows={1} value={input} onChange={autoResize} onKeyDown={handleKey}
              placeholder="Ask Fish Doctor…" disabled={streaming}
              className="flex-1 resize-none bg-transparent text-sm leading-relaxed text-primary outline-none placeholder:text-muted-foreground disabled:opacity-50"
              style={{ maxHeight: 120, minHeight: "24px" }}
            />

            <button onClick={() => void sendMessage(input)}
              disabled={(!input.trim() && !pendingMedia) || streaming || extractingMedia} aria-label="Send"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 active:scale-95 disabled:opacity-40">
              <Send className="size-3.5" />
            </button>
          </div>
        </div>

      </div>
      <UpgradePrompt open={showUpgrade} onClose={() => setShowUpgrade(false)} type="chat" />
    </div>
  );
}

// ── Markdown renderer ──────────────────────────────────────────────────────────
function renderMarkdown(text: string) {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;

  function inlineFormat(str: string): React.ReactNode {
    // bold+italic ***text***, bold **text**, italic *text*, inline code `text`
    const parts = str.split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
    return parts.map((p, idx) => {
      if (p.startsWith("***") && p.endsWith("***")) return <strong key={idx}><em>{p.slice(3, -3)}</em></strong>;
      if (p.startsWith("**") && p.endsWith("**")) return <strong key={idx} className="font-semibold">{p.slice(2, -2)}</strong>;
      if (p.startsWith("*") && p.endsWith("*") && p.length > 2) return <em key={idx}>{p.slice(1, -1)}</em>;
      if (p.startsWith("`") && p.endsWith("`")) return <code key={idx} className="rounded bg-muted/50 px-1 py-0.5 font-mono text-[13px] text-primary">{p.slice(1, -1)}</code>;
      return p;
    });
  }

  while (i < lines.length) {
    const line = lines[i]!;
    const trimmed = line.trim();

    // blank line
    if (trimmed === "") { elements.push(<div key={i} className="h-2" />); i++; continue; }

    // ### heading
    if (trimmed.startsWith("### ")) {
      elements.push(<h3 key={i} className="mt-3 mb-1 text-sm font-bold text-primary">{inlineFormat(trimmed.slice(4))}</h3>);
      i++; continue;
    }
    if (trimmed.startsWith("## ")) {
      elements.push(<h2 key={i} className="mt-4 mb-1 text-base font-bold text-primary">{inlineFormat(trimmed.slice(3))}</h2>);
      i++; continue;
    }
    if (trimmed.startsWith("# ")) {
      elements.push(<h1 key={i} className="mt-4 mb-1 text-lg font-bold text-primary">{inlineFormat(trimmed.slice(2))}</h1>);
      i++; continue;
    }

    // horizontal rule
    if (/^[-*_]{3,}$/.test(trimmed)) {
      elements.push(<hr key={i} className="my-3 border-body/15" />);
      i++; continue;
    }

    // table — collect all consecutive table lines
    if (trimmed.startsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|")) {
        tableLines.push(lines[i]!.trim());
        i++;
      }
      const rows = tableLines.filter(l => !/^\|[-| :]+\|$/.test(l));
      if (rows.length > 0) {
        const parseRow = (r: string) => r.split("|").slice(1, -1).map(c => c.trim());
        const [header, ...body] = rows;
        elements.push(
          <div key={`table-${i}`} className="my-2 overflow-x-auto rounded-xl border border-body/15">
            <table className="w-full text-[13px]">
              {header && <thead className="bg-muted/40"><tr>{parseRow(header).map((c, ci) => <th key={ci} className="px-3 py-1.5 text-left font-semibold text-primary">{inlineFormat(c)}</th>)}</tr></thead>}
              <tbody>{body.map((row, ri) => <tr key={ri} className="border-t border-body/10">{parseRow(row).map((c, ci) => <td key={ci} className="px-3 py-1.5 text-muted-foreground">{inlineFormat(c)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    // unordered list — collect consecutive items
    if (/^[-*+] /.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+] /.test(lines[i]!.trim())) {
        items.push(lines[i]!.trim().slice(2));
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} className="my-1.5 space-y-0.5 pl-4">
          {items.map((item, ii) => (
            <li key={ii} className="flex gap-2 text-[15px] leading-relaxed text-primary">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary/60" />
              <span>{inlineFormat(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // numbered list
    if (/^\d+\. /.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\. /.test(lines[i]!.trim())) {
        items.push(lines[i]!.trim().replace(/^\d+\. /, ""));
        i++;
      }
      elements.push(
        <ol key={`ol-${i}`} className="my-1.5 space-y-0.5 pl-4">
          {items.map((item, ii) => (
            <li key={ii} className="flex gap-2 text-[15px] leading-relaxed text-primary">
              <span className="shrink-0 font-semibold text-primary/60">{ii + 1}.</span>
              <span>{inlineFormat(item)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // ⚠️ warning line — highlight it
    if (trimmed.startsWith("⚠️")) {
      elements.push(
        <div key={i} className="my-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-[14px] font-semibold text-warn">
          {inlineFormat(trimmed)}
        </div>
      );
      i++; continue;
    }

    // plain paragraph
    elements.push(<p key={i} className="text-[15px] leading-relaxed text-primary">{inlineFormat(trimmed)}</p>);
    i++;
  }

  return elements;
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isAi = message.role === "ai";
  const isEmpty = isAi && !message.text;
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  function handleCopy() {
    void navigator.clipboard?.writeText(message.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleShare() {
    if (navigator.share) {
      void navigator.share({ text: message.text }).catch(() => {});
    } else {
      handleCopy();
    }
  }

  function handleTts() {
    if (ttsPlaying) {
      audioRef.current?.pause();
      if (audioRef.current) { audioRef.current.src = ""; audioRef.current = null; }
      setTtsPlaying(false);
      return;
    }

    const lang = getLang();
    const cacheKey = `${message.id}::${lang}`;
    setTtsPlaying(true);

    const playBlob = (blob: Blob) => {
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => { URL.revokeObjectURL(url); setTtsPlaying(false); audioRef.current = null; };
      audio.onerror = () => { URL.revokeObjectURL(url); setTtsPlaying(false); audioRef.current = null; };
      audio.play().catch(() => setTtsPlaying(false));
    };

    // Check persistent IndexedDB cache — free replay even after app restart
    getCachedAudio(cacheKey).then(cached => {
      if (cached) { playBlob(cached); return; }

      // Translate first if TWI, then TTS
      maybeTranslate(message.text.slice(0, 500), lang)
        .then(translated =>
          fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: translated, lang }),
          })
        )
        .then(res => res.ok ? res.blob() : Promise.reject())
        .then(async blob => {
          await setCachedAudio(cacheKey, blob); // persist to IndexedDB
          playBlob(blob);
        })
        .catch(() => setTtsPlaying(false));
    }).catch(() => setTtsPlaying(false));
  }

  if (!isAi) {
    const showText = message.text && message.text !== "(image)" && message.text !== "(video)";
    return (
      <div className="flex justify-end">
        <div className="max-w-[78%] rounded-[22px] bg-primary px-4 py-2.5 text-primary-foreground shadow-soft">
          {message.image && (
            <img src={message.image} alt="" className={`${showText ? "mb-2 " : ""}max-h-48 w-full rounded-2xl object-cover`} />
          )}
          {message.video && (
            <video src={message.video} controls playsInline className={`${showText ? "mb-2 " : ""}max-h-48 w-full rounded-2xl bg-black object-cover`} />
          )}
          {showText && message.text.split("\n").map((line, i) => (
            <p key={i} className={`text-[15px] leading-relaxed${i > 0 ? " mt-1" : ""}`}>{line}</p>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      {isEmpty ? (
        <div className="py-1">
          <TypingDots />
        </div>
      ) : (
        <>
          <div className="space-y-0.5">
            {renderMarkdown(message.text)}
          </div>
          <div className="mt-2.5 flex items-center gap-3.5 text-muted-foreground">
            <button onClick={handleCopy} aria-label="Copy response" className="transition-colors hover:text-primary">
              {copied ? <Check className="size-4 text-mind" /> : <Copy className="size-4" />}
            </button>
            <button
              onClick={() => setFeedback(f => f === "up" ? null : "up")}
              aria-label="Good response"
              className={`transition-colors hover:text-primary ${feedback === "up" ? "text-primary" : ""}`}
            >
              <ThumbsUp className="size-4" />
            </button>
            <button
              onClick={() => setFeedback(f => f === "down" ? null : "down")}
              aria-label="Bad response"
              className={`transition-colors hover:text-primary ${feedback === "down" ? "text-primary" : ""}`}
            >
              <ThumbsDown className="size-4" />
            </button>
            <button onClick={handleShare} aria-label="Share response" className="transition-colors hover:text-primary">
              <Send className="size-4" />
            </button>
            <button onClick={handleTts} aria-label={ttsPlaying ? "Pause" : "Read aloud"} className={`transition-colors hover:text-primary ${ttsPlaying ? "text-primary" : ""}`}>
              {ttsPlaying ? <Pause className="size-4" /> : <Volume2 className="size-4" />}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1 px-1 py-0.5">
      {[0, 1, 2].map(i => (
        <span key={i} className="size-1.5 rounded-full bg-muted-foreground/50"
          style={{ animation: `typing-dot 1.2s ease-in-out ${i * 0.2}s infinite` }} />
      ))}
    </div>
  );
}
