const {reveal}=require('./disclosure-helper.cjs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--no-sandbox']});
try{for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
const context=await browser.newContext({viewport,acceptDownloads:true});const page=await context.newPage();const errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
const url=process.env.MADLAB_URL??'http://localhost:3000/';await page.goto(url);
await page.getByRole('heading',{name:'Ugeplan',exact:true}).waitFor();
assert.deepEqual(await page.getByRole('navigation',{name:'Hovedmenu'}).getByRole('link').allTextContents(),['Indkøb','Mit køkken','Ugeplan']);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
if(viewport.width===390) assert.equal(await page.locator('nav').evaluate(n=>getComputedStyle(n).position),'fixed');
await reveal(page.locator('#manual-week'));await page.locator('#slot-count').getByRole('button').click();
for(const [i,n]of [2,3,4,2].entries())await page.getByLabel('Portioner '+(i+1),{exact:true}).fill(String(n));
await page.getByRole('button',{name:'Se samlet indkøbsbehov'}).click();await page.getByRole('heading',{name:'4 retter · 11 portioner'}).waitFor();
assert.equal(await page.evaluate(()=>localStorage.getItem('madlab.household')),null);
await page.getByRole('button',{name:'Bekræft ugeplan'}).click();await page.locator('[data-meal]').first().waitFor();
assert.equal(await page.locator('[data-meal]').count(),4);
const materialized=await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')).plan.meals);assert.ok(materialized.every(m=>m.materializationVersion===1&&m.baseIdentity===m.id&&Array.isArray(m.inputs)&&m.inputs.length>0));assert.deepEqual(materialized.map(m=>m.portions),[2,3,4,2]);

assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')).lots.length),0);
// Shortage leaves both inventory and completion unchanged.
await page.getByRole('link',{name:'Retten er lavet',exact:true}).first().click();await page.getByRole('button',{name:'Bekræft faktisk tilberedning'}).click();await page.getByText(/Der mangler registrerede råvarer/).waitFor();
assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')).history.length),0);
await page.getByRole('link',{name:'Indkøb',exact:true}).click();
await page.locator('[data-purchase]').first().waitFor();
for(const checkbox of await page.locator('[data-purchase]').all()) {await checkbox.check();await page.waitForFunction(()=>![...document.querySelectorAll('[data-purchase]')].some(e=>e.disabled));}
await page.getByRole('button',{name:'Bekræft valgte køb'}).click();await page.waitForFunction(()=>![...document.querySelectorAll('main input,main button')].some(e=>e.disabled));await page.getByText('Varerne er lagt på lager.',{exact:true}).waitFor();
await page.getByRole('link',{name:'Ugeplan',exact:true}).click();
await page.getByRole('link',{name:'Retten er lavet',exact:true}).first().click();
await page.getByLabel('Rigatoni (g)',{exact:true}).fill('100');
await page.getByRole('button',{name:'Bekræft faktisk tilberedning'}).click();await page.getByText('Måltidet er registreret, og lageret er opdateret.').waitFor();assert.equal(await page.locator('[data-meal]').count(),3);
await page.getByText('Historik',{exact:true}).click();await page.getByRole('button',{name:'Fortryd tilberedning',exact:true}).click();await page.getByText('Tilberedningen er fortrudt med en modpostering.').waitFor();assert.equal(await page.locator('[data-meal]').count(),4);
await reveal(page.locator('[data-meal] .meal-options').first());await page.getByRole('button',{name:'Fjern uden tilberedning'}).first().click();await page.getByText('Retten er fjernet uden forbrug.').waitFor();assert.equal(await page.locator('[data-meal]').count(),3);
// New snapshot backup retains plan, skipped/completed history and manual notes.
await page.getByRole('link',{name:'Data og indstillinger'}).click();const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')));
const download=page.waitForEvent('download');await page.getByRole('button',{name:'Hent sikkerhedskopi'}).click();const file=await download;
await page.getByLabel('JSON-fil').setInputFiles(await file.path());await page.getByRole('button',{name:'Indlæs sikkerhedskopi'}).click();await page.getByText('Husholdningsdata er gendannet.').waitFor();
const restored=await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')));assert.deepEqual(restored.plan,before.plan);assert.deepEqual(restored.history,before.history);
// Two local sessions with stale form: one succeeds, other receives conflict with form intact.
const other=await context.newPage();other.on('dialog',d=>d.accept());await other.goto(url+'#husstand');await other.locator('#settings [name=notes]').fill('stale-local-note');
await page.locator('#settings [name=notes]').fill('winner-note');await page.getByRole('button',{name:'Gem indstillinger',exact:true}).click();await page.getByText('Indstillinger gemt.',{exact:true}).waitFor();
await other.getByRole('button',{name:'Gem indstillinger',exact:true}).click();await other.getByText(/Data er ændret i en anden fane/).waitFor();
assert.equal(await other.locator('#settings [name=notes]').inputValue(),'stale-local-note');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')).notes),'winner-note');await other.close();
const race=await page.evaluate(async()=>{const {save}=await import('./src/storage.js');const s=JSON.parse(localStorage.getItem('madlab.household'));const result=await Promise.allSettled([save({...s,notes:'race-A'},s.revision),save({...s,notes:'race-B'},s.revision)]);return result.map(r=>r.status);});assert.deepEqual(race.sort(),['fulfilled','rejected']);await page.reload();
await page.getByRole('link',{name:'Ugeplan',exact:true}).click();await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await page.reload();await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);await context.setOffline(true);await page.reload();await page.locator('[data-meal]').first().waitFor();assert.equal(await page.locator('[data-meal]').count(),3);await context.setOffline(false);
if(process.env.MADLAB_SCREENSHOTS)await page.screenshot({path:process.env.MADLAB_SCREENSHOTS+'/ugeplan-'+viewport.width+'.png',fullPage:true});
// Complete the remaining meals, then require an explicit new-plan action.
for(let n=3;n>0;n--){await page.getByRole('link',{name:'Retten er lavet',exact:true}).first().click();await page.getByRole('button',{name:'Bekræft faktisk tilberedning'}).click();await page.waitForFunction(count=>document.querySelectorAll('[data-meal]').length===count,n-1);}
await page.getByRole('link',{name:'Vælg jeres første retter'}).waitFor();await page.reload();assert.equal(await page.locator('[data-meal]').count(),0);await reveal(page.locator('#manual-week'));await page.locator('#slot-count button').click();await page.getByRole('button',{name:'Se samlet indkøbsbehov'}).click();await page.getByRole('button',{name:'Bekræft ugeplan'}).click();await page.locator('[data-meal]').first().waitFor();assert.equal(await page.locator('[data-meal]').count(),4);
// Retain recipe/substitution; old automatic/common-basket entry is closed pending equivalent approval checks.
await page.getByRole('link',{name:'Kogebog'}).click();await page.getByRole('link',{name:'Rigatoni med bagte tomater',exact:true}).first().click();await page.getByLabel('Ingrediensvalg').selectOption('tomat');await page.getByLabel('Portioner',{exact:true}).fill('4');await page.getByRole('button',{name:'Tilpas opskrift'}).click();await page.getByText('400 g passata',{exact:true}).waitFor();
await page.goto(url+'#optimering');assert.equal(await page.locator('#planner').count(),0);assert.equal(await page.locator('[data-action=choose]').count(),0);await page.getByRole('link',{name:'Find ugens retter',exact:true}).click();await page.getByRole('heading',{name:'Ugens forslag',exact:true}).waitFor();
// Imported active-meal labels remain plain text.
const payload='<img src=x onerror="window.__backupXss=true">';
await page.evaluate(name=>{const s=JSON.parse(localStorage.getItem('madlab.household'));s.plan.meals[0].name=name;localStorage.setItem('madlab.household',JSON.stringify(s));},payload);
await page.goto(url+'#madplan');await page.reload();await page.getByText(payload,{exact:false}).first().waitFor();
assert.equal(await page.evaluate(()=>window.__backupXss),undefined);
// Recovery from unreadable local data preserves the raw export and accepts a valid backup.
await page.evaluate(()=>localStorage.setItem('madlab.household','{broken'));await page.reload();await page.getByRole('heading',{name:'Lageret kan ikke åbnes'}).waitFor();await page.getByLabel('JSON-fil').setInputFiles(await file.path());await page.getByRole('button',{name:'Indlæs sikkerhedskopi'}).click();await page.getByText('Husholdningsdata er gendannet.').waitFor();
assert.deepEqual(errors,[]);await context.close();console.log('M01 three-page, independent servings, shortage, purchase/cook/undo/skip, backup, two-tab conflict and offline flow passed at '+viewport.width);
}}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
