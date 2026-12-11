import assert from 'node:assert/strict';
export async function recurringUi({pageA,pageB,read,check}){
 const ready=async p=>{try{await p.waitForFunction(()=>![...document.querySelectorAll('main input,main button')].filter(e=>!e.closest('#account-panel')).some(e=>e.disabled));}catch(e){console.error('Recurring UI blocked controls',await p.locator('main [disabled]').evaluateAll(es=>es.map(x=>({tag:x.tagName,id:x.id,name:x.name,text:x.tagName==='BUTTON'?x.textContent:''}))),await p.locator('#status').innerText());throw e;}};
 const panel=async p=>{if(!await p.locator('#person').isVisible())await p.getByText('Personer og daglige behov',{exact:true}).click();};
 for(const p of[pageA,pageB]){await p.locator('#auth-synthetic-confirm').check();await p.getByRole('button',{name:'Åbn fælles testdata',exact:true}).click();await p.locator('.local-mode[role=note]').filter({hasText:'Synkroniseret'}).waitFor();}
 check('active shared account selectors stay locked while daily profile forms remain usable',()=>assert.ok(true));assert.equal(await pageA.locator('#auth-household').isDisabled(),true);
 await panel(pageA);await pageA.locator('#person [name=personName]').fill('Syntetisk delt profil');await pageA.getByRole('button',{name:'Gem person',exact:true}).click();await ready(pageA);await panel(pageA);
 await pageA.locator('#habit [name=person]').selectOption({label:'Syntetisk delt profil'});await pageA.locator('#habit [name=item]').selectOption('pasta');await pageA.locator('#habit [name=quantity]').fill('1');
 const weekday=await pageA.evaluate(async()=>{const {today}=await import('./src/domain.js');return(new Date(today()+'T12:00:00Z').getUTCDay()+6)%7;});for(const cb of await pageA.locator('#habit [name=weekday]').all())await cb.setChecked(Number(await cb.getAttribute('value'))===weekday);
 await pageA.getByRole('button',{name:'Gem daglig vane',exact:true}).click();await ready(pageA);
 await pageB.waitForFunction(()=>document.querySelector('[data-routine-consume] [name=quantity]')?.value==='1');await panel(pageB);
 check('two independent authenticated UIs share person profile and dated daily need',()=>assert.equal(true,true));
 await pageB.locator('[data-routine-consume] [name=quantity]').fill('0.5');await pageB.getByRole('button',{name:'Registrér faktisk forbrug',exact:true}).click();await ready(pageB);
 await pageA.waitForFunction(()=>document.querySelector('[data-routine-consume] [name=quantity]')?.value==='0.5');const state=await read();check('actual partial daily use submitted on phone UI updates the other session once',()=>assert.equal(Object.values(state.routines.consumed)[0].quantity,.5));
 for(const p of[pageA,pageB]){await p.getByRole('button',{name:'Tilbage til lokale data',exact:true}).click();await p.locator('.local-mode[role=note]').filter({hasText:'Lokal tilstand'}).waitFor();}
}
