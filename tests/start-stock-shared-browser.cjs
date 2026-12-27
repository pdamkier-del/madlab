const assert=require('node:assert/strict');
const {chromium}=require('playwright');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
 try{
  for(const width of [390,1440])for(const scenario of ['foreign','resume','conflict']){
   const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'});
   page.setDefaultTimeout(10000);
   // Replace only the account boundary. Use the actual sync engine, IndexedDB and Web Locks.
   await page.route('**/src/auth-ui.js',route=>route.fulfill({contentType:'text/javascript',
    body:'export function setAccountCallbacks(hooks){window.activate=hooks.activate} export function renderAccountPanel(){}'}));
   await page.goto(process.env.MADLAB_URL??'http://localhost:3000/');
   await page.evaluate(async mode=>{
    const {blank}=await import('/src/storage.js'),{applyCommand}=await import('/src/household.js');
    window.server=blank();window.sent=[];window.release=false;
    await window.activate({scope:'fixture',householdId:'fixture',client:{async call({action,command}){
     if(action==='revision')return {revision:server.revision};
     if(action==='command'){
      sent.push(command);
      if(mode==='conflict'&&command.expectedRevision===1){
       server=applyCommand(server,{...command,id:'foreign',kind:'stock-status',payload:{item:'ing-majroe',status:'På lager'}});
       throw Object.assign(Error('conflict'),{status:409});
      }
      server=applyCommand(server,command);
      if(mode!=='conflict'&&command.expectedRevision===0){
       if(!window.release)throw Error('lost response');
       if(mode==='foreign')server=applyCommand(server,{...command,id:'foreign',expectedRevision:1,kind:'stock-status',payload:{item:'ing-majroe',status:'På lager'}});
      }
     }
     return {state:server};
    }}});
   },scenario);
   await page.getByRole('navigation',{name:'Hovedmenu'}).getByRole('link',{name:'Mit køkken',exact:true}).click();
   await page.click('[data-action=start-stock]');
   await page.fill('#start-stock textarea','Gulerod\t4\tg\tkøl\nRadise\nPastinak');
   await page.click('#review');
   for(const [i,id] of ['gulerod','radise','pastinak'].entries())
    await page.locator('#review-list [name=item]').nth(i).selectOption('ing-'+id);
   const dialog=page.locator('#start-stock'),save=page.locator('#commit-stock');
   await save.click();
   await dialog.locator('[role=alert]').filter({hasText:/1 af 3.*(afvent|konflikt)/i}).waitFor();
   await page.evaluate(()=>{window.release=true;window.dispatchEvent(new Event('online'));});
   await page.waitForFunction(async()=>{
    const {indexedOutbox}=await import('/src/sync.js');
    const record=await indexedOutbox().read('fixture');
    return ['synced','conflict'].includes(record.status);
   });
   if(scenario==='resume'){
    await save.click();
    await dialog.waitFor({state:'hidden'});
   }else{
    await dialog.locator('[role=alert]').filter({hasText:/1 af 3.*(ændret|konflikt)/i}).waitFor();
    assert.ok(await save.isDisabled());
    await page.click('#stop-stock');
   }
   const {server,sent}=await page.evaluate(()=>({server,sent}));
   assert.equal(server.lots.length,1);
   assert.equal(server.lots[0].id,sent[0].payload.lot.id);
   assert.equal(server.revision,scenario==='resume'?3:2);
   if(scenario!=='conflict')assert.deepEqual(sent[0],sent[1]);
   if(scenario!=='resume')assert.equal(server.shopping.statuses['ing-majroe'],'På lager');
   assert.equal(sent.length,scenario==='resume'?4:2);
   await page.close();console.log('shared start stock OK',scenario,width);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
