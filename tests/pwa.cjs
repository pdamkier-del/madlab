const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const previousRef=process.env.MADLAB_PREVIOUS_REF;
if(previousRef&&!['a91617eeb14c43726799fd6d948113148367c373','d637343a9bccb20043d65f83f628e2fff760c3fb'].includes(previousRef))throw Error('Upgrade baseline must be pinned deployed source');
const root=path.resolve(__dirname,'..');
let revision='v4',broken=false;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    if (!url.pathname.startsWith('/madlab/')) {res.writeHead(404).end();return;}
    if (url.pathname==='/madlab/api/private') {res.writeHead(200,{'content-type':'application/json'}).end('{"fixture":"private-synthetic"}');return;}
    const relative=decodeURIComponent(url.pathname.slice('/madlab/'.length)) || 'index.html';
    const filename=path.resolve(root,relative);
    if (!filename.startsWith(root+path.sep) || (broken && relative==='assets/icon-512.png')) {res.writeHead(404).end();return;}
    let data=previousRef&&revision==='v4'?execFileSync('git',['show',previousRef+':'+relative],{cwd:root,maxBuffer:5000000}):await fs.readFile(filename);
    if (relative==='sw.js') data=Buffer.from(data.toString().replace('madlab-shell-v4','madlab-shell-'+revision));
    res.writeHead(200,{'Content-Type':mime[path.extname(filename)]??'application/octet-stream','Cache-Control':'no-store'});res.end(data);
  } catch {res.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url=`http://127.0.0.1:${server.address().port}/madlab/`;
  const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--no-sandbox']});
  try {
    const context=await browser.newContext({viewport:{width:390,height:844}});
    const page=await context.newPage();
    await page.goto(url);await page.getByRole('heading',{name:'Ugeplan',exact:true}).waitFor();
    const manifest=await page.evaluate(async()=>{
      const link=document.querySelector('link[rel=manifest]');return {href:link.href,data:await (await fetch(link.href)).json()};
    });
    assert.equal(new URL(manifest.data.start_url,manifest.href).href,url+'#i-dag');
    assert.equal(new URL(manifest.data.scope,manifest.href).href,url);
    for (const icon of manifest.data.icons) {
      const size=await page.evaluate(src=>new Promise((resolve,reject)=>{
        const im=new Image();im.onload=()=>resolve(im.naturalWidth);im.onerror=reject;im.src=src;
      }),new URL(icon.src,manifest.href).href);
      assert.equal(icon.sizes,`${size}x${size}`);
    }
    assert(manifest.data.icons.some(i=>i.purpose.includes('maskable')));
    const cdp=await context.newCDPSession(page);await cdp.send('Page.enable');
    const parsedManifest=await cdp.send('Page.getAppManifest');assert.deepEqual(parsedManifest.errors,[]);
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await page.reload();
    await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
    await page.evaluate(async()=>{const {blank}=await import('./src/storage.js');const s=blank();s.notes='synthetic-preserved';
      s.lots=[{id:'preserved-lot',item:'pasta',quantity:123,zone:'skab',acquired:'2026-12-08',useBy:''}];
      localStorage.setItem('madlab.household',JSON.stringify(s));});
    const original=await page.evaluate(()=>localStorage.getItem('madlab.household'));
    await page.evaluate(()=>fetch('./api/private'));
    assert.equal(await page.evaluate(async()=>{
      for (const key of await caches.keys()) for (const request of await (await caches.open(key)).keys())
        if (request.url.includes('/api/')) return true;return false;
    }),false);
    await context.setOffline(true);await page.reload();
    await page.getByRole('heading',{name:'Ugeplan',exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>fetch('./api/private').then(()=>true,()=>false)),false);
    assert.equal(await page.evaluate(()=>localStorage.getItem('madlab.household')),original);
    await page.goto(url+'#husstand');await page.reload();
    await page.getByRole('heading',{name:'Husstand',exact:true}).waitFor();
    await page.goto(url+'#i-dag');
    await context.setOffline(false);
    revision='v4-broken';broken=true;
    await page.evaluate(async()=>{
      const reg=await navigator.serviceWorker.getRegistration();
      await Promise.race([new Promise(async resolve=>{
        reg.addEventListener('updatefound',()=>{const worker=reg.installing;
          worker.addEventListener('statechange',()=>{if(worker.state==='redundant')resolve();});},{once:true});
        await reg.update();
      }),new Promise((_,reject)=>setTimeout(()=>reject(Error('Failed install did not reject')),15000))]);
    });
    assert.equal(await page.evaluate(()=>localStorage.getItem('madlab.household')),original);
    await context.setOffline(true);await page.reload();await page.getByRole('heading',{name:'Ugeplan',exact:true}).waitFor();await context.setOffline(false);
    const second=await context.newPage();await second.goto(url+'#husstand');
    await second.locator('#settings [name=notes]').fill('unsaved-form');
    revision='v4-next';broken=false;
    await page.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});
    await page.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration()).waiting!==null);
    await page.getByRole('button',{name:'Opdatér appen'}).waitFor();
    await Promise.all([page.waitForNavigation({waitUntil:'load'}),page.getByRole('button',{name:'Opdatér appen'}).click()]);
    await page.waitForFunction(async()=>!(await navigator.serviceWorker.getRegistration()).waiting);
    await page.getByRole('heading',{name:'Ugeplan',exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('madlab.household')),original);
    assert.equal(await second.locator('#settings [name=notes]').inputValue(),'unsaved-form');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    if(previousRef){await context.setOffline(true);await page.reload();await page.getByRole('heading',{name:'Ugeplan',exact:true}).waitFor();assert.equal(await page.evaluate(async()=>typeof(await import('./src/recipe-engine.js')).materializeInputs),'function');assert.equal(await page.evaluate(async()=>typeof(await import('./src/pricing.js')).manualPack),'function');assert.equal(await page.evaluate(async()=>typeof(await import('./src/pricing-ui.js')).renderPriceBook),'function');assert.equal(await page.evaluate(async()=>typeof(await import('./src/nutrition-reference.js')).estimateReferenceNutrition),'function');assert.equal(await page.evaluate(async()=>(await import('./src/recipe-eligibility.js')).eligibleBatchIds.length),3);assert.equal(await page.evaluate(async()=>typeof(await import('./src/week-planner.js')).planWeek),'function');assert.equal(await page.evaluate(async()=>(await import('./src/recipe-batch.js')).recipeBatch.templates.length),40);assert.equal(await page.evaluate(()=>localStorage.getItem('madlab.household')),original);console.log('Pinned deployed '+previousRef.slice(0,7)+' -> batch candidate upgrade and new modules offline passed');}
    await context.close();console.log('PWA project path, icons, offline, private-cache exclusion, failed install and two-tab update preservation passed');
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});
