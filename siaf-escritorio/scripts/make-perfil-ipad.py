#!/usr/bin/env python3
"""Genera SIAF.mobileconfig: perfil de configuración de iPadOS/iOS con un «Web Clip» que pone el icono de SIAF en la
pantalla de inicio y abre https://omfecumo.github.io/test-123/siaf/ a pantalla completa, como una app.
No instala certificados, VPN, restricciones ni gestión del dispositivo: solo el icono. Sin firma (iPadOS muestra «No firmado»).
Se quita en Ajustes → General → VPN y gestión de dispositivos → SIAF → Eliminar perfil.
Uso: python3 scripts/make-perfil-ipad.py   → src/ipad/SIAF.mobileconfig y ../docs/SIAF.mobileconfig
"""
import plistlib, uuid
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
URL = 'https://omfecumo.github.io/test-123/siaf/'  # publicado desde la carpeta siaf/ de master
# identificadores fijos: reinstalar el perfil reemplaza el anterior en vez de duplicar el icono
UUID_PERFIL = str(uuid.uuid5(uuid.NAMESPACE_URL, 'https://omfecumo.github.io/test-123/#perfil')).upper()
UUID_CLIP = str(uuid.uuid5(uuid.NAMESPACE_URL, 'https://omfecumo.github.io/test-123/#webclip')).upper()
icono = (RAIZ / 'src' / 'ipad' / 'icons' / 'apple-touch-icon.png').read_bytes()

perfil = {
    'PayloadType': 'Configuration', 'PayloadVersion': 1,
    'PayloadIdentifier': 'co.siaf.ipad.perfil', 'PayloadUUID': UUID_PERFIL,
    'PayloadDisplayName': 'SIAF', 'PayloadOrganization': 'SIAF',
    'PayloadDescription': 'Agrega el icono de SIAF (Sistema Integral de Administración de Finca) a la pantalla de inicio. '
                          'Solo crea el acceso: no instala certificados ni cambia ajustes. Sus datos quedan en este dispositivo.',
    'PayloadRemovalDisallowed': False,
    'PayloadContent': [{
        'PayloadType': 'com.apple.webClip.managed', 'PayloadVersion': 1,
        'PayloadIdentifier': 'co.siaf.ipad.webclip', 'PayloadUUID': UUID_CLIP,
        'PayloadDisplayName': 'Icono de SIAF',
        'Label': 'SIAF', 'URL': URL, 'Icon': icono,
        'FullScreen': True, 'IsRemovable': True, 'Precomposed': True, 'IgnoreManifestScope': False,
    }],
}
datos = plistlib.dumps(perfil, fmt=plistlib.FMT_XML)
for destino in (RAIZ / 'src' / 'ipad' / 'SIAF.mobileconfig', RAIZ.parent / 'docs' / 'SIAF.mobileconfig'):
    destino.write_bytes(datos)
    print('✔', destino)
