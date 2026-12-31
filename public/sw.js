// Lets the app open without a connection, and shows its notifications.
// deploy.yml puts the commit in place of __BUILD_ID__, so every version has a
// cache of its own and the one before is cleared.
const CACHE = "lauva-shell-__BUILD_ID__";
const SLOW_MS = 1000;

/** Keeps the page and every file it names, so that it opens offline after one visit. */
async function keepPage() {
  const cache = await caches.open(CACHE);
  const page = await fetch("/", { cache: "no-cache" });
  if (!page.ok) throw new Error(`/ answered ${page.status}`);
  const files = new Set((await page.clone().text()).match(/\/_next\/static\/[^"'\\\s)]+/g));
  await cache.addAll([...files, "/manifest.webmanifest", "/logo.webp"]);
  await cache.put("/", page);
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(keepPage());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

/** Only a good answer is kept, never a passing error. GitHub lets a browser
 * reuse a page for ten minutes, but one from before a deploy names files that
 * are gone, so a page is always asked for again. */
async function fetchAndKeep(request) {
  const response = await fetch(request, request.mode === "navigate" ? { cache: "no-cache" } : undefined);
  if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

const kept = async (request) => (await caches.match(request, { ignoreSearch: request.mode === "navigate" })) ?? (request.mode === "navigate" ? caches.match("/") : undefined);

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // The name of a built file changes with what is in it, so a kept one is always right.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(caches.match(request).then((file) => file ?? fetchAndKeep(request)));
    return;
  }

  // Everything else comes from the network, or from the cache when that fails or is slow.
  const fresh = fetchAndKeep(request);
  event.waitUntil(fresh.catch(() => undefined));
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS)).then(() => kept(request)).then((page) => page ?? fresh);
  event.respondWith(Promise.race([fresh.catch(async (error) => (await kept(request)) ?? Promise.reject(error)), slow]));
});

const windows = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });

self.addEventListener("push", (event) => {
  let told = {};
  try {
    told = event.data?.json() ?? {};
  } catch {
    // Without readable words it still has to show something.
  }
  event.waitUntil(
    Promise.all([
      // Android draws the badge from its shape alone.
      self.registration.showNotification(told.title ?? "Lauva", { body: told.body ?? "", icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", tag: told.tag, renotify: Boolean(told.tag), data: { talk: told.talk } }),
      told.badge && Promise.resolve(self.navigator.setAppBadge?.(told.badge)).catch(() => undefined),
      // An open app looks for the message at once.
      windows().then((open) => open.forEach((one) => one.postMessage({ look: true }))),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { talk } = event.notification.data ?? {};
  event.waitUntil(
    windows().then(async ([open]) => {
      if (!open) return self.clients.openWindow(talk ? `/#message=${talk}` : "/#shared");
      open.postMessage({ talk: talk ?? null });
      return open.focus();
    }),
  );
});
