# Meri Tuner v0.3

Afinador web para guitarra acústica. Hecho con HTML5, CSS3 y JavaScript Vanilla, sin dependencias externas. Diseño retro inspirado en una consola portátil, con sprites pixel art y mascota ranita.

## Ejecutar en tu PC (Windows)

1. Abre esta carpeta en Visual Studio Code (Archivo > Abrir carpeta).
2. Instala la extensión Live Server (Ritwick Dey), si aún no la tienes.
3. Abre `index.html`, clic derecho > Open with Live Server. Usa la dirección localhost o 127.0.0.1 que aparece en tu navegador.
4. Pulsa Activar micrófono y concede permiso. Toca una cuerda al aire, una a la vez. No necesitas npm install ni compilar.

Alternativa si tienes Python: desde la terminal de esta carpeta, ejecuta `python -m http.server 8000` y abre http://localhost:8000.
No abras index.html haciendo doble clic: los módulos JS y el micrófono necesitan un entorno apropiado. El micrófono requiere HTTPS o localhost; la dirección IP local del PC abierta desde el teléfono por HTTP no suele permitirlo.

## Estructura

- `index.html`: estructura y textos.
- `css/styles.css`: paleta, diseño responsive y animaciones.
- `js/app.js`: botones, micrófono, generación de tonos y estados de interfaz.
- `js/pitch.js`: detección de frecuencia mediante YIN simplificado, notas y cents.
- `assets/sprites/`: PNG individuales para la interfaz y referencias; reemplázalos conservando nombres.
- `assets/reference/`: las cuatro imágenes originales generadas, para redibujar o recortar en Aseprite.
- `assets/icon-192.png` y `icon-512.png`: iconos PWA de la ranita.
- `manifest.webmanifest`: metadatos de instalación PWA.
- `sw.js`: caché offline tras la primera carga correcta en HTTPS. No se registra en localhost para facilitar el desarrollo. Cuando publiques cambios, incrementa la versión de `CACHE` en `sw.js`.
- `tests/pitch.test.js`: pruebas del motor, sin dependencias.

## Pruebas

Con Node.js 18 o superior, ejecuta `npm test` desde esta carpeta. No requiere instalar paquetes. Se incluyen 14 pruebas de tonos sintéticos (44.1 y 48 kHz), armónicos, ruido, silencio y desviación en cents. No sustituyen las pruebas con una guitarra real.

## Publicar en Vercel

Crea un repositorio GitHub vacío y sube los archivos desde la raíz del proyecto:

```bash
git init
git add .
git commit -m "Primera version de Meri Tuner"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/meri-tuner.git
git push -u origin main
```

Reemplaza TU-USUARIO por tu usuario. En Vercel, crea un proyecto importando el repositorio. Framework Preset: Other. No necesita comando de build ni carpeta dist; deja la configuración de compilación por defecto o sin comando, con la raíz del proyecto como salida estática si se requiere. Deploy. Abre la URL HTTPS generada desde el teléfono y concede permiso del micrófono.

## PWA

En navegadores compatibles, usa el menú para instalar o añadir a pantalla de inicio. En Safari de iPhone, Compartir > Añadir a pantalla de inicio. Requiere una primera carga online para almacenar los recursos. La instalación, el acceso al micrófono y el modo offline deben verificarse en el dispositivo final.

## Criterios de v0.3

- Afinación estándar E2 A2 D3 G3 B3 E4, A4 = 440 Hz.
- Auto identifica la cuerda estándar más cercana a la frecuencia detectada; si la guitarra está muy desafinada, usa el modo manual.
- Manual elige la cuerda objetivo; el indicador muestra nota real y diferencia.
- ±5 cents se considera afinado. Tres lecturas consecutivas dentro del margen marcan la cuerda con un check. El check indica que estuvo afinada en la sesión, no que siga afinada necesariamente. Si al volver a tocarla el sistema detecta de forma estable una desviación moderada, retira el check.
- El tono de referencia es sintetizado, no una grabación de guitarra. La escucha se pausa brevemente durante la reproducción para evitar auto detección.
- Sin grabaciones, transmisión de audio ni backend.

## Próximos pasos

Validar con guitarra acústica real, ruido ambiental y móvil de Miss Meri. Ajustar sensibilidad, estabilidad y rango. Reemplazar los sprites provisionales por los propios en Aseprite, ajustar paleta y tipografía pixel art. Luego considerar afinaciones alternativas y refinamientos de PWA.

## Cambios v0.2

Carcasa retro hecha en CSS, pantalla LCD funcional, guitarra acústica, iconos, ranita que cambia de pose según el estado y seis botones de cuerda. Los bocetos de pantallas y controles con texto fijo se guardan como referencia; el texto y el indicador real son HTML/CSS. No se modificó `js/pitch.js`.

## Novedades v0.3 — Afinación guiada

- El modo inicial es guiado/manual, con la sexta cuerda seleccionada. Puedes cambiar a automático.
- Indicaciones grandes: tensar, aflojar, confirmar, afinada o comprobar cuerda si supera 100 cents de desviación.
- Progreso, siguiente cuerda y reinicio; no es necesario detener el micrófono.
- Avisos sonoros ascendentes, descendentes y de éxito, con interruptor y ejemplos. La captura se ignora durante el aviso y un pequeño margen posterior; los avisos no se repiten continuamente.
- `js/guidance.js` contiene los umbrales y las melodías. Son sonidos originales sintetizados con Web Audio API.
- Para actualizar el proyecto publicado, copia el contenido de esta carpeta encima de la carpeta local existente (no borres `.git`), ejecuta `git add .`, `git commit -m "Afinacion guiada v0.3"` y `git push`. No necesitas crear otro proyecto en Vercel. Si el celular sigue mostrando v0.2, cierra y vuelve a abrir la app con conexión y recarga.

## v0.3.1 — Referencias visuales y sonoras

- Comparación de nota real y objetivo, cinco notas cromáticas cercanas y escala de −50 a +50 cents con instrucciones en texto. La zona central es ±5 cents.
- Seis referencias de audio independientes, ordenadas desde la cuerda 6 (gruesa) a la 1 (fina). El botón de repetición reproduce la referencia cada 2,6 s; se pausa el análisis mientras está activo. Detén la repetición para afinar con el micrófono.
- 21 pruebas automatizadas. Actualiza el repositorio existente copiando estos archivos sin eliminar `.git`; luego `git add .`, `git commit -m "Afinacion guiada y referencias v0.3.1"`, `git push`.
