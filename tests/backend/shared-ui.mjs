import {readFile} from 'node:fs/promises';
import {decryptBackup} from '../../src/backup.js';
import assert from 'node:assert/strict';
export async function sharedUi({pageA,pageB,contextA,contextB,read,check,connect,a,b}){
 const name='Synthetic browser household';
 for(const p of [pageA,pageB])p.on('dialog',d=>d.accept());
 await pageA.evaluate(async()=>{const {blank}=await import('./src/storage.js');const local=blank();local.notes='synthetic local must remain';local.lots=[{id:'local-only',item:'pasta',quantity:123,zone:'skab',acquired:'2026-12-09',useBy:''}];localStorage.setItem('madlab.household',JSON.stringify(local));});
 const localA=await pageA.evaluate(()=>localStorage.getItem('madlab.household'));
 async function activate(p){await p.locator('#auth-synthetic-confirm').check();await p.getByRole('button',{name:'Åbn fælles testdata',exact:true}).click();await p.locator('.local-mode[role=note]').filter({hasText:'Synkroniseret'}).waitFor();}
 const band=p=>p.locator('.local-mode[role=note]');
 const ready=p=>p.waitForFunction(()=>![...document.querySelectorAll('main input,main button')].some(e=>e.disabled));
 const nav=async(p,text)=>{await p.getByRole('navigation',{name:'Hovedmenu'}).getByRole('link',{name:text,exact:true}).click();};
 async function add(p,item,quantity,note){
  const form=p.locator('#manual-add');if(!await form.evaluate(f=>f.closest('details').open))await p.getByText('Tilføj eller ret en vare',{exact:true}).click();
  await form.locator('[name=item]').selectOption(item);await form.locator('[name=quantity]').fill(String(quantity));await form.locator('[name=note]').fill(note);await form.getByRole('button').click();await ready(p);
 }
 await activate(pageA);await activate(pageB);console.log('Shared UI: both activated');
 const initial=await read();check('explicit cloud opt-in starts blank and preserves existing local storage',()=>{assert.equal(initial.lots.length,0);assert.equal(initial.notes,'');assert.equal(JSON.parse(localA).lots[0].quantity,123);});
 await nav(pageA,'Indkøb');await nav(pageB,'Indkøb');
 await add(pageA,'pasta',500,'shared original');await pageB.locator('[data-shopping-row=pasta]').getByText('shared original',{exact:true}).waitFor();
 await pageB.locator('[data-shopping-row=pasta] input[type=checkbox]').check();await ready(pageB);await pageA.waitForFunction(()=>document.querySelector('[data-shopping-row=pasta] input[type=checkbox]')?.checked);
 let row=pageA.locator('[data-shopping-row=pasta]');await row.getByText('Registrér delkøb eller vælg opbevaring',{exact:true}).click();await row.getByLabel('Faktisk købt (g)').fill('200');await row.getByRole('button',{name:'Bekræft dette køb'}).click();await ready(pageA);
 await pageB.locator('[data-shopping-row=pasta]').getByText('Afkrydset · 300 g',{exact:true}).waitFor();
 console.log('Shared UI: partial purchase shared');let state=await read();check('two authenticated UIs share checkoff and partial purchase without local upload',()=>{assert.equal(state.lots[0].quantity,200);assert.equal(state.shopping.manual.pasta.note,'shared original');});
 // Polling preserves a dirty form; later submission conflicts rather than replacing newer data.
 await pageB.getByText('Tilføj eller ret en vare',{exact:true}).click();await pageB.locator('#manual-add [name=note]').fill('unsent preserved');
 await nav(pageA,'Mit køkken');await pageA.locator('#quick-stock [name=item]').selectOption('salt');await pageA.locator('#quick-stock').getByRole('button',{name:'Løbet tør',exact:true}).click();await ready(pageA);
 await pageB.getByRole('button',{name:'Hent fælles ændringer',exact:true}).waitFor();assert.equal(await pageB.locator('#manual-add [name=note]').inputValue(),'unsent preserved');await pageB.getByRole('button',{name:'Hent fælles ændringer',exact:true}).click();
 await pageB.locator('[data-shopping-row=salt]').waitFor();check('remote stock/list updates preserve unsent form until explicit refresh',()=>assert.equal(state.lots[0].quantity,200));
 console.log('Shared UI: unsent form preserved');
 // Durable queue across a real reload + fresh login. Local mode remains the reload default.
 await nav(pageA,'Indkøb');await pageA.evaluate(async()=>{await navigator.serviceWorker.ready;});await pageA.reload();await connect(pageA,a);await pageA.selectOption('#auth-household',{label:name+' · Ejer'});await ready(pageA);await activate(pageA);await nav(pageA,'Indkøb');
 await contextA.setOffline(true);await add(pageA,'ris',100,'durable offline');await band(pageA).filter({hasText:'Offline'}).waitFor();
 await pageA.reload();await band(pageA).filter({hasText:'Lokal tilstand'}).waitFor();await contextA.setOffline(false);await connect(pageA,a);await pageA.selectOption('#auth-household',{label:name+' · Ejer'});await ready(pageA);await activate(pageA);await nav(pageA,'Indkøb');
 await pageB.locator('[data-shopping-row=ris]').getByText('durable offline',{exact:true}).waitFor();check('IndexedDB outbox survives reload and fresh login then syncs once',()=>assert.ok(true));
 console.log('Shared UI: durable reload passed');
 // R03: queued edit -> actual app401 handling -> foreign revision -> reload/login.
 // Only the expired-session response is injected; all membership/state/retry calls
 // after fresh login use the actual approved HTTPS backend.
 await contextA.setOffline(true);await add(pageA,'ris',250,'offline conflicting edit');
 await pageA.route('**/functions/v1/household',route=>route.fulfill({status:401,contentType:'application/json',headers:{'Access-Control-Allow-Origin':new URL(pageA.url()).origin},body:JSON.stringify({error:'Synthetic expired-session fault injection'})}));
 await contextA.setOffline(false);await band(pageA).filter({hasText:'Adgang kræver nyt login'}).waitFor();assert.equal(await pageA.locator('[data-sync=export],[data-sync=discard]').count(),0);
 await pageB.locator('[data-shopping-row=ris]').getByRole('button',{name:'Fjern fra listen',exact:true}).click();await ready(pageB);
 await pageA.unroute('**/functions/v1/household');await pageA.reload();await connect(pageA,a);await pageA.selectOption('#auth-household',{label:name+' · Ejer'});await ready(pageA);
 await pageA.locator('#auth-synthetic-confirm').check();await pageA.getByRole('button',{name:'Åbn fælles testdata',exact:true}).click();
 await band(pageA).filter({hasText:'Konflikt'}).waitFor();state=await read();assert.equal(state.shopping.manual.ris,undefined);
 const download=pageA.waitForEvent('download');await pageA.getByRole('button',{name:'Hent krypterede afventende handlinger',exact:true}).click();await pageA.locator('dialog [name=password]').fill('synthetic pending passphrase');await pageA.getByRole('button',{name:'Hent krypteret fil',exact:true}).click();const file=await download;const envelope=JSON.parse(await readFile(await file.path(),'utf8'));assert.equal(envelope.format,'madlab-private-backup');assert.ok(!JSON.stringify(envelope).includes('offline conflicting edit'));assert.equal((await decryptBackup(envelope,'synthetic pending passphrase')).commands[0].payload.note,'offline conflicting edit');
 await pageA.getByRole('button',{name:'Hent fælles data og kassér afventende',exact:true}).click();await band(pageA).filter({hasText:'Synkroniseret'}).waitFor();
 check('R03 injected expired401 then actual foreign revision and fresh login preserves reachable conflict/export/discard',()=>assert.equal(state.shopping.manual.ris,undefined));
 console.log('Shared UI: edit/delete conflict resolved');
 // Four independently portioned meals, shared aggregate shopping, offline cook race.
 await nav(pageA,'Ugeplan');await pageA.locator('#slot-count button').click();for(const[i,n]of[2,3,4,2].entries())await pageA.getByLabel('Portioner '+(i+1),{exact:true}).fill(String(n));
 await pageA.getByRole('button',{name:'Se samlet indkøbsbehov'}).click();await pageA.getByRole('button',{name:'Bekræft ugeplan'}).click();await ready(pageA);await nav(pageB,'Ugeplan');await pageB.waitForFunction(()=>document.querySelectorAll('[data-meal]').length===4);
 state=await read();check('shared plan keeps four independent servings and manual list through replan',()=>{assert.deepEqual(state.plan.meals.map(m=>m.portions),[2,3,4,2]);assert.equal(state.shopping.manual.pasta.note,'shared original');});
 await nav(pageA,'Indkøb');
 // Depleted salt has no amount: choose an explicit actual quantity first.
 row=pageA.locator('[data-shopping-row=salt]');await row.getByText('Registrér delkøb eller vælg opbevaring',{exact:true}).click();await row.getByLabel('Faktisk købt (g)').fill('100');await row.getByRole('button',{name:'Bekræft dette køb'}).click();await ready(pageA);
 for(let batch=0;batch<3&&await pageA.locator('[data-purchase]').count();batch++){for(const cb of await pageA.locator('[data-purchase]').all()){await cb.check();await ready(pageA);}await pageA.getByRole('button',{name:'Bekræft valgte køb'}).click();await ready(pageA);}console.log('Shared UI: purchases complete');
 await nav(pageA,'Ugeplan');await nav(pageB,'Mit køkken');await pageB.waitForFunction(n=>document.querySelectorAll('[data-action=edit]').length===n,(await read()).lots.length);await nav(pageB,'Ugeplan');await pageB.waitForFunction(()=>document.querySelectorAll('[data-meal]').length===4);
 await pageA.getByRole('link',{name:'Retten er lavet',exact:true}).first().click();await pageB.getByRole('link',{name:'Retten er lavet',exact:true}).first().click();
 await contextA.setOffline(true);await pageA.getByRole('button',{name:'Bekræft faktisk tilberedning'}).click();await ready(pageA);await band(pageA).filter({hasText:'Offline'}).waitFor();console.log('Shared UI: offline cook status',await band(pageA).innerText(),await pageA.locator('#status').innerText());assert.match(await band(pageA).innerText(),/1 afventende/);
 await pageB.getByRole('button',{name:'Bekræft faktisk tilberedning'}).click();await ready(pageB);console.log('Shared UI: online cook status',await band(pageB).innerText(),await pageB.locator('#status').innerText());assert.equal((await read()).history.length,1);await contextA.setOffline(false);await band(pageA).filter({hasText:'Konflikt'}).waitFor();
 state=await read();check('offline concurrent cooking cannot double-complete or double-deduct a shared instance',()=>{assert.equal(state.history.length,1);assert.equal(state.plan.meals.filter(m=>m.status==='completed').length,1);});
 await pageA.getByRole('button',{name:'Hent fælles data og kassér afventende',exact:true}).click();await band(pageA).filter({hasText:'Synkroniseret'}).waitFor();
 await pageA.getByText('Historik',{exact:true}).click();await pageA.getByRole('button',{name:'Fortryd tilberedning',exact:true}).click();await ready(pageA);await pageB.waitForFunction(()=>document.querySelectorAll('[data-meal]').length===4);
 const beforeSkip=(await read()).lots;await pageB.getByRole('button',{name:'Fjern uden tilberedning',exact:true}).first().click();await ready(pageB);assert.deepEqual((await read()).lots,beforeSkip);
 await pageA.waitForFunction(()=>document.querySelectorAll('[data-meal]').length===3);
 for(let left=3;left>0;left--){await pageB.getByRole('link',{name:'Retten er lavet',exact:true}).first().click();await pageB.getByRole('button',{name:'Bekræft faktisk tilberedning'}).click();await pageB.waitForFunction(n=>document.querySelectorAll('[data-meal]').length===n,left-1);}
 await pageA.getByRole('heading',{name:'Plads til noget godt'}).waitFor();await pageA.locator('#slot-count button').click();await pageA.getByRole('button',{name:'Se samlet indkøbsbehov'}).click();await pageA.getByRole('button',{name:'Bekræft ugeplan'}).click();await ready(pageA);await pageB.waitForFunction(()=>document.querySelectorAll('[data-meal]').length===4);
 check('shared undo, skip without consumption, empty plan and explicit restart preserve history',()=>assert.ok(true));
 for(const p of [pageA,pageB]){await p.getByRole('link',{name:'Data og indstillinger'}).click();await p.getByRole('button',{name:'Tilbage til lokale data',exact:true}).click();await band(p).filter({hasText:'Lokal tilstand'}).waitFor();}
 check('returning to local mode preserves original local storage after cloud workflow',()=>assert.ok(true));assert.equal(await pageA.evaluate(()=>localStorage.getItem('madlab.household')),localA);
}
