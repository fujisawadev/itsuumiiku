// ホーム画面に追加できるようにするための最小限のサービスワーカー。
// 予報は常に最新を取りたいので、キャッシュはせずネットワークにそのまま流す。
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(fetch(e.request));
});
