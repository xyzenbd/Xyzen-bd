// Always loads the latest admin page from the network (no old cached copy)
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).catch(()=>new Response('You are offline. Connect to the internet and open the app again.',{status:503,headers:{'Content-Type':'text/plain'}})));
  }
});

// New order alert (sent by the courier Worker)
self.addEventListener('push',e=>{
  e.waitUntil(self.registration.showNotification('New order - XYZEN.BD',{
    body:'A customer just placed an order. Tap to open.',
    icon:'icon-admin-192.png',
    badge:'icon-admin-192.png'
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{
    for(const c of l){if('focus' in c)return c.focus()}
    return self.clients.openWindow('./');
  }));
});
