const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});try{
for(const width of[390,1440]){
 const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.clock.setFixedTime(new Date('2026-12-11T12:00:00Z'));
 await page.goto(process.env.MADLAB_URL+'#koekken');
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
