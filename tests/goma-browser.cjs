const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
(async()=>{
 let server;let localURL=process.env.MADLAB_URL;
 if(!localURL){const root=path.resolve(__dirname,'..');server=http.createServer(async(req,res)=>{try{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(file===root)file=path.join(root,'index.html');if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}const body=await fs.readFile(file);res.setHeader('content-type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.webmanifest')?'application/manifest+json':'text/html');res.end(body);}catch{res.writeHead(404);res.end();}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));localURL='http://127.0.0.1:'+server.address().port+'/';}
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{for(const width of[390,1440]){
  const context=await browser.newContext({viewport:{width,height:950}}),page=await context.newPage(),errors=[],outside=[],url=localURL;
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).origin!==new URL(url).origin)outside.push(r.url());});
  await page.goto(url+'#ugeforslag');await page.locator('a[href="#kogebog"]').waitFor();
  assert.equal(await page.locator('[data-goma-refresh]').count(),0);
  await page.evaluate(async()=>{const {runtimeGomaFixture}=await import('./tests/fixtures/runtime-goma.js');const today=new Date().toISOString().slice(0,10);localStorage.setItem('madlab.household',JSON.stringify(runtimeGomaFixture(today).state));});
  await page.reload();await page.locator('[data-goma] summary').click();
  assert.equal(await page.locator('[data-goma-refresh]').count(),0);
  await page.locator('[data-goma-enable]').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('madlab.household')).goma.enabled);
  await page.locator('[data-goma] summary').click();const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')));
  await page.locator('[data-goma-refresh]').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('madlab.household')).goma.batches.length===1);
  await page.locator('[name=count]').fill('1');await page.locator('[name=joint]').check();await page.getByRole('button',{name:'Beregn forslag',exact:true}).click();await page.locator('[data-week-results]').waitFor();
  assert.ok(await page.locator('[data-week-results] article').count()>0);assert.ok(await page.locator('[data-week-results] article').count()<=3);
  const planned=await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')));assert.deepEqual(planned.lots,before.lots);assert.deepEqual(planned.plan,before.plan);assert.deepEqual(planned.priceBook,before.priceBook);
  await page.locator('[data-week-use]').first().click();await page.locator('[data-week-confirm]').click();await page.waitForURL(/#madplan/);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')));assert.ok(saved.plan.weekly.joint.details.some(d=>d.source.startsWith('synthetic:')));assert.deepEqual(saved.lots,before.lots);
  await page.goto(url+'#indkoeb');await page.locator('[data-joint-shopping]').waitFor();assert.equal(await page.locator('nav').first().locator('a').count(),3);
  await page.goto(url+'#ugeforslag');await page.locator('[name=goma-indicative]').check();await page.getByRole('button',{name:'Beregn forslag',exact:true}).click();await page.locator('[data-goma-results]').waitFor();assert.equal(await page.locator('[data-goma-results] [data-week-confirm]').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.MADLAB_SCREENSHOTS)await page.screenshot({path:process.env.MADLAB_SCREENSHOTS+'/goma-'+width+'.png',fullPage:true});
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);await context.setOffline(true);await page.reload();await page.locator('#weekly-request').waitFor();
  const offline=await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')));assert.deepEqual(offline.goma,saved.goma);assert.deepEqual(offline.lots,before.lots);
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);await context.close();console.log('126 mock refresh, actual joint confirmation/shopping, indicative boundary, 3 tabs, offline/PWA, no external request passed '+width);
 }}finally{await browser.close();if(server)await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
