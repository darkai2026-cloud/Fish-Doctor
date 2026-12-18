const CACHE = "fish-doctor-v3";
const PRECACHE = ["/", "/manifest.json", "/logo.png", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;
  e.respondWith(
    caches.match(e.request).then(cached => {
      const network = fetch(e.request).then(res => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      });
      return cached || network;
    })
  );
});

// Push notifications
self.addEventListener("push", e => {
  let data = {};
  if (e.data) {
    try {
      data = e.data.json();
    } catch {
      data = { body: e.data.text() };
    }
  }
  const title = data.title || "Fish Doctor";
  const body  = data.body  || "Check on your fish today!";
  const icon  = data.icon  || "/icon-192.png";
  const badge = data.badge || "/icon-72.png";
  const tag   = data.tag   || "fish-doctor-push";
  e.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      badge,
      tag,
      renotify: true,
      data: { url: data.url || "/" },
    })
  );
});

const VAPID_PUBLIC_KEY = "BEfo9Lcy6JN_q71g7QNTXJDbwJa4_3K031hrNYPdPXwy7KRoK9IhZvrd_-w_7zkuNtvivTr0SCApebuKdSrhc38";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}

self.addEventListener("pushsubscriptionchange", e => {
  e.waitUntil(
    self.registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: e.oldSubscription?.options?.applicationServerKey || urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    }).then(sub => {
      const json = sub.toJSON();
      return fetch("/api/push-subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: "guest",
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
          oldEndpoint: e.oldSubscription?.endpoint,
        }),
      });
    }).catch(() => {})
  );
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const target = e.notification.data?.url || "/";
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      const existing = list.find(c => c.url.includes(self.location.origin));
      if (existing) return existing.focus().then(c => c.navigate(target));
      return clients.openWindow(target);
    })
  );
});

// Allow main thread to trigger a local notification via postMessage
self.addEventListener("message", e => {
  if (e.data?.type === "SHOW_NOTIFICATION") {
    const { title, body, tag, url } = e.data;
    self.registration.showNotification(title || "Fish Doctor", {
      body: body || "",
      icon: "/icon-192.png",
      badge: "/icon-72.png",
      tag: tag || "fish-doctor-local",
      renotify: true,
      data: { url: url || "/" },
    });
  }
});

// Periodic background sync — notify open clients to fetch broadcasts.
// The SW cannot call /api/ SSR routes directly, so it delegates to the page.
self.addEventListener("periodicsync", e => {
  if (e.tag === "fish-doctor-checkin") {
    e.waitUntil(notifyClientsToFetch());
  }
});

async function notifyClientsToFetch() {
  const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (list.length === 0) return; // no open clients — skip
  for (const client of list) {
    client.postMessage({ type: "BACKGROUND_FETCH" });
  }
}
