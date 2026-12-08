# Meri Tuner v0.4.0 — Rosa y crema

Afinador web de guitarra acústica de seis cuerdas para Miss Meri. HTML, CSS y JS sin dependencias. Mantiene la ranita pixel art y el marco retro, ahora con pantalla crema y controles rosa pastel.

## Uso

- Pulsa cualquier nota del clavijero: selecciona esa cuerda en modo guiado y reproduce su referencia WAV de 2,2 segundos. No requiere activar el micrófono. Pulsa nuevamente para repetir; si pulsas otra nota, la anterior se detiene.
- Activa el micrófono, espera que termine la referencia y toca la cuerda al aire. La detección se suspende durante el sonido y 220 ms después para evitar que detecte su propia referencia.
- Sigue las indicaciones de tensar o aflojar; ±5 cents es la zona afinada. Si está a más de 100 cents, comprueba la cuerda antes de ajustar. No fuerces la tensión.
- El diagrama representa un clavijero estándar de tres clavijas por lado, visto de frente con mástil hacia abajo: D3, A2, E2 a la izquierda, G3, B3, E4 a la derecha, de arriba a abajo. Sigue la cuerda real hasta su clavija, porque no todas las guitarras tienen ese diseño.
- Los avisos sonoros de orientación se pueden desactivar independientemente de las referencias. Los WAV son tonos originales sintetizados con armónicos y envolvente de cuerda pulsada, no grabaciones de guitarra.
- En Auto se busca la cuerda estándar más próxima al sonido detectado; si está muy desafinada, usa Guiado. El progreso indica cuerdas confirmadas en esta sesión.

## Ejecutar y actualizar

Abre la carpeta con VS Code y ejecuta index.html con Live Server (localhost). En el celular usa HTTPS. No abras el HTML directamente ni necesitas npm install. Para actualizar GitHub, copia los archivos a la raíz de tu repositorio local conservando `.git`; ejecuta `git status`, `npm test`, `git add .`, `git commit -m "Meri Tuner v0.4.0: paleta pastel y notas con audio directo"`, `git push`. Vercel desplegará si sigue conectado. Cierra y abre la app con internet, recarga y confirma V0.4.0 en el pie. El service worker tiene caché versionada e incluye los seis WAV.

## Archivos

- index.html y css/styles.css: interfaz y paleta.
- js/app.js: controles, audio, micrófono y guía visual.
- js/pitch.js y js/guidance.js: detección y orientación.
- assets/audio/: seis WAV de referencia.
- assets/sprites/ y assets/reference/: recursos pixel art conservados de las versiones previas, reemplazables.
- sw.js y manifest.webmanifest: PWA y caché.
- tests/: pruebas sin dependencias, Node 18+.

## Verificación

`npm test`: 28 pruebas (21 del motor y guía, 6 de frecuencia y amplitud de los WAV, 1 de lógica de interacción con DOM y audio simulados). El navegador de este entorno bloqueó el acceso a localhost; faltan pruebas de reproducción audible, presentación visual y micrófono en un teléfono real. Si el sonido no se oye pero aparece Sonando, comprueba volumen multimedia, salida Bluetooth y modo silencio del dispositivo. Si aparece error de reproducción, comprueba conexión y recarga la página. La aplicación no graba ni envía audio del micrófono.
