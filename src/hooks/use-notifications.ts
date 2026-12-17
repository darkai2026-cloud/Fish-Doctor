/**
 * useNotifications
 * - Schedules weather / chat follow-up / daily check-in notifications
 * - Maintains an in-app inbox stored in localStorage, keyed per user
 * - SW still fires real OS push notifications when app is closed
 */

function getUserId(): string {
  try {
    const raw = localStorage.getItem("fish-doctor-user");
    if (!raw) return "guest";
    const parsed = JSON.parse(raw) as { id?: string };
    return parsed?.id ?? "guest";
  } catch {
    return "guest";
  }
}

function getStorageKeys() {
  const uid = getUserId();
  return {
    lastWeatherNotif: `fd-notif-weather:${uid}`,
    lastChatNotif:    `fd-notif-chat:${uid}`,
    lastDailyNotif:   `fd-notif-daily:${uid}`,
    lastChatActive:   `fd-chat-active:${uid}`,
    inbox:            `fd-notif-inbox:${uid}`,
    inboxRead:        `fd-notif-inbox-read:${uid}`,
  };
}

export interface InboxItem {
  id: string;
  title: string;
  body: string;
  ts: number;
  url: string;
}

function getStored(key: string): number {
  try { return Number(localStorage.getItem(key) ?? "0"); } catch { return 0; }
}
function setStored(key: string): void {
  try { localStorage.setItem(key, String(Date.now())); } catch {}
}

export function loadInbox(): InboxItem[] {
  try {
    const raw = localStorage.getItem(getStorageKeys().inbox);
    return raw ? (JSON.parse(raw) as InboxItem[]) : [];
  } catch { return []; }
}

export function saveInbox(items: InboxItem[]) {
  try { localStorage.setItem(getStorageKeys().inbox, JSON.stringify(items.slice(0, 50))); } catch {}
}

export function pushInboxItem(item: Omit<InboxItem, "id" | "ts">) {
  const inbox = loadInbox();
  const newItem: InboxItem = { ...item, id: crypto.randomUUID(), ts: Date.now() };
  saveInbox([newItem, ...inbox]);
  return newItem;
}

export function markInboxRead() {
  try { localStorage.setItem(getStorageKeys().inboxRead, String(Date.now())); } catch {}
}

export function getUnreadCount(): number {
  try {
    const readAt = Number(localStorage.getItem(getStorageKeys().inboxRead) ?? "0");
    return loadInbox().filter(i => i.ts > readAt).length;
  } catch { return 0; }
}

const BROADCAST_SEEN_KEY = "fd-broadcast-seen";

export async function fetchAndMergeBroadcasts(): Promise<number> {
  try {
    const lastSeen = Number(localStorage.getItem(BROADCAST_SEEN_KEY) ?? "0");
    const res = await fetch(`/api/broadcast?since=${lastSeen}`);
    if (!res.ok) return 0;
    const data = (await res.json()) as { notifications?: Array<{ id: string; title: string; body: string; url: string; createdAt: string }> };
    const incoming = data.notifications ?? [];
    if (incoming.length === 0) return 0;

    // Add to inbox (newest first, avoid duplicates)
    const inbox = loadInbox();
    const existingIds = new Set(inbox.map(i => i.id));
    let added = 0;
    for (const n of incoming) {
      if (!existingIds.has(n.id)) {
        inbox.unshift({ id: n.id, title: n.title, body: n.body, url: n.url, ts: new Date(n.createdAt).getTime() });
        // Also fire OS notification
        sendLocal(n.title, n.body, `broadcast-${n.id}`, n.url);
        added++;
      }
    }
    if (added > 0) saveInbox(inbox);
    // Update seen timestamp to latest
    localStorage.setItem(BROADCAST_SEEN_KEY, String(Date.now()));
    return added;
  } catch { return 0; }
}

function sendLocal(title: string, body: string, tag: string, url = "/") {
  // Add to in-app inbox
  pushInboxItem({ title, body, url });

  // Fire real OS notification via SW (works even when app is in background)
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.ready.then(reg => {
    if (reg.active) {
      reg.active.postMessage({ type: "SHOW_NOTIFICATION", title, body, tag, url });
    }
  }).catch(() => {});
}

export function markChatActive() {
  try { localStorage.setItem(getStorageKeys().lastChatActive, String(Date.now())); } catch {}
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") {
    await subscribePush();
    return true;
  }
  if (Notification.permission === "denied") return false;
  const result = await Notification.requestPermission();
  const granted = result === "granted";
  if (granted) await subscribePush();
  return granted;
}

/**
 * Call this on every app load. If permission is already granted,
 * it re-registers the push subscription so the DB always has a valid entry.
 * This is the key fix for "must open app first" — the subscription reaches
 * the server on every visit, not just when permission is first requested.
 */
export async function ensurePushSubscription(): Promise<void> {
  if (typeof window === "undefined") return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  // Force re-subscribe if the stored endpoint is from before the real VAPID key was deployed
  // by clearing the stored key once so subscribePush sees it as "different or stale"
  const VAPID_VERSION_KEY = "fd-vapid-v";
  const CURRENT_VERSION   = "2"; // bump this whenever VAPID keys change
  if (localStorage.getItem(VAPID_VERSION_KEY) !== CURRENT_VERSION) {
    localStorage.removeItem("push-subscription"); // forces unsubscribe+resubscribe in subscribePush
    localStorage.setItem(VAPID_VERSION_KEY, CURRENT_VERSION);
  }
  await subscribePush();
}

async function subscribePush() {
  const VAPID_PUBLIC_KEY = "BEfo9Lcy6JN_q71g7QNTXJDbwJa4_3K031hrNYPdPXwy7KRoK9IhZvrd_-w_7zkuNtvivTr0SCApebuKdSrhc38";
  try {
    if (!("serviceWorker" in navigator)) return;
    const registration = await navigator.serviceWorker.ready;

    // Always unsubscribe the old subscription first — it may have been created
    // with the old placeholder VAPID key and will silently fail on push delivery.
    const existing = await registration.pushManager.getSubscription();
    if (existing) {
      // If the endpoint already matches what we stored, skip re-subscribing
      const stored = localStorage.getItem("push-subscription");
      if (stored === existing.endpoint) {
        // Still POST it to DB in case it's missing there
        const key  = existing.getKey("p256dh");
        const auth = existing.getKey("auth");
        if (key && auth) {
          const p256dh  = btoa(String.fromCharCode(...new Uint8Array(key)));
          const authStr = btoa(String.fromCharCode(...new Uint8Array(auth)));
          await fetch("/api/push-subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: getUserId(), endpoint: existing.endpoint, p256dh, auth: authStr }),
          }).catch(() => {});
        }
        return;
      }
      // Different or stale — unsubscribe and re-create with real VAPID key
      await existing.unsubscribe().catch(() => {});
    }

    const sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });

    try { localStorage.setItem("push-subscription", sub.endpoint); } catch {}

    const key  = sub.getKey("p256dh");
    const auth = sub.getKey("auth");
    if (!key || !auth) return;
    const p256dh  = btoa(String.fromCharCode(...new Uint8Array(key)));
    const authStr = btoa(String.fromCharCode(...new Uint8Array(auth)));

    await fetch("/api/push-subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: getUserId(), endpoint: sub.endpoint, p256dh, auth: authStr }),
    });
  } catch (err) {
    console.warn("Push subscription failed:", err);
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}

export interface WeatherInfo {
  rainHours: number | null;
  tempC: number | null;
}

/**
 * startBackgroundSync — registers a ServiceWorker message listener so the SW
 * can trigger a broadcast fetch when a periodic-sync fires in the background.
 * Safe to call multiple times; attaches only one listener per page lifetime.
 */
let _swSyncStarted = false;
export function startBackgroundSync(): void {
  if (_swSyncStarted || !("serviceWorker" in navigator)) return;
  _swSyncStarted = true;
  navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
    if ((event.data as { type?: string })?.type === "BACKGROUND_FETCH") {
      void fetchAndMergeBroadcasts();
    }
  });
}

/**
 * startVisibilitySync — calls fetchAndMergeBroadcasts every time the page
 * becomes visible again (tab switch, home-screen return, etc.).
 * Safe to call multiple times; attaches only one listener per page lifetime.
 */
let _visibilitySyncStarted = false;
export function startVisibilitySync(): void {
  if (_visibilitySyncStarted) return;
  _visibilitySyncStarted = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void fetchAndMergeBroadcasts();
    }
  });
  // Also start the SW background-fetch relay
  startBackgroundSync();
}

export function scheduleNotifications(weather: WeatherInfo) {
  const now = Date.now();
  const keys = getStorageKeys();

  // Always add to inbox regardless of OS permission
  // 1. Weather alert — max once per 3 hours
  const lastWeather = getStored(keys.lastWeatherNotif);
  const weatherCooldown = 3 * 60 * 60 * 1000;
  if (now - lastWeather > weatherCooldown) {
    if (weather.rainHours !== null && weather.rainHours <= 2) {
      const msg = weather.rainHours === 0
        ? "It's raining now — check your pond drainage! 🌧️"
        : `Rain in ${weather.rainHours} hour${weather.rainHours === 1 ? "" : "s"} — prep your drainage now 🌧️`;
      sendLocal("Rain Alert", msg, "rain-alert", "/");
      setStored(keys.lastWeatherNotif);
    } else if (weather.tempC !== null && weather.tempC >= 33) {
      sendLocal("Hot day alert", `It's ${Math.round(weather.tempC)}°C — check your pond oxygen levels 🌡️`, "heat-alert", "/");
      setStored(keys.lastWeatherNotif);
    }
  }

  // 2. Chat follow-up
  const lastChat = getStored(keys.lastChatActive);
  const lastChatNotif = getStored(keys.lastChatNotif);
  const twoHours = 2 * 60 * 60 * 1000;
  const oneDay   = 24 * 60 * 60 * 1000;
  if (lastChat > 0 && now - lastChat > twoHours && now - lastChat < oneDay && now - lastChatNotif > oneDay) {
    const msgs = [
      "Hey, how did it go? Did your fish improve? 🐟",
      "Just checking — how are your fish doing after our chat? 🐠",
      "Did those steps work out? Let us know if you need more help 👋",
    ];
    sendLocal("Fish Doctor", msgs[Math.floor(Math.random() * msgs.length)]!, "chat-followup", "/chat");
    setStored(keys.lastChatNotif);
  }

  // 3. Daily check-in — once per day, 7am–9am
  const lastDaily = getStored(keys.lastDailyNotif);
  const hour = new Date().getHours();
  if (now - lastDaily > oneDay && hour >= 7 && hour < 9) {
    const msgs = [
      "Good morning! Time to check on your fish 🌅",
      "Morning! How's the pond looking today? 🌊",
      "Start your day right — a quick pond check goes a long way 🐟",
    ];
    sendLocal("Good Morning", msgs[Math.floor(Math.random() * msgs.length)]!, "daily-checkin", "/");
    setStored(keys.lastDailyNotif);
  }
}
