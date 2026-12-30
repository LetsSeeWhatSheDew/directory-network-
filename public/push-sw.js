// PuffPrice phone alerts (web push), Dec 27, 2026. Shows the day's deal
// notification and opens the page when tapped. Does nothing else: no caching.
self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : "" }; }
  const title = d.title || "PuffPrice";
  event.waitUntil(self.registration.showNotification(title, {
    body: d.body || "Today's best deal is up.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: d.tag || "puffprice-daily",
    data: { url: d.url || "/" },
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ("focus" in c) { c.navigate(url); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
