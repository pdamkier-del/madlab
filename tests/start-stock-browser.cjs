const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:844}});
   page.setDefaultTimeout(5000);
   const stock=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')));
   await page.goto(process.env.MADLAB_URL??'http://localhost:3000/');
   await page.getByRole('navigation',{name:'Hovedmenu'}).getByRole('link',{name:'Mit køkken',exact:true}).click();
   const before=await stock();
   const open=async text=>{
    await page.click('[data-action=start-stock]');
    await page.fill('#start-stock textarea',text);
    await page.click('#review');
   };
   const rows=page.locator('#review-list fieldset'),commit=()=>page.click('#commit-stock');
   const select=(index,id)=>rows.nth(index).locator('[name=item]').selectOption(id);
   await open('rod\nukendt');
   await commit();
   assert.match(await page.innerText('#start-stock [role=alert]'),/Vælg/);
   await rows.first().locator('[name=quantity]').fill('3');
   await page.click('#stop-stock');assert.deepEqual(await stock(),before);
   await open('Gulerod\t4\tkg\tkøl\t2025-01-01\t2028-01-01\t2027-01-01\nPastinak\t2\tg\tfrys\nRadise\nRadise');
   assert.ok(await page.locator('#start-stock').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
   for(const [i,id] of ['gulerod','pastinak','radise','radise'].entries())await select(i,'ing-'+id);
   await commit();assert.match(await page.innerText('#start-stock [role=alert]'),/enheden/);
   await rows.first().locator('[name=unit]').fill('g');
   await rows.first().locator('[name=checked]').check();
   await commit();assert.match(await page.innerText('#start-stock [role=alert]'),/to gange/);
   await rows.last().locator('button').click();assert.deepEqual(await stock(),before);
   await page.evaluate(()=>{
    const write=Storage.prototype.setItem;
    let count=0;
    Storage.prototype.setItem=function(key,value){
     if(key==='madlab.household'&&++count===2)throw Error('syntetisk stop');
     return write.call(this,key,value);
    };
   });
   await commit();
   await page.getByText('Prøv igen',{exact:true}).waitFor();
   const partial=await stock();
   assert.equal(partial.revision,1);
   await commit();
   await page.locator("#start-stock").waitFor({state:"hidden"});
   const saved=await stock();
   assert.equal(saved.revision,3);assert.equal(saved.lots.length,2);
   assert.deepEqual(saved.lots[0],partial.lots[0]);
   assert.equal(saved.lots[0].useBy,'2028-01-01');assert.equal(saved.lots[0].quantity,4);
   assert.equal(saved.lots[1].zone,'frys');assert.equal(saved.lots[1].safetyStatus,'unverified');
   assert.equal(saved.lots[1].acquired,'');assert.equal(saved.shopping.statuses['ing-radise'],'På lager');
   await open('Majroe');await select(0,'ing-majroe');
   await page.evaluate(()=>localStorage.removeItem('madlab.household'));
   await commit();await page.locator('#start-stock [role=alert]').filter({hasText:/anden fane/}).waitFor();
   assert.equal(await stock(),null);
   await page.close();console.log('start stock OK',width);
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
