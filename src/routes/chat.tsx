import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import {
  Send, Fish, Plus, Trash2,
  ChevronDown, Image as ImageIcon, X,
  PanelLeftOpen, PanelLeftClose, AlertCircle, ArrowLeft,
  Copy, Check, ThumbsUp, ThumbsDown, Share,
} from "lucide-react";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "limehealth — AI Chat" },
      { name: "description", content: "Ask your fish-care AI anything about your pond." },
    ],
  }),
  component: ChatPage,
});

// ── types ──────────────────────────────────────────────────────────────────────
type Role = "user" | "ai";

interface ChatMessage {
  id: number;
  role: Role;
  text: string;
  image?: string; // data-url
  ts: Date;
}

interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
}

// ── storage helpers ────────────────────────────────────────────────────────────
const STORAGE_KEY = "limehealth-chat-history";

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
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
    // Don't persist image data-URLs — they bloat storage. Strip before saving.
    const stripped = convos.map(c => ({
      ...c,
      messages: c.messages.map(({ image: _image, ...m }) => m),
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stripped));
  } catch {}
}

function newConvo(): Conversation {
  return { id: crypto.randomUUID(), title: "New conversation", messages: [], createdAt: new Date() };
}

function titleFromMessages(msgs: ChatMessage[]): string {
  const first = msgs.find(m => m.role === "user");
  if (!first) return "New conversation";
  const text = first.text === "(image)" ? "Image question" : first.text;
  return text.slice(0, 36) + (text.length > 36 ? "…" : "");
}

// ── build Together-compatible message history ──────────────────────────────────
function buildApiMessages(messages: ChatMessage[]) {
  return messages
    .filter(m => m.text !== "(image)" || m.image) // skip bare "(image)" with no image
    .filter(m => m.text.trim() || m.image)         // skip empty messages
    .map(m => {
      const role = m.role === "ai" ? "assistant" as const : "user" as const;
      if (m.image) {
        return {
          role,
          content: [
            ...(m.text && m.text !== "(image)" ? [{ type: "text" as const, text: m.text }] : []),
            { type: "image_url" as const, image_url: { url: m.image } },
          ],
        };
      }
      return { role, content: m.text };
    });
}

// ── component ──────────────────────────────────────────────────────────────────
function ChatPage() {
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [apiError, setApiError]     = useState<string | null>(null);

  const bottomRef  = useRef<HTMLDivElement>(null);
  const listRef    = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLTextAreaElement>(null);
  const fileRef    = useRef<HTMLInputElement>(null);
  const nextId     = useRef(1000);

  const active = conversations.find(c => c.id === activeId) ?? conversations[0]!;

  useEffect(() => { saveConversations(conversations); }, [conversations]);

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
    setSidebarOpen(false);
    setInput("");
    setPendingImage(null);
    setApiError(null);
    setStreaming(false);
  }, []);

  function deleteConvo(id: string) {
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
    setSidebarOpen(false);
    setApiError(null);
    setStreaming(false);
  }

  // ── send ─────────────────────────────────────────────────────────────────────
  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if ((!trimmed && !pendingImage) || streaming) return;

    setApiError(null);

    const userMsg: ChatMessage = {
      id: nextId.current++,
      role: "user",
      text: trimmed || "(image)",
      image: pendingImage ?? undefined,
      ts: new Date(),
    };

    // Snapshot current messages + add user message synchronously
    const currentMessages = [...active.messages, userMsg];
    setConversations(prev => prev.map(c => {
      if (c.id !== activeId) return c;
      return { ...c, messages: currentMessages, title: titleFromMessages(currentMessages) };
    }));

    setInput("");
    setPendingImage(null);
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
        body: JSON.stringify({ messages: apiMessages }),
        signal: AbortSignal.timeout(60000),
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

      if (!accumulated) {
        setConversations(prev => prev.map(c => {
          if (c.id !== activeId) return c;
          return {
            ...c,
            messages: c.messages.map(m =>
              m.id === aiId ? { ...m, text: "Sorry, I didn't get a response. Please try again." } : m
            ),
          };
        }));
      }
    } catch (err) {
      console.error("Chat error:", err);
      const msg = err instanceof Error ? err.message : "Unknown error";
      setApiError(`Couldn't reach the AI: ${msg}. Check your connection and try again.`);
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

  function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setPendingImage(ev.target?.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  // ── render ───────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="relative mx-auto flex min-h-dvh max-w-[420px] flex-col bg-linear-to-b from-surface to-background">

        {/* sidebar overlay */}
        {sidebarOpen && (
          <div className="absolute inset-0 z-40 bg-primary/20 backdrop-blur-[2px]" onClick={() => setSidebarOpen(false)} />
        )}

        {/* sidebar */}
        <aside className={`absolute top-0 left-0 z-50 flex h-full w-[280px] flex-col bg-card shadow-[4px_0_24px_-4px_oklch(0.3_0.06_160/0.18)] transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex items-center justify-between px-4 pt-5 pb-3">
            <span className="font-display text-[16px] font-bold text-primary">Conversations</span>
            <button onClick={() => setSidebarOpen(false)} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted/50">
              <X className="size-4" />
            </button>
          </div>

          <div className="px-3 pb-2">
            <button
              onClick={startNew}
              className="flex w-full items-center gap-2 rounded-2xl border border-body/20 bg-background px-3 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-body/5 active:scale-[0.98]"
            >
              <Plus className="size-4 text-body" />
              New conversation
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-4" style={{ scrollbarWidth: "none" }}>
            {conversations.map(c => (
              <div key={c.id} className="group relative mb-1">
                <button
                  onClick={() => switchTo(c.id)}
                  className={`w-full rounded-2xl px-3 py-2.5 text-left transition-colors ${c.id === activeId ? "bg-primary/8 text-primary" : "text-foreground hover:bg-muted/50"}`}
                >
                  <p className="truncate text-[13px] font-medium leading-snug">{c.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {c.messages.length} message{c.messages.length !== 1 ? "s" : ""} · {c.createdAt.toLocaleDateString([], { month: "short", day: "numeric" })}
                  </p>
                </button>
                <button
                  onClick={() => deleteConvo(c.id)}
                  aria-label="Delete conversation"
                  className="absolute right-2 top-1/2 -translate-y-1/2 grid size-7 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-urgent/10 hover:text-urgent group-hover:opacity-100"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        </aside>

        {/* header */}
        <header className="sticky top-0 z-30 flex items-center gap-3 bg-surface/90 px-4 pt-5 pb-3 backdrop-blur-sm">
          <Link to="/" aria-label="Go back" className="grid size-9 shrink-0 place-items-center rounded-full bg-card/70 text-primary">
            <ArrowLeft className="size-5" />
          </Link>
          <button onClick={() => setSidebarOpen(o => !o)} aria-label="Toggle history" className="grid size-9 shrink-0 place-items-center rounded-full bg-card/70 text-primary">
            {sidebarOpen ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
          </button>
          <div className="flex-1 min-w-0">
            <p className="truncate text-[13px] font-semibold text-primary">{active.title}</p>
            <p className="text-[10px] text-muted-foreground leading-none mt-0.5">Fish-care AI</p>
          </div>
          <button onClick={startNew} aria-label="New chat" className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground">
            <Plus className="size-3.5" />New chat
          </button>
        </header>

        {/* message list */}
        <div ref={listRef} onScroll={handleScroll} className="flex-1 overflow-y-auto px-4 py-3 pb-4" style={{ scrollbarWidth: "none" }}>

          {/* empty state */}
          {active.messages.length === 0 && !streaming && (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-mind/15 text-mind">
                <Fish className="size-7" />
              </span>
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
              <p className="text-[12px] leading-relaxed text-urgent">{apiError}</p>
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
          {pendingImage && (
            <div className="relative mb-2 inline-block">
              <img src={pendingImage} alt="Upload preview" className="h-20 w-20 rounded-2xl object-cover shadow-soft" />
              <button onClick={() => setPendingImage(null)} aria-label="Remove image"
                className="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full bg-urgent text-white shadow">
                <X className="size-3" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2 rounded-3xl border border-body/15 bg-card px-3 py-2.5 shadow-soft">
            <button onClick={() => fileRef.current?.click()} aria-label="Upload image"
              className="mb-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-muted/60 text-muted-foreground transition-colors hover:bg-mind/15 hover:text-mind">
              <ImageIcon className="size-4" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImagePick} />

            <textarea
              ref={inputRef} rows={1} value={input} onChange={autoResize} onKeyDown={handleKey}
              placeholder="Ask about your pond…" disabled={streaming}
              className="flex-1 resize-none bg-transparent text-sm leading-relaxed text-primary outline-none placeholder:text-muted-foreground disabled:opacity-50"
              style={{ maxHeight: 120 }}
            />

            <button onClick={() => void sendMessage(input)}
              disabled={(!input.trim() && !pendingImage) || streaming} aria-label="Send"
              className="mb-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 active:scale-95 disabled:opacity-40">
              <Send className="size-3.5" />
            </button>
          </div>
          <p className="mt-1 text-center text-[10px] text-muted-foreground">
            AI responses are for guidance only — not veterinary advice.
          </p>
        </div>

      </div>
    </div>
  );
}

// ── sub-components ─────────────────────────────────────────────────────────────
function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={idx} className="font-semibold">{part.slice(2, -2)}</strong>
      : part
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isAi = message.role === "ai";
  const isEmpty = isAi && !message.text;
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);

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

  if (!isAi) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[78%] rounded-[22px] bg-primary px-4 py-2.5 text-primary-foreground shadow-soft">
          {message.image && (
            <img src={message.image} alt="Uploaded" className="mb-2 max-h-48 w-full rounded-2xl object-cover" />
          )}
          {message.text !== "(image)" && message.text.split("\n").map((line, i) => (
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
          <div className="text-[15px] leading-relaxed text-primary">
            {message.text.split("\n").map((line, i) => (
              line.trim() === ""
                ? <div key={i} className="h-2.5" />
                : <p key={i} className={i > 0 ? "mt-1" : ""}>{renderInlineBold(line)}</p>
            ))}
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
              <Share className="size-4" />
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
