const CACHE_NAME = "diario-giornaliero-v3";

const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest"
];

const ICONS_TO_CACHE = [
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

const APP_SHELL = new URL("./index.html", self.location).href;

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache => {
        // L'applicazione e il manifest sono indispensabili.
        await cache.addAll(FILES_TO_CACHE);

        // Le icone sono utili, ma un eventuale errore non deve
        // impedire l'installazione della parte offline.
        await Promise.allSettled(
          ICONS_TO_CACHE.map(file => cache.add(file))
        );
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key =>
            key.startsWith("diario-giornaliero-") &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const richiesta = event.request;

  if (richiesta.method !== "GET") return;

  const url = new URL(richiesta.url);
  if (url.origin !== self.location.origin) return;

  if (richiesta.mode === "navigate") {
    event.respondWith(
      fetch(richiesta)
        .then(risposta => {
          if (risposta && risposta.ok) {
            const copia = risposta.clone();
            caches.open(CACHE_NAME).then(cache =>
              cache.put(richiesta, copia)
            );
          }
          return risposta;
        })
        .catch(async () =>
          await caches.match(richiesta) ||
          await caches.match(APP_SHELL)
        )
    );
    return;
  }

  event.respondWith(
    caches.match(richiesta).then(cached => {
      if (cached) return cached;

      return fetch(richiesta).then(risposta => {
        if (risposta && risposta.ok) {
          const copia = risposta.clone();
          caches.open(CACHE_NAME).then(cache =>
            cache.put(richiesta, copia)
          );
        }
        return risposta;
      });
    })
  );
});
