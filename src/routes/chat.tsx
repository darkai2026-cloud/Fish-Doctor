import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import {
  Headset, MessageCircle, ShoppingBag, Store, Bell,
  Home, Settings, Send, Fish, Plus, Trash2,
  ChevronDown, Image as ImageIcon, X, PanelLeftOpen, PanelLeftClose,
} from "lucide-react";
import avatar from "@/assets/avatar.jpg";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "limehealth — AI Chat" },
      { name: "description", content: "Ask your fish-care AI anything about your pond." },
    ],
  }),
  component: ChatPage,
});

// ── nav ────────────────────────────────────────────────────────────────────────
const nav = [
  { label: "Summary",  Icon: Home,          to: "/" },
  { label: "AI Chat",  Icon: MessageCircle, to: "/chat" },
  { label: "Shop",     Icon: ShoppingBag,   to: "/" },
  { label: "Sell",     Icon: Store,         to: "/" },
  { label: "Settings", Icon: Settings,      to: "/" },
];

// ── types ──────────────────────────────────────────────────────────────────────
type Role = "user" | "ai";

interface ChatMessage {
  id: number;
  role: Role;
  text: string;
  image?: string; // data-url for previewing uploaded images
  ts: Date;
}

interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
}

// ── AI responses ───────────────────────────────────────────────────────────────
const AI_RESPONSES: Record<string, string> = {
  default:  "Great question! For healthy pond fish, keep water temperature at 22–28 °C, pH 6.8–7.5, and test ammonia weekly. Want me to go deeper on any of these?",
  eat:      "Loss of appetite is often linked to water temperature, poor water quality, or early disease. First check your temperature — below 18 °C tilapia and catfish slow down significantly. Test ammonia and nitrite too. If parameters are fine, look for white spots, clamped fins, or unusual behaviour.",
  cloud:    "Cloudy water is usually a bacterial bloom (grey/white tint) or algae bloom (green). For bacterial blooms, do a 25% water change and reduce feeding for 2 days. For green water, shade 40% of the surface and check if you're overfeeding. What colour is the cloudiness?",
  feed:     "Best feeding times are early morning (7–8 AM) and late afternoon (4–5 PM) when dissolved oxygen is highest. Avoid feeding within 2 hours of heavy rain. Feed only what fish can consume in 5 minutes.",
  fin:      "Fin rot is caused by bacterial infection from poor water quality. Treat with a 10-minute salt bath (3 g/L) daily for 5 days, improve filtration, and reduce stocking density. For severe cases use oxytetracycline at 50 mg/L for 1 hour.",
  oxygen:   "Low oxygen is the #1 killer in ponds. Signs: fish gasping at the surface, especially at dawn. Add aeration immediately — a simple paddlewheel or air stone helps. Long-term: reduce stocking density and feeding, increase water circulation.",
  ph:       "Ideal pH for most freshwater fish is 6.5–8.0. Below 6.0: add agricultural lime slowly (100 g per 100 L). Above 9.0: partial water change and reduce algae (which raises pH). Test pH at the same time each day for consistency.",
  tilapia:  "Tilapia thrive at 25–30 °C, pH 7–9, and density of 20–50 fish/m³ with good aeration. They're hardy but susceptible to ich (white spots) when temperatures drop below 20 °C. Feed 3% of body weight daily, split across 2–3 meals.",
  image:    "I can see the image you uploaded! For a proper diagnosis I'd need to know: (1) what species is this fish? (2) how long have you noticed this condition? (3) what are your current water parameters? Based on what's visible, I'll give you my best assessment.",
};

function pickResponse(text: string, hasImage: boolean): string {
  if (hasImage) return AI_RESPONSES["image"]!;
  const t = text.toLowerCase();
  if (t.includes("eat") || t.includes("appetite") || t.includes("food"))   return AI_RESPONSES["eat"]!;
  if (t.includes("cloud") || t.includes("murk"))                            return AI_RESPONSES["cloud"]!;
  if (t.includes("feed") || t.includes("when") || t.includes("schedule"))   return AI_RESPONSES["feed"]!;
  if (t.includes("fin") || t.includes("rot") || t.includes("disease") || t.includes("sick")) return AI_RESPONSES["fin"]!;
  if (t.includes("oxygen") || t.includes("gasp") || t.includes("surface")) return AI_RESPONSES["oxygen"]!;
  if (t.includes("ph") || t.includes("acid") || t.includes("alkalin"))     return AI_RESPONSES["ph"]!;
  if (t.includes("tilapia"))                                                 return AI_RESPONSES["tilapia"]!;
  if (t.includes("water"))                                                   return AI_RESPONSES["cloud"]!;
  return AI_RESPONSES["default"]!;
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
  } catch {
    return [];
  }
}

function saveConversations(convos: Conversation[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(convos)); } catch {}
}

function newConvo(): Conversation {
  return { id: crypto.randomUUID(), title: "New conversation", messages: [], createdAt: new Date() };
}

function titleFromMessages(msgs: ChatMessage[]): string {
  const first = msgs.find(m => m.role === "user");
  if (!first) return "New conversation";
  return first.text.slice(0, 36) + (first.text.length > 36 ? "…" : "");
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
  const [input, setInput]       = useState("");
  const [typing, setTyping]     = useState(false);
  const [showScroll, setShowScroll] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingImage, setPendingImage] = useState<string | null>(null);

  const bottomRef  = useRef<HTMLDivElement>(null);
  const listRef    = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLTextAreaElement>(null);
  const fileRef    = useRef<HTMLInputElement>(null);
  const nextId     = useRef(1000);

  const active = conversations.find(c => c.id === activeId) ?? conversations[0]!;

  // persist whenever conversations change
  useEffect(() => { saveConversations(conversations); }, [conversations]);

  // scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active.messages, typing]);

  function handleScroll() {
    const el = listRef.current;
    if (!el) return;
    setShowScroll(el.scrollHeight - el.scrollTop - el.clientHeight > 80);
  }

  // ── mutation helpers ─────────────────────────────────────────────────────────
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
  }

  // ── send ─────────────────────────────────────────────────────────────────────
  function sendMessage(text: string) {
    const trimmed = text.trim();
    if ((!trimmed && !pendingImage) || typing) return;

    const userMsg: ChatMessage = {
      id: nextId.current++,
      role: "user",
      text: trimmed || "(image)",
      image: pendingImage ?? undefined,
      ts: new Date(),
    };

    updateActive(c => {
      const msgs = [...c.messages, userMsg];
      return { ...c, messages: msgs, title: titleFromMessages(msgs) };
    });

    setInput("");
    setPendingImage(null);
    if (inputRef.current) inputRef.current.style.height = "auto";

    setTyping(true);
    const delay = 900 + Math.random() * 800;
    setTimeout(() => {
      const aiMsg: ChatMessage = {
        id: nextId.current++,
        role: "ai",
        text: pickResponse(trimmed, !!userMsg.image),
        ts: new Date(),
      };
      updateActive(c => ({ ...c, messages: [...c.messages, aiMsg] }));
      setTyping(false);
    }, delay);
  }

  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(input); }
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

        {/* ── sidebar overlay ─────────────────────────────────────────────────── */}
        {sidebarOpen && (
          <div
            className="absolute inset-0 z-40 bg-primary/20 backdrop-blur-[2px]"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ── sidebar panel ───────────────────────────────────────────────────── */}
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
            {conversations.length === 0 && (
              <p className="mt-4 text-center text-xs text-muted-foreground">No conversations yet</p>
            )}
            {conversations.map(c => (
              <div key={c.id} className="group relative mb-1">
                <button
                  onClick={() => switchTo(c.id)}
                  className={`w-full rounded-2xl px-3 py-2.5 text-left transition-colors ${
                    c.id === activeId
                      ? "bg-primary/8 text-primary"
                      : "text-foreground hover:bg-muted/50"
                  }`}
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

        {/* ── header ──────────────────────────────────────────────────────────── */}
        <header className="sticky top-0 z-30 flex items-center justify-between bg-surface/90 px-4 pt-5 pb-3 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSidebarOpen(o => !o)}
              aria-label="Toggle history"
              className="grid size-9 place-items-center rounded-full bg-card/70 text-primary"
            >
              {sidebarOpen ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
            </button>
            <div>
              <span className="font-display text-[17px] font-bold tracking-tight text-primary">
                lime<span className="font-medium">health</span>
              </span>
              <p className="text-[10px] text-muted-foreground leading-none mt-0.5">Fish-care AI</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={startNew}
              aria-label="New chat"
              className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground"
            >
              <Plus className="size-3.5" />
              New chat
            </button>
            <button aria-label="Notifications" className="grid size-9 place-items-center rounded-full bg-card/70">
              <Bell className="size-5" />
            </button>
            <button aria-label="Customer service" className="grid size-9 place-items-center rounded-full bg-card/70">
              <Headset className="size-5" />
            </button>
          </div>
        </header>

        {/* ── message list ────────────────────────────────────────────────────── */}
        <div
          ref={listRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-4 py-3 pb-4"
          style={{ scrollbarWidth: "none" }}
        >
          {active.messages.length === 0 && !typing && (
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
                {[
                  "My fish won't eat",
                  "Water is cloudy",
                  "Best feeding times",
                  "Fin rot treatment",
                ].map(prompt => (
                  <button
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                    className="rounded-2xl border border-body/15 bg-card px-3 py-2.5 text-left text-[12px] font-medium text-primary shadow-soft transition-transform active:scale-95"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3">
            {active.messages.map(msg => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            {typing && (
              <div className="flex items-end gap-2">
                <AiAvatar />
                <div className="rounded-3xl rounded-bl-md bg-card px-4 py-3 shadow-soft">
                  <TypingDots />
                </div>
              </div>
            )}
          </div>
          <div ref={bottomRef} />
        </div>

        {/* scroll-to-bottom fab */}
        {showScroll && (
          <button
            onClick={() => bottomRef.current?.scrollIntoView({ behavior: "smooth" })}
            className="absolute bottom-[160px] right-5 z-20 grid size-9 place-items-center rounded-full bg-primary text-primary-foreground shadow-soft transition-transform hover:scale-105 active:scale-95"
          >
            <ChevronDown className="size-4" />
          </button>
        )}

        {/* ── input bar ───────────────────────────────────────────────────────── */}
        <div className="sticky bottom-0 z-30 bg-background/80 px-4 pb-[calc(74px+env(safe-area-inset-bottom))] pt-2 backdrop-blur-sm">

          {/* image preview */}
          {pendingImage && (
            <div className="relative mb-2 inline-block">
              <img src={pendingImage} alt="Upload preview" className="h-20 w-20 rounded-2xl object-cover shadow-soft" />
              <button
                onClick={() => setPendingImage(null)}
                aria-label="Remove image"
                className="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full bg-urgent text-white shadow"
              >
                <X className="size-3" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2 rounded-3xl border border-body/15 bg-card px-3 py-2.5 shadow-soft">
            {/* image upload */}
            <button
              onClick={() => fileRef.current?.click()}
              aria-label="Upload image"
              className="mb-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-muted/60 text-muted-foreground transition-colors hover:bg-mind/15 hover:text-mind"
            >
              <ImageIcon className="size-4" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImagePick}
            />

            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={autoResize}
              onKeyDown={handleKey}
              placeholder="Ask about your pond…"
              disabled={typing}
              className="flex-1 resize-none bg-transparent text-sm leading-relaxed text-primary outline-none placeholder:text-muted-foreground disabled:opacity-50"
              style={{ maxHeight: 120 }}
            />

            <button
              onClick={() => sendMessage(input)}
              disabled={(!input.trim() && !pendingImage) || typing}
              aria-label="Send"
              className="mb-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
            >
              <Send className="size-3.5" />
            </button>
          </div>

          <p className="mt-1 text-center text-[10px] text-muted-foreground">
            AI responses are for guidance only — not veterinary advice.
          </p>
        </div>

        {/* ── bottom nav ──────────────────────────────────────────────────────── */}
        <nav
          aria-label="Main navigation"
          className="fixed bottom-0 left-1/2 z-50 grid w-full max-w-[420px] -translate-x-1/2 grid-cols-5 rounded-t-3xl bg-primary px-2 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]"
        >
          {nav.map(({ label, Icon, to }) => {
            const active = label === "AI Chat";
            return (
              <Link
                key={label}
                to={to}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-10 flex-col items-center justify-center gap-1 text-[10px] ${active ? "text-primary-foreground" : "text-primary-foreground/55"}`}
              >
                <Icon className="size-5" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

// ── sub-components ─────────────────────────────────────────────────────────────
function AiAvatar() {
  return (
    <span className="mb-1 grid size-7 shrink-0 place-items-center rounded-full bg-mind/20 text-mind">
      <Fish className="size-3.5" />
    </span>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isAi = message.role === "ai";
  return (
    <div className={`flex items-end gap-2 ${isAi ? "" : "flex-row-reverse"}`}>
      {isAi && <AiAvatar />}
      <div className={`max-w-[78%] rounded-3xl px-4 py-2.5 shadow-soft ${isAi ? "rounded-bl-md bg-card text-primary" : "rounded-br-md bg-primary text-primary-foreground"}`}>
        {message.image && (
          <img
            src={message.image}
            alt="Uploaded"
            className="mb-2 max-h-48 w-full rounded-2xl object-cover"
          />
        )}
        {message.text !== "(image)" && message.text.split("\n").map((line, i) => (
          <p key={i} className={`text-sm leading-relaxed${i > 0 ? " mt-1" : ""}`}>{line}</p>
        ))}
        <p className={`mt-1 text-[10px] ${isAi ? "text-muted-foreground" : "text-primary-foreground/60"}`}>
          {message.ts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1 px-1 py-0.5">
      {[0, 1, 2].map(i => (
        <span
          key={i}
          className="size-1.5 rounded-full bg-muted-foreground/50"
          style={{ animation: `typing-dot 1.2s ease-in-out ${i * 0.2}s infinite` }}
        />
      ))}
    </div>
  );
}
