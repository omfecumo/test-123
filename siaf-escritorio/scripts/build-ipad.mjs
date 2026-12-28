// Genera la versión instalable de SIAF para iPad / iPhone (aplicación web: Safari → Compartir → Agregar a inicio)
// en ../docs/ (carpeta que GitHub Pages publica desde la rama), a partir del archivo ORIGINAL sin alterar su lógica:
//   1. Verifica source/SIAF_v9_3_3.html contra source/SHA256SUMS.
//   2. Lo copia como docs/index.html añadiendo DOS etiquetas en <head>: el manifiesto y el icono de iOS.
//   3. Copia el service worker (src/ipad/siaf-sw.js, con la versión de caché), el manifiesto y los iconos.
// SIAF ya trae el resto: etiquetas apple-mobile-web-app-*, viewport-fit=cover, zonas seguras, registro de
// «siaf-sw.js» (window.SIAF_UNICO) y el aviso «✅ Lista sin conexión».
// Uso: node scripts/build-ipad.mjs
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, '..', 'docs');
const sha = b => createHash('sha256').update(b).digest('hex');
const [esperada, nombre] = readFileSync(join(raiz, 'source', 'SHA256SUMS'), 'utf8').trim().split(/\s+/);
const original = readFileSync(join(raiz, 'source', nombre));
if (sha(original) !== esperada) { console.error(`✖ ${nombre} no coincide con source/SHA256SUMS.`); process.exit(1); }

const html = original.toString('utf8');
const ancla = '<meta name="apple-mobile-web-app-title" content="SIAF">';
const pos = html.indexOf(ancla);
if (pos < 0) { console.error('✖ No se encontró la etiqueta apple-mobile-web-app-title en el original.'); process.exit(1); }
const etiquetas = '\n  <link rel="manifest" href="manifest.webmanifest">\n  <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">';
const index = html.slice(0, pos + ancla.length) + etiquetas + html.slice(pos + ancla.length);

const pkg = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8'));
const iconos = join(raiz, 'src', 'ipad', 'icons');
const manifiesto = JSON.stringify({
  name: 'SIAF — Sistema Integral de Administración de Finca', short_name: 'SIAF', lang: 'es',
  description: 'Ganadería, potreros, inventarios y mapa del plano. Funciona sin Internet.',
  start_url: './', scope: './', display: 'standalone', orientation: 'any',
  background_color: '#154a2e', theme_color: '#154a2e',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2);
// la versión de caché cambia con cualquier archivo de la aplicación
const huella = createHash('sha256').update(index).update(manifiesto).update(readFileSync(join(raiz, 'src', 'ipad', 'siaf-sw.js')));
for (const f of readdirSync(iconos).sort()) huella.update(readFileSync(join(iconos, f)));
const version = `${pkg.version}-${huella.digest('hex').slice(0, 12)}`;

rmSync(destino, { recursive: true, force: true });
mkdirSync(join(destino, 'icons'), { recursive: true });
writeFileSync(join(destino, 'index.html'), index);
writeFileSync(join(destino, 'manifest.webmanifest'), manifiesto + '\n');
writeFileSync(join(destino, 'siaf-sw.js'), readFileSync(join(raiz, 'src', 'ipad', 'siaf-sw.js'), 'utf8').replaceAll('__VERSION__', version));
for (const f of readdirSync(iconos)) copyFileSync(join(iconos, f), join(destino, 'icons', f));
copyFileSync(join(raiz, 'src', 'ipad', 'SIAF.mobileconfig'), join(destino, 'SIAF.mobileconfig')); // perfil con el icono (scripts/make-perfil-ipad.py)
writeFileSync(join(destino, '.nojekyll'), ''); // GitHub Pages: servir los archivos tal cual
writeFileSync(join(destino, 'BUILD-INFO.json'), JSON.stringify({
  app: 'SIAF para iPad (aplicación web instalable)', version, origen: nombre, sha256Origen: esperada, sha256Index: sha(Buffer.from(index)),
  cambiosAlOriginal: 'Solo se insertaron dos etiquetas en <head>: ' + etiquetas.trim().replace(/\n\s*/g, ' '),
  generadoPor: 'siaf-escritorio/scripts/build-ipad.mjs',
}, null, 2) + '\n');
console.log(`✔ docs/ generado para iPad (versión de caché ${version})`);
