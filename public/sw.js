// 인터넷이 끊겨도 앱이 열리도록 화면과 정적 파일을 저장해 둔다.
const CACHE = "our-days-v7";
// 앱이 놓인 경로. GitHub Pages에서는 "/eternal_love/", 그 밖에는 "/".
const BASE = new URL("./", self.location.href).pathname;
const PAGES = [
  "",
  "story/",
  "calendar/",
  "memories/",
  "places/",
  "living/",
  "future/",
  "settings/",
];

async function store(cache, url) {
  const response = await fetch(url, { cache: "no-cache" });
  if (response.ok) await cache.put(url, response);
  // 읽지 않은 응답을 그냥 두면 연결을 붙잡아 나머지 파일을 받지 못한다.
  else await response.body?.cancel();
}

async function precache() {
  const cache = await caches.open(CACHE);
  const assets = new Set([
    `${BASE}manifest.webmanifest`,
    `${BASE}icons/icon-192.png`,
  ]);

  await Promise.all(
    PAGES.map(async (page) => {
      const response = await fetch(BASE + page, { cache: "no-cache" });
      if (!response.ok) return;
      const html = await response.clone().text();
      for (const [path] of html.matchAll(/static\/(?:chunks|css|media)\/[\w./@%~-]+/g)) {
        assets.add(`${BASE}_next/${path}`);
      }
      // 정적 배포에서 화면을 옮길 때 읽는 데이터 파일. 서버 배포에는 없다.
      assets.add(`${BASE}${page}index.txt`);
      await cache.put(BASE + page, response);
    })
  );
  await Promise.all([...assets].map((asset) => store(cache, asset).catch(() => {})));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith(`${BASE}api/`)) return;

  // 화면을 옮길 때 읽는 데이터. 서버 배포에서는 오프라인이면 Next.js가 화면을 새로 연다.
  const isPageData = url.searchParams.has("_rsc");
  if (isPageData && !url.pathname.endsWith(".txt")) return;

  if (url.pathname.startsWith(`${BASE}_next/static/`)) {
    // 파일 이름에 내용이 반영되어 있어 한 번 받은 것은 바뀌지 않는다.
    event.respondWith(cacheFirst(event));
  } else {
    // ?tab= 같은 값은 빼고 주소만으로 저장한다.
    const key = request.mode === "navigate" || isPageData ? url.pathname : request;
    event.respondWith(networkFirst(event, key));
  }
});

async function fetchAndStore(event, key, options) {
  const response = await fetch(event.request, options);
  if (response.ok) {
    const copy = response.clone();
    event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy)));
  }
  return response;
}

async function cacheFirst(event) {
  return (await caches.match(event.request)) ?? fetchAndStore(event, event.request);
}

async function networkFirst(event, key) {
  try {
    // GitHub Pages는 받은 파일을 10분 동안 다시 묻지 않고 쓰게 한다. 새로 배포한 직후
    // 예전 화면과 새 화면이 섞이지 않도록, 화면은 열 때마다 바뀌었는지 물어본다.
    return await fetchAndStore(event, key, { cache: "no-cache" });
  } catch (error) {
    const saved =
      (await caches.match(key)) ??
      (event.request.mode === "navigate" ? await caches.match(BASE) : undefined);
    if (saved) return saved;
    throw error;
  }
}
