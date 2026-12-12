const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});try{
 for(const width of[390,1440]){
  const context=await browser.newContext({viewport:{width,height:950},acceptDownloads:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));const url=process.env.MADLAB_URL??'http://127.0.0.1:8794/';
  await page.goto(url+'#opskrifter');assert.match(await page.locator('[data-batch-count]').innerText(),/^40 /);assert.equal(await page.locator('[data-batch-recipe]').count(),31);
  assert.equal(await page.locator('[data-recipe-season]').count(),40);
  const season=page.locator('#search');await season.getByText('Afgræns opskrifter',{exact:true}).click();await season.locator('[name=seasonOnly]').check();await season.getByRole('button',{name:'Søg',exact:true}).click();const seasonCount=Number((await page.locator('[data-batch-count]').innerText()).split(' ')[0]);assert.ok(seasonCount>0&&seasonCount<40);
  await season.getByText('Afgræns opskrifter',{exact:true}).click();await season.locator('[name=seasonOnly]').uncheck();await season.getByRole('button',{name:'Søg',exact:true}).click();assert.match(await page.locator('[data-batch-count]').innerText(),/^40 /);
  const search=page.locator('#search');await search.getByText('Afgræns opskrifter',{exact:true}).click();await search.locator('[name=batchEquipment]').selectOption('immersion-blender');await search.getByRole('button',{name:'Søg',exact:true}).click();assert.ok(await page.locator('[data-batch-recipe]').count()>0);assert.ok(await page.locator('[data-batch-recipe]').count()<31);
  await page.locator('[data-batch-recipe=ml-potato-leek] a').click();await page.getByRole('heading',{name:'Kartoffel-porresuppe med hvide bønner',exact:true}).waitFor();await page.getByText('Ikke frigivet til ugeplan eller tilberedning',{exact:false}).waitFor();assert.equal(await page.getByRole('button',{name:'Bekræft ugeplan',exact:true}).count(),0);assert.equal(await page.getByRole('link',{name:'Retten er lavet',exact:true}).count(),0);
  const form=page.locator('#batch-preview');await form.locator('[name=portions]').fill('3');await form.locator('[name=variant]').selectOption('ml-potato-leek-v1');await form.getByRole('button',{name:'Forhåndsvis',exact:true}).click();await page.getByRole('heading',{name:/Tilpasning:/}).waitFor().catch(async e=>{console.log('DETAIL DEBUG',page.url(),(await page.locator('main').innerText()).slice(0,1200));throw e;});assert.equal(await page.locator('#batch-preview [name=portions]').inputValue(),'3');await page.getByText('600 g Kartoffel',{exact:false}).first().waitFor();
  await page.getByRole('button',{name:'Gem favorit',exact:true}).click();await page.getByRole('button',{name:'Fjern favorit',exact:true}).waitFor();let state=await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')));assert.ok(state.favorites.includes('ml-potato-leek'));assert.equal(state.lots.length,0);assert.equal(state.plan,null);
  if(process.env.MADLAB_SCREENSHOTS)await page.screenshot({path:process.env.MADLAB_SCREENSHOTS+'/recipe-batch-'+width+'.png',fullPage:true});
  await page.reload();await page.getByRole('button',{name:'Fjern favorit',exact:true}).waitFor();assert.deepEqual(await page.getByRole('navigation',{name:'Hovedmenu'}).getByRole('link').allTextContents(),['Indkøb','Mit køkken','Ugeplan']);const over=await page.evaluate(()=>[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(e=>({tag:e.tagName,id:e.id,width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right,text:e.textContent.slice(0,50)})));if(over.length)console.log(over);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.goto(url+'#opskrifter');const f=page.locator('#search');await f.getByText('Afgræns opskrifter',{exact:true}).click();await f.locator('[name=favoritesOnly]').check();await f.getByRole('button',{name:'Søg',exact:true}).click();assert.equal(await page.locator('[data-batch-recipe]').count(),1);
  // Standalone controller with synthetic in-memory callbacks; not household persistence.
  await page.evaluate(async()=>{const {mountRecipeWorkspace}=await import('./src/recipe-editor-ui.js');const root=document.createElement('section');root.id='editor-test';root.className='page';document.body.append(root);document.querySelector('main').hidden=true;const snapshot={revision:0,catalog:{rice:{name:'Ris',kind:'food',form:'tør',unit:'g',aliases:['basmati']}},existing:[],approvals:{},knownIds:['rice'],technicalIds:[]};window.__recipeTest={snapshot,saves:[],choices:[]};window.__recipeTest.dispose=mountRecipeWorkspace(root,{getSnapshot:()=>snapshot,approvalId:'rice',onSave:async intent=>{if(intent.expectedRevision!==snapshot.revision)throw Error('revision');window.__recipeTest.saves.push(intent);snapshot.revision++;},onApproval:async intent=>{if(intent.expectedRevision!==snapshot.revision)throw Error('revision');window.__recipeTest.choices.push(intent);snapshot.approvals[intent.id]=intent.status;snapshot.revision++;}});});
  const editor=page.locator('#editor-test');await editor.locator('[name=name]').fill('Syntetisk risret');await editor.locator('[data-recipe-query]').fill('basmati');await editor.locator('[name=ingredient-item]').selectOption('rice');await editor.locator('[name=ingredient-amount]').fill('125,5');await editor.locator('[name=steps]').fill('Kog ris efter pakken.');await editor.getByRole('button',{name:'Kontrollér opskrift'}).click();await editor.getByRole('heading',{name:'Kontrollér før du gemmer'}).waitFor();assert.equal(await page.evaluate(()=>window.__recipeTest.saves.length),0);await editor.locator('[data-approve-on-save]').check();await editor.getByRole('button',{name:'Gem opskrift',exact:true}).click();await editor.getByRole('heading',{name:'Opret opskrift',exact:true}).waitFor();const saved=await page.evaluate(()=>window.__recipeTest.saves[0]);assert.equal(saved.drafts[0].ingredients[0].amount,125.5);assert.equal(saved.drafts[0].technicalEligible,false);assert.equal(saved.requestedApproval,'approved');
  await editor.locator('[name=approval]').selectOption('approved');await editor.getByRole('button',{name:'Gem valg'}).click();await editor.getByText('Teknisk afventer', {exact:false}).waitFor();assert.equal(await page.evaluate(()=>window.__recipeTest.choices.length),1);
  await editor.getByRole('button',{name:'Indsæt fra ChatGPT'}).click();await editor.locator('[name=recipeJson]').fill(JSON.stringify({version:1,recipes:[{name:'Ukendt mængde',basePortions:2,ingredients:[{item:'rice',amount:null,unit:'g'}],steps:['Kog ris.']}]}));await editor.getByRole('button',{name:'Forhåndsvis'}).click();assert.equal(await editor.getByRole('button',{name:'Gem opskrift',exact:true}).isDisabled(),true);
  // Import errors and concurrent revision changes must never invoke the save callback.
  await editor.getByRole('button',{name:'Ret kladden'}).click();
  await editor.locator('[name=recipeJson]').fill('{not json');
  await editor.getByRole('button',{name:'Forhåndsvis'}).click();
  await editor.getByRole('alert').getByText(/gyldig JSON/).waitFor();
  assert.equal(await page.evaluate(()=>window.__recipeTest.saves.length),1);
  const validImport=JSON.stringify({version:1,recipes:[{name:'Ny syntetisk risret',basePortions:3,ingredients:[{item:'rice',amount:225,unit:'g'}],steps:['Kog ris.'],seasons:['vinter']}]});
  await editor.locator('[name=recipeJson]').fill(validImport);
  await editor.getByRole('button',{name:'Forhåndsvis'}).click();
  await editor.getByRole('heading',{name:'Kontrollér før du gemmer'}).waitFor();
  await page.evaluate(()=>window.__recipeTest.snapshot.revision++);
  await editor.getByRole('button',{name:'Gem opskrift',exact:true}).click();
  await editor.getByRole('alert').getByText(/Husstanden er ændret/).waitFor();
  assert.equal(await page.evaluate(()=>window.__recipeTest.saves.length),1);
  await editor.getByRole('button',{name:'Ret kladden'}).click();
  await editor.getByRole('button',{name:'Forhåndsvis'}).click();
  await editor.getByRole('button',{name:'Gem opskrift',exact:true}).click();
  await editor.getByRole('heading',{name:'Opret opskrift',exact:true}).waitFor();
  const imported=await page.evaluate(()=>window.__recipeTest.saves[1]);
  assert.equal(imported.drafts[0].name,'Ny syntetisk risret');
  assert.equal(imported.drafts[0].technicalEligible,false);
  assert.equal(imported.requestedApproval,'pending');
  assert.equal(imported.editingId,null);
  assert.equal(await page.evaluate(()=>window.__recipeTest.saves.length),2);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.evaluate(()=>{window.__recipeTest.dispose();delete window.__recipeTest;document.querySelector('#editor-test').remove();document.querySelector('main').hidden=false;});
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await context.setOffline(true);await page.goto(url+'#opskriftsudkast/ml-potato-leek/ml-potato-leek-v1/3');await page.getByRole('heading',{name:/Tilpasning:/}).waitFor();assert.equal(await page.locator('#batch-preview [name=portions]').inputValue(),'3');assert.deepEqual(errors,[]);await context.close();console.log('Batch40/80 detail, quantity, held plan, favorite/filter, three tabs and offline passed at '+width);
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
