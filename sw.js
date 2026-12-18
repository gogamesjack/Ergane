const CACHE='ergane-shell-v6';
const SHELL=['./index.html','./editor.html','./theme.css','./studio.css','./ergane.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ergane-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
  const url=new URL(e.request.url),known=SHELL.some(path=>new URL(path,self.location.href).pathname===url.pathname);
  if(!known&&e.request.mode!=='navigate')return;
  const key=e.request.mode==='navigate'?new URL(url.pathname.endsWith('/editor.html')?'./editor.html':'./index.html',self.location.href).href:e.request;
  e.respondWith(fetch(e.request).then(response=>{if(response.ok){const copy=response.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(key,copy)))}return response}).catch(()=>caches.match(key).then(r=>r||Response.error())));
});
