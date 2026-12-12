// Always loads the latest admin page from the network (no old cached copy)
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).catch(()=>new Response('You are offline. Connect to the internet and open the app again.',{status:503,headers:{'Content-Type':'text/plain'}})));
  }
});
