// Przy zmianie plików aplikacji podnieś numer wersji.
const V='klaser-2',F=["./", "local.js", "qrcode.js", "jsQR.js", "manifest.webmanifest", "icon-192.png", "icon-180.png", "baloo-2-latin-800-normal.woff2", "baloo-2-latin-ext-800-normal.woff2", "nunito-latin-700-normal.woff2", "nunito-latin-800-normal.woff2", "nunito-latin-900-normal.woff2", "nunito-latin-ext-700-normal.woff2", "nunito-latin-ext-800-normal.woff2", "nunito-latin-ext-900-normal.woff2"];
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(caches.open(V).then(async c=>{const k=e.request.mode==='navigate'?'./':e.request;try{const r=await fetch(e.request.url,{cache:'no-cache'});if(r.ok)c.put(k,r.clone());return r}catch(x){return(await c.match(k))||Response.error()}}))});
