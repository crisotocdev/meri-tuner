const CACHE='meri-tuner-v0.2.0';
const FILES=['./','./index.html','./css/styles.css','./js/app.js','./js/pitch.js','./manifest.webmanifest','./assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png','./assets/sprites/frog.png','./assets/sprites/frog-idle.png','./assets/sprites/frog-wave.png','./assets/sprites/frog-heart.png','./assets/sprites/frog-hearts.png','./assets/sprites/up.png','./assets/sprites/down.png','./assets/sprites/heart.png','./assets/sprites/sparkle.png','./assets/sprites/guitar.png','./assets/sprites/notes.png','./assets/sprites/headstock.png','./assets/sprites/mic.png','./assets/sprites/speaker.png','./assets/sprites/info.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('meri-tuner-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request).catch(()=>caches.match('./index.html')));return;
  }
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
});
