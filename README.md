# Meri Tuner v0.5.2 · Vichy Edition
Afinador de guitarra acústica de seis cuerdas, dedicado a Miss Meri. HTML, CSS y JavaScript sin dependencias.

- Abre index.html con Live Server (localhost) o publica con Vercel (Other, sin build, salida `.`).
- Pulsa una nota del clavijero: se selecciona, se ilumina y suena. Después toca la misma cuerda al aire con el micrófono activado. El análisis se pausa durante la referencia y los avisos.
- El micrófono necesita HTTPS o localhost. Los archivos MP3/WAV son sonidos sintetizados de cuerda pulsada, con armónicos audibles en altavoces pequeños. Con el micrófono activo se utiliza el mismo AudioContext para reproducir una cuerda; existe una ruta alternativa de reproducción. Sin micrófono se intenta MP3, WAV y finalmente síntesis. Los avisos son independientes de las referencias.
- Si no oyes nada: comprueba el volumen multimedia, Bluetooth, modo silencio de iOS y abre el enlace directamente en el navegador. Prueba primero con el micrófono apagado. Si hay un error visible, anótalo. La salida física del teléfono no puede comprobarse automáticamente.
- `npm test` ejecuta las pruebas sin instalar dependencias. La caché PWA cambia de versión; si se ve una versión antigua, cierra y abre la aplicación o recarga el enlace. Debe aparecer v0.5.2 en el pie.
- Los sprites originales se conservan en assets para poder reemplazarlos con Aseprite. El diagrama representa un clavijero habitual 3+3, no todos los modelos de guitarra.

- v0.5.1: ilustración de My Melody tocando guitarra y Cris con bandana azul en el encabezado. Se conserva la versión original en `assets/reference/meri-cris-original.png` y el sprite transparente en `assets/sprites/meri-cris.png`. Sin cambios funcionales en el motor de afinación ni en el audio.

- v0.5.2: recuadro vichy rosa y blanco tras Meri y Cris; clavijero 3+3 redibujado y botones alineados con los ejes. Se conserva la lógica de audio y afinación.
