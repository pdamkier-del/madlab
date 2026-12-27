const cacheName = 'madlab-shell-v4';
const shell = ['./src/start-stock.js','./src/goma-planning.js','./src/goma-adapter.js','./src/goma-refresh-policy.js','./src/goma-catalog-bridge.js','./src/goma-evidence.js','./src/goma-runner.js','./src/goma-ui.js','./src/joint-basket.js','./src/walking.js','./src/walking-ui.js','./','./index.html','./style.css','./manifest.webmanifest','./assets/rigatoni.webp',
  './assets/icon-180.png','./assets/icon-192.png','./assets/icon-512.png','./src/recipe-batch-contract.js','./src/recipe-batch.js','./src/recipe-batch-core.js','./src/recipe-batch-release.js','./src/recipe-eligibility.js','./src/recipe-batch-data.js','./src/recipe-batch-ui.js','./src/recipe-engine.js','./src/recipe-validator.js','./src/recurring.js','./src/catalog.js','./src/catalog-data.js','./src/legacy-catalog.js','./src/contracts.js','./src/inventory.js','./src/backup.js','./src/sync.js','./src/auth.js','./src/auth-ui.js','./src/ui.js','./src/pwa.js','./src/pricing-ui.js','./src/pricing.js',
  './src/private-recipes.js','./src/weekly-ui.js','./src/purchase-needs.js','./src/household.js','./src/domain.js','./src/data.js','./src/storage.js','./src/shopping.js','./src/research.js','./src/ingredients.js','./src/nutrition.js','./src/week-planner.js','./src/week-plan-validator.js','./src/week-planning-contract.js','./src/week-planning-adapter.js','./src/week-candidate-search.js','./src/recipe-household-helpers.js','./src/recipe-seasons.js','./src/recipe-editor-ui.js','./src/nutrition-reference.js','./src/nutrition-reference-data.js','./src/nutrition-ui.js','./src/recipe-nutrition-presets.js'];
const assetURLs = new Set(shell.map(path=>new URL(path,self.registration.scope).href));
const entryURLs = new Set(['./','./index.html'].map(path=>new URL(path,self.registration.scope).href));

self.addEventListener('install',event=>{
  // Failed installation leaves the old active worker available.
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell)));
});
self.addEventListener('message',event=>{
  if (event.data?.type==='APPLY_UPDATE') self.skipWaiting();
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys
    .filter(key=>key.startsWith('madlab-shell-') && key!==cacheName).map(key=>caches.delete(key)))));
});
self.addEventListener('fetch',event=>{
  if (event.request.method!=='GET') return;
  const url = new URL(event.request.url);
  url.hash = ''; // Hash routes are the same cached entry document, including on offline reload.
  // API/auth/export/version requests pass through; no private responses enter this cache.
  if (!assetURLs.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(async cache=>{
    const cached=await cache.match(event.request);
    if (cached) return cached;
    try {return await fetch(event.request);}
    catch {return entryURLs.has(url.href) ? (await cache.match('./')) ?? Response.error() : Response.error();}
  }));
});
