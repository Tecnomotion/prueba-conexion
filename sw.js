// Guarda la página de la demo en este equipo, para que abra sin internet.
// Solo se ocupa de demo.html: no guarda ni manda nada más.
const CAJA = 'demo-v1', PAGINA = 'demo.html', MARCA = 'demo-privada-cifrada', PENDIENTE = 'version-nueva';

self.addEventListener('install', (e) => { e.waitUntil(traer().catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });

// Baja la página y la guarda. Devuelve true si cambió respecto de la guardada.
async function traer() {
  const r = await fetch(PAGINA, { cache: 'no-store' });
  if (!r.ok) throw new Error('no se pudo bajar');
  const texto = await r.clone().text();
  if (texto.indexOf(MARCA) < 0) throw new Error('no es la página');      // por ejemplo, la pantalla de entrada de un wifi público
  const caja = await caches.open(CAJA), vieja = await caja.match(PAGINA), antes = vieja ? await vieja.text() : null;
  await caja.put(PAGINA, r);
  return antes !== null && antes !== texto;
}

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.endsWith('/' + PAGINA)) return;
  e.respondWith((async () => {
    const caja = await caches.open(CAJA), guardada = await caja.match(PAGINA);
    if (guardada) {                                   // abre al instante con la guardada y, si hay internet, trae la nueva para la próxima vez
      await caja.delete(PENDIENTE);                   // lo que se entrega ahora es lo último que se bajó
      e.waitUntil(traer().then(async (cambio) => { if (cambio) { await caja.put(PENDIENTE, new Response('1')); await avisar(); } }).catch(() => {}));
      return guardada;
    }
    try { await traer(); return (await caja.match(PAGINA)) || fetch(e.request); } catch (_) { return fetch(e.request); }
  })());
});

async function avisar() {
  const ventanas = await self.clients.matchAll({ includeUncontrolled: true });
  ventanas.forEach((v) => v.postMessage({ tipo: 'version-nueva' }));
}
