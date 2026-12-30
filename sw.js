const C = "pay-v10";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request)
      .then(r => {
        if (r.ok) {
          const x = r.clone();
          caches.open(C).then(c => c.put(e.request, x));
        }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })
        .then(hit => hit || caches.match("index.html", { ignoreSearch: true })))
  );
});

async function openApp(url) {
  const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of list) {
    if ("focus" in client) {
      try { if ("navigate" in client) await client.navigate(url); } catch (e) {}
      return client.focus();
    }
  }
  return self.clients.openWindow(url);
}

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const data = e.notification.data || {};
  const base = data.url || self.registration.scope;
  const sep = base.includes("?") ? "&" : "?";
  const callUrl = base + sep + "call=" + encodeURIComponent(data.phone || "") +
    (data.name ? "&name=" + encodeURIComponent(data.name) : "");
  e.waitUntil((async () => {
    if (e.action === "call" && data.phone) {
      try {
        const w = await self.clients.openWindow("tel:" + String(data.phone).replace(/[^\d+]/g, ""));
        if (w) return;
      } catch (err) { /* tel: blocked — fall through to app with big Call button */ }
      await openApp(callUrl);
      return;
    }
    await openApp(data.phone ? callUrl : base);
  })());
});
