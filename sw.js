'use strict';
// Aislar los recursos de otros proyectos alojados bajo el mismo usuario de GitHub Pages.
const prefix='centro-mc:'+self.registration.scope+':';
const version=prefix+'v2';
const files=['index.html','config.js','datos.js','portal.js','administrar.js','instalar.js','iconos.js',
  'catalogo.js','portal.css','movil.css','base.css','tokens.css','panel.css','manifest.webmanifest',
  'assets/jakarta.ttf','assets/frontis-chile.webp','assets/insignia.png','assets/icon-180.png',
  'assets/icon-192.png','assets/icon-512.png','assets/maskable-512.png',
  ...Array.from({length:13},(_,i)=>'assets/original-'+(i+1)+'.jpg')];
const absolute=file=>new URL(file,self.registration.scope).href;
const allowed=new Set(files.map(absolute));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version);
  await cache.addAll(files.map(f=>new Request(absolute(f),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  url.search='';
  const key=url.href===self.registration.scope ? absolute('index.html') : url.href;
  if(!allowed.has(key))return;
  event.respondWith((async()=>{
    const cache=await caches.open(version);
    try{
      const response=await fetch(request,{cache:'no-cache'});
      if(response.ok && !response.redirected)await cache.put(key,response.clone()).catch(()=>{});
      return response;
    }catch(error){
      const local=await cache.match(key);
      if(local)return local;
      throw error;
    }
  })());
});
