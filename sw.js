const CACHE='meri-tuner-v0.5.1';
const FILES=['./','./index.html','./css/styles.css?v=0.5.1','./js/app.js?v=0.5.1','./js/pitch.js?v=0.5.1','./js/guidance.js?v=0.5.1','./manifest.webmanifest','./assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png','./assets/sprites/meri-cris.png','./assets/sprites/frog.png','./assets/sprites/frog-idle.png','./assets/sprites/frog-wave.png','./assets/sprites/frog-heart.png','./assets/sprites/frog-hearts.png','./assets/sprites/up.png','./assets/sprites/down.png','./assets/sprites/heart.png','./assets/sprites/sparkle.png','./assets/sprites/guitar.png','./assets/sprites/notes.png','./assets/sprites/headstock.png','./assets/sprites/mic.png','./assets/sprites/speaker.png','./assets/sprites/info.png',...['E2','A2','D3','G3','B3','E4'].flatMap(n=>['mp3','wav'].map(ext=>`./assets/audio/${n}.${ext}?v=0.5.1`))];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('meri-tuner-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request).catch(()=>caches.match('./index.html')));return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(event.request);
    if(!cached)return fetch(event.request);
    const range=event.request.headers.get('range');
    if(!range)return cached;
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(!match)return fetch(event.request);
    const data=await cached.arrayBuffer(),size=data.byteLength;
    const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
    const end=match[1]&&match[2]?Math.min(Number(match[2]),size-1):size-1;
    if(start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});
    return new Response(data.slice(start,end+1),{status:206,headers:{'Content-Type':cached.headers.get('Content-Type')||'audio/wav','Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
  })());
});
