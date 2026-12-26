// Keeps Pit Doctor working with no signal. Page files: newest copy when online, saved copy when not.
// The robot model is big and rarely changes, so its saved copy is used first; raise MODEL when it changes.
const APP = "pitdoctor-app-v3", MODEL = "pitdoctor-model-v1";
const FILES = ["./", "./app.css", "./app.js", "./manifest.webmanifest", "./icon-192.png"];
const ROBOT = "./robots/manta.glb";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(Promise.all([
    caches.open(APP).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))),
    caches.open(MODEL).then(async (c) => (await c.match(ROBOT)) || c.add(ROBOT)).catch(() => {}),
  ]));
});
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  // Other sites can share this address, so only ever delete our own old copies.
  for (const k of await caches.keys()) if (k.startsWith("pitdoctor-") && k !== APP && k !== MODEL) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const model = url.pathname.endsWith(".glb");
  e.respondWith((async () => {
    const cache = await caches.open(model ? MODEL : APP);
    const saved = () => cache.match(e.request, { ignoreSearch: true });
    if (model) { const hit = await saved(); if (hit) return hit; }
    try {
      const res = await fetch(e.request, model ? undefined : { cache: "no-cache" });
      if (res.status === 200) e.waitUntil(cache.put(e.request, res.clone()).catch(() => {}));
      return res;
    } catch (err) {
      const hit = await saved();
      if (hit) return hit;
      throw err;
    }
  })());
});
