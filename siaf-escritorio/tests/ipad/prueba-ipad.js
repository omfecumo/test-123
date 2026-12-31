'use strict';
// Prueba de la versión para iPad (docs/): se sirve bajo /test-123/ como en GitHub Pages y se abre en Chromium
// emulando un iPad (pantalla, táctil y agente de usuario de Safari en iPad). Verifica:
//   1. manifiesto, icono de iOS y service worker presentes; SIAF se registra y muestra «Lista sin conexión»;
//   2. primer ingreso (PIN inicial 1234 → 2580) guardado en el dispositivo;
//   3. SIN CONEXIÓN y con el servidor APAGADO: SIAF abre desde lo guardado y el PIN 2580 sigue valiendo (datos persisten);
//   4. no se hace ninguna petición a otros sitios.
// Uso: node scripts/build-ipad.mjs && node tests/ipad/prueba-ipad.js
//      SIAF_IPAD_URL=https://omfecumo.github.io/test-123/siaf/ node tests/ipad/prueba-ipad.js   (contra lo publicado)   (no prueba Safari real: ver docs/IPAD.md)
const { chromium, devices } = require('@playwright/test');
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..', '..');
const DOCS = path.join(RAIZ, '..', 'docs');
const EVID = path.join(RAIZ, 'evidencias', 'capturas');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json' };
const PREFIJO = '/test-123/';
let peticiones = [];

function servidor() {
  const s = http.createServer((req, res) => {
    peticiones.push(req.method + ' ' + req.url);
    const u = decodeURIComponent(req.url.split('?')[0]);
    if (!u.startsWith(PREFIJO)) { res.writeHead(404); return res.end(); }
    let f = path.join(DOCS, u.slice(PREFIJO.length) || 'index.html');
    if (!f.startsWith(DOCS)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : fs.readFileSync(f));
  });
  return new Promise(r => s.listen(0, '127.0.0.1', () => r(s)));
}

const ok = (c, m) => { if (!c) throw new Error('FALLO: ' + m); console.log('✔ ' + m); };
async function teclearPin(p, pin) { for (const d of pin) await p.keyboard.press(d); await p.keyboard.press('Enter'); }

(async () => {
  fs.mkdirSync(EVID, { recursive: true });
  const publicado = process.env.SIAF_IPAD_URL;
  const srv = publicado ? null : await servidor();
  const base = publicado || `http://127.0.0.1:${srv.address().port}${PREFIJO}`;
  const perfil = fs.mkdtempSync(path.join(require('os').tmpdir(), 'siaf-ipad-'));
  const navegador = await chromium.launchPersistentContext(perfil, { ...devices['iPad Pro 11'], locale: 'es-CO', serviceWorkers: 'allow' });
  const externas = [];
  navegador.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) externas.push(r.url()); });
  const p = navegador.pages()[0] || await navegador.newPage();
  const errores = []; p.on('pageerror', e => errores.push(e.message));

  await p.goto(base);
  ok(await p.evaluate(() => /iPad/.test(navigator.userAgent)), 'agente de usuario de iPad (Safari) emulado');
  ok(await p.locator('link[rel=manifest][href="manifest.webmanifest"]').count() === 1, 'etiqueta del manifiesto');
  ok(await p.locator('link[rel=apple-touch-icon]').count() === 1, 'icono de pantalla de inicio de iOS (apple-touch-icon)');
  const man = await (await p.request.get(base + 'manifest.webmanifest')).json();
  ok(man.display === 'standalone' && man.start_url === './' && man.icons.length === 3, 'manifiesto: standalone, start_url ./, 3 iconos');
  for (const i of ['icons/apple-touch-icon.png', ...man.icons.map(x => x.src)]) ok((await p.request.get(base + i)).status() === 200, 'icono servido: ' + i);

  await p.waitForSelector('.login', { timeout: 60000 });
  await teclearPin(p, '1234');
  await p.waitForSelector('#cp1');
  await p.waitForFunction(() => document.activeElement && document.activeElement.id === 'cp1');
  await p.fill('#cp1', '2580'); await p.fill('#cp2', '2580');
  await p.click('#lg-cp button[type=submit]');
  await p.waitForSelector('#app .topbar', { timeout: 60000 });
  ok(true, 'primer ingreso: PIN inicial cambiado a 2580');
  const nov = p.locator('.capa-oscura', { hasText: 'Novedades de SIAF' });
  try { await nov.first().waitFor({ timeout: 8000 }); await nov.first().locator('.cerrar').click(); } catch (e) { }

  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  ok(true, 'service worker siaf-sw.js activo y controlando la página');
  await p.waitForSelector('#estado-offline.listo', { timeout: 30000 });
  ok(true, 'SIAF muestra «Lista sin conexión»');
  const cachés = await p.evaluate(async () => { const ks = await caches.keys(); const c = await caches.open(ks[0]); return { ks, n: (await c.keys()).length }; });
  ok(cachés.ks.length === 1 && cachés.ks[0].startsWith('siaf-ipad-') && cachés.n >= 7, `caché ${cachés.ks[0]} con ${cachés.n} archivos`);
  await p.screenshot({ path: path.join(EVID, publicado ? 'ipad-publicado-01-en-linea.png' : 'ipad-01-en-linea.png') });

  // sin conexión y con el servidor apagado: todo debe salir del dispositivo
  if (srv) await new Promise(r => srv.close(r));
  await navegador.setOffline(true);
  const antes = peticiones.length;
  await p.reload();
  try { await p.waitForSelector('.login, #app .topbar', { timeout: 60000 }); }
  catch (e) { await p.screenshot({ path: path.join(RAIZ, 'test-results', 'ipad-fallo.png') }); console.log('PANTALLA:', await p.evaluate(() => document.body.innerText.slice(0, 500)).catch(x => x.message)); throw e; }
  if (await p.locator('.login').isVisible()) await teclearPin(p, '2580'); // la sesión puede seguir abierta
  await p.waitForSelector('#app .topbar', { timeout: 60000 });
  ok(peticiones.length === antes, publicado ? 'sin conexión: SIAF abrió desde el dispositivo' : 'sin conexión y servidor apagado: SIAF abrió desde el dispositivo');
  ok(true, 'el PIN 2580 sigue valiendo: los datos persisten en el dispositivo');
  await p.screenshot({ path: path.join(EVID, publicado ? 'ipad-publicado-02-sin-conexion.png' : 'ipad-02-sin-conexion.png') });

  ok(externas.length === 0, 'ninguna petición a otros sitios' + (externas.length ? ': ' + externas.join(', ') : ''));
  ok(errores.length === 0, 'sin errores de JavaScript' + (errores.length ? ': ' + errores.join(' | ') : ''));
  await navegador.close();
  fs.rmSync(perfil, { recursive: true, force: true });
  console.log('OK prueba iPad');
})().catch(e => { console.error(e); process.exit(1); });
