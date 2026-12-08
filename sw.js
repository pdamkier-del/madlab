const cacheName = 'madlab-shell-v3';
const shell = ['./','./index.html','./style.css','./assets/rigatoni.webp','./src/ui.js','./src/domain.js','./src/data.js','./src/storage.js','./src/shopping.js','./src/research.js','./src/ingredients.js','./src/nutrition.js'];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell)));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys
    .filter(key=>key.startsWith('madlab-shell-') && key!==cacheName).map(key=>caches.delete(key)))));
});
self.addEventListener('fetch',event=>{
  const url = new URL(event.request.url);
  if (event.request.method!=='GET' || url.origin!==self.location.origin) return;
  event.respondWith(fetch(event.request).catch(async()=>{
    const cache = await caches.open(cacheName);
    return await cache.match(event.request) ?? (event.request.mode==='navigate' ? await cache.match('./') : null) ?? Response.error();
  }));
});
