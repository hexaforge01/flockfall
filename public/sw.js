// The server prefixes a content-based version and the public asset list.
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(version);
    await cache.addAll(files.map(path=>new Request(path,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    await self.clients.claim();
    for(const key of await caches.keys()) {
      if(key.startsWith('flockfall-') && key!==version) await caches.delete(key);
    }
  })());
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  const path=url.pathname==='/'?'/index.html':url.pathname;
  if(event.request.method!=='GET'||url.origin!==self.location.origin||!files.includes(path)) return;
  event.respondWith((async()=>{
    // Let an online navigation discover the latest release. Match startup
    // never depends on the connection when the tab is already open.
    if(event.request.mode==='navigate' && self.navigator.onLine) {
      try {
        const response=await fetch(event.request,{signal:AbortSignal.timeout(3500)});
        if(response.ok) return response;
      } catch {}
    }
    const cache=await caches.open(version);
    return (await cache.match(path)) || fetch(event.request);
  })());
});
