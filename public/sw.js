const CACHE = "fe-growth-v1";

function sameOriginAsset(value) {
  try {
    const url = new URL(value, self.location.origin);
    if (url.origin !== self.location.origin) return null;
    if (url.pathname === "/sw.js") return null;
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/__grok/")) return null;
    if (url.searchParams.get("install") === "1") return null;
    return url.pathname + url.search;
  } catch {
    return null;
  }
}

async function store(cache, request, response) {
  if (!response || !response.ok) return;
  try {
    const headers = new Headers(response.headers);
    const body = await response.clone().blob();
    await cache.put(request, new Response(body, { status: response.status, statusText: response.statusText, headers }));
  } catch {
    /* a redirected or opaque response is not worth failing the page */
  }
}

async function precache() {
  const cache = await caches.open(CACHE);
  const shell = await fetch("/", { cache: "reload" });
  if (!shell.ok) return;
  await store(cache, "/", shell);
  const html = await shell.clone().text();
  const found = new Set(["/favicon.svg"]);
  for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
    const asset = sameOriginAsset(match[1] ?? "");
    if (asset) found.add(asset);
  }
  await Promise.all(
    [...found].map(async (asset) => {
      try {
        const response = await fetch(asset, { cache: "reload" });
        await store(cache, asset, response);
      } catch {
        /* one missing asset should not block the shell */
      }
    }),
  );
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    await store(cache, request, response);
    return response;
  } catch {
    return (await cache.match(request)) || (await cache.match("/")) || new Response("オフラインです", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  try {
    const response = await fetch(request);
    await store(cache, request, response);
    return response;
  } catch {
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js" || url.pathname.startsWith("/api/") || url.pathname.startsWith("/__grok/")) return;
  if (url.searchParams.get("install") === "1") return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(cacheFirst(request));
});
