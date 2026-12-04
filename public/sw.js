// Service worker mínimo de WORKY: permite instalar la app. No guarda datos en caché,
// así siempre se ve la información actualizada.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
