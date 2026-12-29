// Nur App-Dateien werden hier zwischengespeichert. Trainingsdaten liegen in IndexedDB und bleiben bei Updates unberührt.
const C='brani-trening-v1';
const FILES=['./','index.html','style.css','app.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('brani-trening-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith((async()=>{
    const c=await caches.open(C);
    const net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r;});
    net.catch(()=>{});
    const hit=await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?await c.match('./'):null);
    if(!hit)return net;
    // Netz zuerst (neue Version kommt automatisch), nach 2,5 s oder offline aus dem Speicher
    return Promise.race([net.then(r=>r.ok?r:hit).catch(()=>hit),new Promise(r=>setTimeout(()=>r(hit),2500))]);
  })());
});
