import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,parseBackup} from '../src/storage.js';
import {dish} from '../src/domain.js';
import {recipes} from '../src/data.js';
import {activeMeals,materializePlan,applyCommand} from '../src/household.js';
import {setManual,shoppingRows,availableLots} from '../src/shopping.js';
const date='2026-12-09';
const cmd=(s,id,kind,payload)=>({id,kind,date,expectedRevision:s.revision,payload});
const slots=()=>[2,3,4,2].map((portions,i)=>({instanceId:'slot-'+i,id:recipes[i].id,portions,variant:''}));
const plan=s=>applyCommand(s,cmd(s,'plan','plan-confirm',{slots:slots()}));
function stocked(){const s=plan(blank());const demand={};for(const m of activeMeals(s))for(const [id,q]of Object.entries(m.need)) demand[id]=(demand[id]??0)+q;
 s.lots=Object.entries(demand).map(([item,quantity],i)=>({id:'lot-'+i,item,quantity,zone:'køl',acquired:date,useBy:'',unitPrice:null,litresPerUnit:null}));return s;}
const cooking=(s,id='cook')=>cmd(s,id,'cook',{instanceId:'slot-0',portions:2,actual:dish(recipes[0].id,2).need,leftover:null});

test('four stable slots have independent 2/3/4/2 servings and aggregate stock/staples only once',()=>{
 let s=blank();const a=slots();const p=materializePlan(s,a,'p',date);assert.equal(p.meals.reduce((n,m)=>n+m.portions,0),11);
 a[1].portions=5;const changed=materializePlan(s,a,'p',date);assert.deepEqual(changed.meals.map(m=>m.portions),[2,5,4,2]);
 const double=[{instanceId:'a',id:'rigatoni',portions:2},{instanceId:'b',id:'rigatoni',portions:2}];
 s.staples.pasta=100;s.lots=[{id:'p',item:'pasta',quantity:200,zone:'skab',acquired:date,useBy:''}];
 const result=materializePlan(s,double,'p',date);assert.equal(result.basket.find(l=>l.item==='pasta').missing,260);
 assert.equal(s.lots[0].quantity,200);
});
test('plan confirmation preserves manual requests, actual stock, history and receipts',()=>{
 let s=setManual(blank(),'salt',10,'Privat note');s=plan(s);assert.equal(s.shopping.manual.salt.note,'Privat note');assert.deepEqual(s.lots,[]);
 assert.deepEqual(parseBackup(JSON.stringify(s)),s);
});
test('cooking is atomic, idempotent and meal-instance scoped; unknown/short stock blocks all effects',()=>{
 const s=stocked();const original=structuredClone(s);const c=cooking(s);const done=applyCommand(s,c);
 assert.deepEqual(s,original);assert.equal(activeMeals(done).length,3);assert.equal(done.history.length,1);
 assert.strictEqual(applyCommand(done,c),done);assert.equal(done.revision,s.revision+1);
 assert.throws(()=>applyCommand(done,{...c,payload:{...c.payload,portions:3}}),/andet indhold/);
 assert.throws(()=>applyCommand(done,{...c,id:'second',expectedRevision:done.revision}),/ikke længere aktivt/);
 const empty={...s,lots:[]};assert.throws(()=>applyCommand(empty,c),/mangler/);assert.equal(empty.history.length,0);assert.equal(activeMeals(empty).length,4);
 const uncertain={...s,shopping:{...s.shopping,unconfirmedLots:s.lots.map(l=>l.id)}};assert.throws(()=>applyCommand(uncertain,c),/mangler/);
 assert.deepEqual(parseBackup(JSON.stringify(done)),done);
});
test('actual edited amounts, separate leftovers and linked undo conserve stock; later lot edits block undo',()=>{
 const s=stocked();const c=cooking(s);c.payload.actual.pasta=100;c.payload.leftover={quantity:1,zone:'køl'};
 const done=applyCommand(s,c);const pastaBefore=s.lots.find(l=>l.item==='pasta').quantity;
 assert.equal(done.lots.find(l=>l.item==='pasta').quantity,pastaBefore-100);
 assert.ok(done.shopping.unconfirmedLots.includes('leftover-cook'));assert.equal(availableLots(done).some(l=>l.id==='leftover-cook'),false);
 const undo=cmd(done,'undo','undo-cook',{eventId:c.id});const back=applyCommand(done,undo);
 assert.deepEqual([...back.lots].sort((a,b)=>a.id.localeCompare(b.id)),[...s.lots].sort((a,b)=>a.id.localeCompare(b.id)));
 assert.equal(activeMeals(back).length,4);assert.deepEqual(parseBackup(JSON.stringify(back)),back);assert.equal(back.history[0].undoneBy,'undo');assert.strictEqual(applyCommand(back,undo),back);
 const changed=structuredClone(done);changed.lots.find(l=>l.item==='pasta').quantity--;
 assert.throws(()=>applyCommand(changed,cmd(changed,'bad-undo','undo-cook',{eventId:c.id})),/ændret/);
 assert.throws(()=>applyCommand(back,cmd(back,'again','undo-cook',{eventId:c.id})),/ikke fortrydes/);
});
test('skip consumes nothing; completed history survives a new plan and old undo fails safely',()=>{
 let s=stocked();const before=structuredClone(s.lots);s=applyCommand(s,cmd(s,'skip','skip',{instanceId:'slot-1'}));assert.deepEqual(s.lots,before);assert.equal(activeMeals(s).length,3);
 s=applyCommand(s,cooking(s));s=applyCommand(s,cmd(s,'new-plan','plan-confirm',{slots:slots().map(m=>({...m,instanceId:'new-'+m.instanceId}))}));
 assert.equal(s.history.length,1);assert.throws(()=>applyCommand(s,cmd(s,'undo','undo-cook',{eventId:'cook'})),/ikke fortrydes/);
});
test('purchase command retries once and conflicting revisions never mutate',()=>{
 let s=setManual(blank(),'pasta',500);const c=cmd(s,'buy','purchase',{lines:[{item:'pasta',quantity:200,zone:'skab',price:null}]});s=applyCommand(s,c);
 assert.strictEqual(applyCommand(s,c),s);assert.equal(s.lots[0].quantity,200);assert.equal(shoppingRows(s)[0].quantity,300);
 assert.throws(()=>applyCommand(s,{...cmd(s,'next','skip',{instanceId:'x'}),expectedRevision:0}),/anden fane/);
});
test('v1 backup migrates active/completed instances and retains old plans, lots, events and custom data',()=>{
 const old={...blank(),version:1,plan:{start:date,basket:[],meals:[dish('rigatoni',2),dish(recipes[1].id,3)],locked:[]},cooked:['rigatoni'],events:[{type:'cook',recipe:'rigatoni',date}],custom:{soap:{name:'Sæbe',unit:'stk'}}};
 const restored=parseBackup(JSON.stringify(old));assert.equal(restored.version,2);assert.equal(restored.plan.meals[0].status,'completed');assert.equal(activeMeals(restored).length,1);assert.equal(restored.history[0].legacy,true);assert.equal(restored.custom.soap.name,'Sæbe');
 assert.deepEqual(parseBackup(JSON.stringify(restored)),restored);
 assert.throws(()=>parseBackup(JSON.stringify({...restored,revision:-1})));
 assert.throws(()=>parseBackup(JSON.stringify({...restored,events:[...restored.events,restored.events[0]]})));
});

test('backup rejects malformed legacy UI fields and dates without losing valid text',()=>{
 const s=plan(blank());
 for (const bad of [{...s,cooked:null},{...s,plan:{...s.plan,locked:null}},{...s,plan:{...s.plan,meals:s.plan.meals.map((m,i)=>i===0?{...m,date:'invalid-date'}:m)}}])assert.throws(()=>parseBackup(JSON.stringify(bad)));
 s.plan.meals[0].name='<img src=x onerror=alert(1)>';
 assert.equal(parseBackup(JSON.stringify(s)).plan.meals[0].name,s.plan.meals[0].name);
});
