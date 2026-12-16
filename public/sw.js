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
  const data = e.data?.json() ?? {};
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

// Periodic background sync for scheduled notifications
self.addEventListener("periodicsync", e => {
  if (e.tag === "fish-doctor-checkin") {
    e.waitUntil(sendScheduledNotification());
  }
});

async function sendScheduledNotification() {
  // Read stored schedule from IndexedDB or just send a morning check-in
  const hour = new Date().getHours();
  if (hour >= 7 && hour < 9) {
    const msgs = [
      "Morning! Time to check on your fish 🌅",
      "Good morning! How's the pond today? 🌊",
      "Start your day right — a quick pond check goes a long way 🐟",
    ];
    const msg = msgs[Math.floor(Math.random() * msgs.length)];
    await self.registration.showNotification("Good Morning", {
      body: msg,
      icon: "/icon-192.png",
      badge: "/icon-72.png",
      tag: "daily-checkin",
      data: { url: "/" },
    });
  }
}
