// Keeps the app's own files, so that saved work opens without a connection.
// Pages hold no personal data: papers, forms and letters live in the browser's storage.
// Answers from /api/ are never kept.
const CACHE = "arjimitra-5";
const PAGES = ["/", "/history", "/form", "/understand", "/letter", "/login", "/privacy", "/terms"];
const SAVED_PAGE = /^\/(form|understand|letter)\/[^/]+$/;

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(Promise.allSettled(PAGES.map(keepPage)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

/** Keeps a page together with the scripts and styles it needs. */
async function keepPage(path) {
  const response = await fetch(path, { credentials: "same-origin" });
  if (!response.ok || response.redirected) return;
  const cache = await caches.open(CACHE);
  await cache.put(path, response.clone());
  const files = new Set((await response.text()).match(/\/_next\/static\/[^"'\\\s<>]+/g) ?? []);
  await Promise.allSettled([...files].map(async (file) => (await cache.match(file)) || cache.add(file)));
}

async function fromCacheFirst(request) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function fromNetworkFirst(request, path) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected) await cache.put(path, response.clone());
    return response;
  } catch (error) {
    const kept = (await cache.match(path)) ?? (await cache.match("/history"));
    if (kept) return kept;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") return event.respondWith(fromNetworkFirst(request, url.pathname));
  if (/^\/(_next\/static|icon-)/.test(url.pathname)) return event.respondWith(fromCacheFirst(request));
  // Moving between screens loads only a part of the next page. Keep the whole page for later.
  if (url.searchParams.has("_rsc") && SAVED_PAGE.test(url.pathname)) event.waitUntil(caches.match(url.pathname).then((kept) => kept || keepPage(url.pathname)).catch(() => {}));
});
