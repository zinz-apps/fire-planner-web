// Made by tools/make-offline.py. Do not edit by hand: run that script again instead.
//
// Keeps a copy of the whole app on the device, so it opens with no connection.
// The copy is replaced as one piece whenever VERSION changes, never file by file.
const VERSION = 'e35082a810f3';
const CACHE = `fire-planner-${VERSION}`;
const FILES = [
  './',
  './css/app.css',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './index.html',
  './js/app/chart.js',
  './js/app/coffee.js',
  './js/app/dom.js',
  './js/app/guide.js',
  './js/app/inputs.js',
  './js/app/main.js',
  './js/app/report.js',
  './js/app/results.js',
  './js/app/scenarios-view.js',
  './js/app/storage.js',
  './js/app/stress-worker.js',
  './js/app/stress.js',
  './js/app/wording.js',
  './js/core/cashflows.js',
  './js/core/formats.js',
  './js/core/money.js',
  './js/core/montecarlo.js',
  './js/core/phases.js',
  './js/core/plan.js',
  './js/core/scenarios.js',
  './js/core/simulator.js',
  './js/core/yearmonth.js',
  './js/i18n/extra.js',
  './js/i18n/guide.js',
  './js/i18n/lang.js',
  './js/i18n/strings.js',
  './js/pro.js',
  './manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  // Older copies of the app go; nothing else on the device is touched (the plan lives elsewhere).
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith('fire-planner-') && name !== CACHE).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // The device's copy first; the network only for what is not in it.
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    const kept = await cache.match(request, { ignoreSearch: true });
    if (kept) return kept;
    try {
      return await fetch(request);
    } catch (error) {
      if (request.mode === 'navigate') return (await cache.match('./')) ?? Response.error();
      throw error;
    }
  }));
});
