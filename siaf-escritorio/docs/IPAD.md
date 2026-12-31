# SIAF para iPad (y iPhone)

SIAF se instala en el iPad como **aplicación web** desde Safari: queda con su propio icono en la pantalla de inicio, se abre a pantalla completa (sin barra de Safari) y **funciona sin Internet**. No es una app de la App Store: publicar en la App Store exige una cuenta de Apple Developer (99 USD/año) y una Mac con Xcode, que este proyecto no tiene.

## Instalar en el iPad

1. En el iPad, abra **Safari** (debe ser Safari) y entre a **https://omfecumo.github.io/test-123/siaf/**
2. Toque el botón **Compartir** (cuadro con flecha hacia arriba, arriba a la derecha) → **Agregar a inicio** → **Agregar**.
3. Abra SIAF desde el nuevo icono de la pantalla de inicio, **con conexión la primera vez**, y espere el aviso **«✅ Lista sin conexión»**. Desde ahí funciona en campo sin señal.
4. Primer ingreso: usuario Administrador, PIN inicial **1234**; SIAF pide cambiarlo.

### Otra forma: enviar un archivo al iPad (`SIAF.mobileconfig`)

Un archivo HTML no se puede abrir como app en el iPad (iPadOS no lo ejecuta desde Archivos). Lo que sí admite es un **perfil de configuración** que pone el icono de SIAF en la pantalla de inicio y lo abre a pantalla completa:

1. Envíe `SIAF.mobileconfig` al iPad (AirDrop, correo, iCloud Drive) o descárguelo en Safari desde https://omfecumo.github.io/test-123/siaf/SIAF.mobileconfig
2. Ábralo (en Archivos, tóquelo). iPadOS dice «Perfil descargado».
3. **Ajustes** → «Perfil descargado» (arriba) → **Instalar** → código del iPad → **Instalar**. Aparece «No firmado»: es normal, el perfil no está firmado con un certificado.
4. En la pantalla de inicio aparece **SIAF**. Ábralo con conexión la primera vez y espere «✅ Lista sin conexión».

El perfil **solo crea el icono** (no instala certificados, VPN ni restricciones, no permite gestionar el iPad). Se quita en Ajustes → General → VPN y gestión de dispositivos → SIAF → Eliminar perfil. Necesita que la dirección https esté publicada (GitHub Pages). Se genera con `scripts/make-perfil-ipad.py`.

## Sus datos

* Se guardan **solo en ese iPad** (base de datos del navegador, dentro de la app instalada). Nada se envía a Internet ni a GitHub: la dirección solo entrega el programa, igual para todos y vacío.
* La app instalada tiene **su propio almacenamiento, separado de Safari**: lo que registre en la app no aparece si abre la dirección en una pestaña de Safari, y viceversa. Use siempre el icono.
* **Haga respaldos**: Configuración → Respaldo → «Crear respaldo ahora» descarga un ZIP (se guarda en la app Archivos). Si borra la app de la pantalla de inicio, iPadOS borra también sus datos.
* Para pasar datos desde el computador (macOS/Windows o navegador): cree el respaldo ZIP allí, cópielo al iPad (AirDrop, iCloud Drive) y en SIAF del iPad: Configuración → Respaldo → Restaurar.

## Actualizar

Automático: cuando hay una versión nueva publicada, SIAF la descarga en segundo plano al abrirla con conexión y la usa la siguiente vez. Los datos se conservan.

## Cómo está hecho

* `siaf-escritorio/scripts/build-ipad.mjs` genera `docs/` (en la raíz del repositorio) desde el archivo **original** verificado con SHA-256; al original solo se le añaden dos etiquetas en `<head>` (manifiesto e icono de iOS). SIAF ya traía lo demás: `apple-mobile-web-app-*`, `viewport-fit=cover`, zonas seguras y el registro de `siaf-sw.js`.
* `siaf-escritorio/src/ipad/siaf-sw.js`: service worker que guarda **solo los archivos del programa** (nunca datos), abre primero lo guardado y actualiza en segundo plano; la caché lleva la huella de la compilación.
* Iconos `src/ipad/icons/` (generados por `scripts/make-icons.py`): placa a sangre completa, iOS redondea las esquinas.
* Publicación: **GitHub Pages**, carpeta `siaf/` de la rama `master` (copia de `docs/`).

Regenerar y probar: `cd siaf-escritorio && npm run test:ipad`.

### Publicación

GitHub Pages ya publica la rama `master` del repositorio (la página del proyecto MakeCode). SIAF se publica en la carpeta **`siaf/`** de `master`, sin tocar los archivos de MakeCode: https://omfecumo.github.io/test-123/siaf/

Para publicar una versión nueva: `cd siaf-escritorio && npm run test:ipad`, luego copiar el contenido de `docs/` (en la raíz del repositorio) a `siaf/` en `master`, y hacer commit y push. GitHub Pages la publica en 1–2 minutos y los iPad la reciben sola la próxima vez que abran SIAF con conexión.

## Pruebas

`tests/ipad/prueba-ipad.js`, en Chromium emulando un iPad Pro 11 (pantalla, táctil y agente de usuario de Safari en iPad), servido bajo `/test-123/` como en GitHub Pages:

| Prueba | Resultado |
|---|---|
| Manifiesto (standalone, `start_url ./`), icono de iOS y los 4 iconos servidos | ✅ |
| Primer ingreso (PIN 1234 → 2580) | ✅ |
| Service worker activo y aviso «✅ Lista sin conexión»; caché con los 7 archivos | ✅ |
| **Sin conexión y con el servidor apagado**: SIAF abre desde el dispositivo y el PIN 2580 sigue valiendo (datos persistentes) | ✅ |
| Ninguna petición a otros sitios; sin errores de JavaScript | ✅ |

Capturas: `evidencias/capturas/ipad-01-en-linea.png`, `ipad-02-sin-conexion.png`.

**Contra lo publicado** (31-12-2026, `SIAF_IPAD_URL=https://omfecumo.github.io/test-123/siaf/ node tests/ipad/prueba-ipad.js`): las mismas pruebas pasaron en la dirección real de GitHub Pages; `index.html` publicado idéntico al generado (SHA-256 `0eafd7d1…`). Capturas `ipad-publicado-*.png`. GitHub Pages sirve `SIAF.mobileconfig` como `application/octet-stream`: Safari lo descarga y se instala abriéndolo desde Archivos.

**No probado aún en un iPad real con Safari** (el motor WebKit de iPadOS no está disponible en este entorno): falta comprobar «Agregar a inicio», el icono, la apertura sin señal y la cámara para fotos en el dispositivo. Limitaciones conocidas de Safari: no permite elegir una carpeta de respaldo automático (SIAF lo indica y ofrece «Crear respaldo ahora»).
