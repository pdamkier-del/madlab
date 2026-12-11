const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});try{
for(const width of[390,1440]){
 const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.clock.setFixedTime(new Date('2026-12-11T12:00:00Z'));
 await page.goto(process.env.MADLAB_URL+'#koekken');
 const seed=async lots=>{await page.evaluate(async lots=>{const{blank,parseBackup}=await import('./src/storage.js');const s=blank();s.lots=lots.map(l=>({id:l.id,item:'ing-gulerod',quantity:100,acquired:'',useBy:'',...l}));s.shopping.statuses['ing-gulerod']='På lager';parseBackup(JSON.stringify(s));localStorage.setItem('madlab.household',JSON.stringify(s));},lots);await page.reload();};
 const filter=async(season,zone)=>{const f=page.locator('#kitchen-search');await f.locator('[name=season]').selectOption(season);await f.locator('[name=zone]').selectOption(zone);await f.getByRole('button').click();};
 const quick=()=>page.locator('section').filter({has:page.getByRole('heading',{name:'Hurtig lagerstatus',exact:true})}).locator('.item');
 for(const mixed of[false,true]){
  await seed([{id:'frozen',zone:'frys',phase:'frozen'},...(mixed?[{id:'fresh',zone:'køl',phase:'original'}]:[])]);
  const saved=await page.evaluate(()=>localStorage.getItem('madlab.household'));
  await filter('documented','frys');assert.equal(await quick().count(),0,'explicit status cannot bypass frozen joint season/zone predicate');assert.equal(await page.getByRole('button',{name:'Ret parti',exact:true}).count(),0);
  await filter('documented','køl');assert.equal(await quick().count(),mixed?1:0);assert.equal(await page.getByRole('button',{name:'Ret parti',exact:true}).count(),mixed?1:0);
  await filter('unknown','frys');assert.equal(await quick().count(),1);assert.equal(await page.getByRole('button',{name:'Ret parti',exact:true}).count(),1);
  assert.equal(await page.evaluate(()=>localStorage.getItem('madlab.household')),saved);
 }
 await seed([]);const statusOnly=await page.evaluate(()=>localStorage.getItem('madlab.household'));
 await filter('documented','');assert.equal(await quick().count(),0);
 await filter('unknown','');assert.equal(await quick().count(),1);assert.match(await quick().innerText(),/faktisk form og opbevaring ukendt/);
 await filter('','køl');assert.equal(await quick().count(),0,'status only cannot imply a storage zone');
 assert.equal(await page.evaluate(()=>localStorage.getItem('madlab.household')),statusOnly);
 await page.evaluate(async()=>{const {blank,parseBackup}=await import('./src/storage.js');const s=blank();s.lots=[{id:'fresh-carrot',item:'ing-gulerod',quantity:100,zone:'køl',phase:'original'},{id:'frozen-carrot',item:'ing-gulerod',quantity:100,zone:'frys',phase:'frozen'},{id:'unknown-orange',item:'ing-appelsin',quantity:100,zone:'køl'}];for(const l of s.lots){l.acquired='';l.useBy='';}parseBackup(JSON.stringify(s));localStorage.setItem('madlab.household',JSON.stringify(s));});await page.reload();
 const before=await page.evaluate(()=>localStorage.getItem('madlab.household'));
 assert.deepEqual(await page.getByRole('navigation',{name:'Hovedmenu'}).getByRole('link').allTextContents(),['Indkøb','Mit køkken','Ugeplan']);
 await page.locator('#season-calendar > summary').click();
 const initial=await page.locator('#season-calendar > summary').textContent();
 await page.getByRole('button',{name:'Næste måned',exact:true}).click();
 assert.match(await page.locator('#season-calendar > summary').textContent(),/januar 2027/);
 assert.notEqual(await page.locator('#season-calendar > summary').textContent(),initial);
 await page.getByRole('button',{name:'Forrige måned',exact:true}).click();assert.equal(await page.locator('#season-calendar > summary').textContent(),initial);
 await page.getByRole('button',{name:'I dag',exact:true}).click();
 const form=page.locator('#kitchen-search');await form.locator('[name=season]').selectOption('documented');await form.getByRole('button').click();
 assert.equal(await form.locator('[name=season]').inputValue(),'documented');
 assert.equal(await page.getByRole('button',{name:'Ret parti',exact:true}).count(),1);
 await form.locator('[name=season]').selectOption('unknown');await form.getByRole('button').click();assert.equal(await page.getByRole('button',{name:'Ret parti',exact:true}).count(),2);
 await form.locator('[name=zone]').selectOption('frys');await form.getByRole('button').click();assert.equal(await page.getByRole('button',{name:'Ret parti',exact:true}).count(),1);
 await page.locator('#season-calendar > summary').click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.equal(await page.evaluate(()=>localStorage.getItem('madlab.household')),before);
 await page.evaluate(()=>navigator.serviceWorker.ready);await context.setOffline(true);await page.reload();await page.locator('#season-calendar').waitFor();await page.locator('#season-calendar > summary').click();await page.getByRole('button',{name:'Næste måned',exact:true}).click();
 assert.deepEqual(errors,[]);await context.close();console.log('season calendar mobile/desktop navigation, filters, unchanged persistence and offline passed: '+width);
}
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
