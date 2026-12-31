// Service worker de SIAF para iPad / iPhone / web instalable.
// SIAF (archivo único) lo busca junto a index.html: si existe, lo registra, le pide «guardar» la página y espera
// la respuesta «guardado» para mostrar «✅ Lista sin conexión». Guarda en el dispositivo SOLO los archivos de la
// aplicación (nunca datos de la finca: esos viven en IndexedDB y no pasan por aquí). Sin telemetría.
// La marca de versión la sustituye scripts/build-ipad.mjs por la huella de la compilación: una versión nueva crea una
// caché nueva y borra la anterior.
'use strict';
const CACHE = 'siaf-ipad-9.3.3-85351277f9d7';
const ARCHIVOS = ['./', 'index.html', 'manifest.webmanifest', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('siaf-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Primero lo guardado (abre al instante y sin señal); con señal se actualiza en segundo plano para la próxima vez.
self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const clave = req.mode === 'navigate' ? './' : req;
  ev.respondWith(caches.open(CACHE).then(async c => {
    const guardado = await c.match(clave, { ignoreSearch: req.mode === 'navigate' });
    const red = fetch(req).then(r => { if (r.ok && r.type === 'basic') c.put(clave, r.clone()); return r; });
    if (guardado) { ev.waitUntil(red.catch(() => { })); return guardado; }
    return red.catch(() => c.match('index.html').then(r => r || Response.error()));
  }));
});

self.addEventListener('message', ev => {
  if (!ev.data || ev.data.tipo !== 'guardar') return;
  const responder = ok => ev.source && ev.source.postMessage({ tipo: 'guardado', ok });
  ev.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(ARCHIVOS).then(() => c.match('./')))
    .then(r => responder(!!r), () => responder(false)));
});
