import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,start} from './fixtures/joint-basket.js';
import {planJointWeek,validateJointPlan,localOffers,offerCash} from '../src/joint-basket.js';
import {parseBackup,serializeBackup} from '../src/storage.js';
const all=r=>[...r.alternatives,...r.unverified];
test('122 offers change actual approved recipe selection, max2 stores, Pareto price/distance and oracle',()=>{
 const f=fixture();f.offer('xa','x','a',200,1000);f.offer('yb','y','b',200,300);f.offer('yc','y','c',200,50);
 const before=JSON.stringify(f.state),r=planJointWeek(f.state,f.request,f.context);assert.ok(r.exhaustive);assert.equal(r.alternatives[0].plan.rows[0].candidateId,'meal-x');assert.equal(r.alternatives.at(-1).cashOre,50);assert.equal(r.alternatives.at(-1).plan.rows[0].candidateId,'meal-y');assert.ok(all(r).every(v=>v.plan.storeOrder.length<=2));assert.equal(JSON.stringify(f.state),before);
 const oracle=[{cash:1000,walk:200},{cash:300,walk:800},{cash:50,walk:1800}];assert.deepEqual(r.alternatives.map(v=>[v.cashOre,v.route.totalMetres]),oracle.map(v=>[v.cash,v.walk]));
});
test('122 shared packs, manual maximum and fixed goods use stock once; locks and independent servings survive',()=>{
 const f=fixture();f.offer('xa','x','a',300,500);f.offer('ya','y','a',500,600);f.state.lots=[{id:'stock',item:'x',quantity:50,zone:'køl',acquired:start,useBy:'2026-12-15',litresPerUnit:0}];f.state.staples.x=100;f.state.routines.people.p={name:'Synthetic'};f.state.routines.habits.fixed={person:'p',item:'x',quantity:70,weekdays:[0],slot:'morgen',from:start,until:start};f.state.shopping.manual.x={quantity:350,note:'Synthetic manual',store:'',fulfilledBaseline:0};
 f.request.slots=[{id:'s1',portions:2,lockedId:'meal-x'},{id:'s2',portions:3,lockedId:'meal-y'}];const r=planJointWeek(f.state,f.request,f.context);assert.ok(r.alternatives.length);const v=r.alternatives[0];assert.deepEqual(v.rows.map(r=>r.meal.portions),[2,3]);assert.equal(v.plan.storeBasket.find(l=>l.observationId==='xa').count,2);assert.equal(v.allocations.filter(a=>a.lotId==='stock').reduce((n,a)=>n+a.quantity,0),50);assert.equal(v.cashOre,1600);
 const forged=structuredClone(v.plan);forged.rows[0].candidateId='meal-y';assert.equal(validateJointPlan(f.state,f.request,forged,f.context).status,'infeasible');assert.deepEqual(parseBackup(serializeBackup(f.state)).priceBook,f.state.priceBook);
});
test('122 whole package/multibuy oracle including mixed SKUs and same subset both directed orders',()=>{
 const f=fixture();f.request.slots[0].lockedId='meal-x';f.request.slots[0].portions=5;f.offer('small','x','a',200,190);f.offer('large','x','b',350,260,{multibuy:{count:2,priceCents:300}});const r=planJointWeek(f.state,f.request,f.context);let cheapest=Infinity;
 for(let a=0;a<8;a++)for(let b=0;b<8;b++)if(a*200+b*350>=500)cheapest=Math.min(cheapest,a*190+Math.floor(b/2)*300+(b%2)*260);assert.equal(Math.min(...r.alternatives.map(v=>v.cashOre)),cheapest);assert.equal(cheapest,300);assert.equal(offerCash(f.state.priceBook.observations[1],3),560);
 const plan=r.alternatives.find(v=>v.cashOre===300).plan;const tamper=structuredClone(plan);tamper.basket[0].priceOre=0;assert.throws(()=>validateJointPlan(f.state,f.request,tamper,f.context));
});
test('122 unknown/expired/member/chain-only and missing routes never masquerade as zero or local stock',()=>{
 const f=fixture();f.offer('unknown','x','a',200,null);const expired=f.offer('expired','y','b',200,1);expired.from='2026-12-10';expired.observedOn='2026-12-10';expired.to='2026-12-12';f.state.events.at(-1).observation=structuredClone(expired);const chain=f.offer('chain','y','c',200,0);delete chain.local;f.state.events.at(-1).observation=structuredClone(chain);
 let r=planJointWeek(f.state,f.request,f.context);assert.equal(r.alternatives.length,0);assert.ok(r.unverified.every(v=>v.cashOre===null));assert.equal(localOffers(f.state,start,f.context.products).length,1);
 f.state.walking.metres.home.a=null;r=planJointWeek(f.state,f.request,f.context);assert.equal(r.unverified[0].route.totalMetres,null);assert.ok(r.unverified[0].unknown.some(u=>u.key==='walking-unknown'));
});
test('122 third store cheaper combination rejected, limits honest, changed price/revision/route proof rejected',()=>{
 const f=fixture();f.offer('xa','x','a',200,100);f.offer('yb','y','b',200,100);f.state.custom.z={id:'z',name:'Synthetic z',unit:'g',form:'synthetic',food:true,kind:'food',edibleGrams:true};f.context.products.z=f.state.custom.z;f.offer('zc','z','c',200,1);f.state.shopping.manual.z={quantity:100,note:'',store:'',fulfilledBaseline:0};f.request.slots=[{id:'s1',portions:2,lockedId:'meal-x'},{id:'s2',portions:2,lockedId:'meal-y'}];assert.equal(all(planJointWeek(f.state,f.request,f.context)).length,0);
 const g=fixture();g.offer('a','x','a',200,100);const r=planJointWeek(g.state,g.request,g.context),p=r.alternatives[0].plan;assert.throws(()=>validateJointPlan({...g.state,revision:1},g.request,p,g.context));const bad=structuredClone(p);bad.storeOrder=['b'];assert.throws(()=>validateJointPlan(g.state,g.request,bad,g.context));assert.equal(planJointWeek(g.state,{...g.request,maxNodes:1},g.context).exhaustive,false);
});

import {runtimeFixture,date} from './fixtures/runtime-joint.js';
import {applyCommand} from '../src/household.js';
import {shoppingRows} from '../src/shopping.js';
test('122 actual reducer confirmation replay backup manual preservation purchase cook undo and route invalidation',()=>{
 let {state,request}=runtimeFixture();const before=structuredClone(state),r=planJointWeek(state,request);assert.ok(r.alternatives.length);const plan=r.alternatives[0].plan,c={id:'synthetic-joint-confirm',kind:'joint-week-confirm',date,expectedRevision:state.revision,payload:{request,plan}};state=applyCommand(state,c);assert.deepEqual(state.lots,before.lots);assert.deepEqual(applyCommand(state,c),state);assert.equal(state.plan.weekly.joint.details.length,plan.storeBasket.length);assert.deepEqual(parseBackup(serializeBackup(state)),state);
 const send=(kind,payload,id)=>{state=applyCommand(state,{id,kind,date,expectedRevision:state.revision,payload});};send('purchase',{lines:shoppingRows(state).map(l=>({item:l.item,quantity:l.quantity,zone:state.plan.weekly.joint.details.find(d=>d.item===l.item)?before.priceBook.observations.find(o=>o.id===state.plan.weekly.joint.details.find(d=>d.item===l.item).observationId).local.zone:'skab',price:l.cost}))},'synthetic-buy');const meal=state.plan.meals[0];send('cook',{instanceId:meal.instanceId,actual:meal.need,portions:2,leftover:null,basisConfirmed:true},'synthetic-cook');assert.equal(state.plan.meals[0].status,'completed');send('undo-cook',{eventId:'synthetic-cook'},'synthetic-undo');assert.equal(state.plan.meals[0].status,'active');assert.deepEqual(parseBackup(serializeBackup(state)),state);
 const p=structuredClone(before.walking);p.metres.home.a=999;send('walking-set',{profile:p},'synthetic-move');assert.equal(state.plan.weekly.changed,true);
});

test('122 exhaustive independent two-item/package/store oracle across synthetic price scenarios',()=>{
 for(let seed=0;seed<12;seed++){
  const f=fixture();f.request.slots=[{id:'one',portions:2,lockedId:'meal-x'},{id:'two',portions:3,lockedId:'meal-y'}];const refs=[];for(const item of ['x','y'])for(const [i,store]of ['a','b','c'].entries()){const price=10+((seed*19+i*37+(item==='x'?13:71))%200),q=item==='x'?150:200;f.offer(item+store,item,store,q,price);refs.push({item,store,q,price});}
  const oracle=[];for(let mask=1;mask<8;mask++){const stores=['a','b','c'].filter((_,i)=>mask&(1<<i));if(stores.length>2)continue;const options=['x','y'].map((item,i)=>{const need=i===0?200:300;const xs=refs.filter(o=>o.item===item&&stores.includes(o.store)),costs=[];for(let a=0;a<5;a++)for(let b=0;b<(xs.length===2?5:1);b++)if(a*xs[0].q+b*(xs[1]?.q??0)>=need)costs.push(a*xs[0].price+b*(xs[1]?.price??0));return Math.min(...costs);});oracle.push(options[0]+options[1]);}
  const r=planJointWeek(f.state,{...f.request,maxEvaluations:1000,maxNodes:20000},f.context);assert.equal(r.exhaustive,true);assert.equal(Math.min(...r.alternatives.map(v=>v.cashOre)),Math.min(...oracle));
 }
});
test('122 per-SKU expiry and packaging capacity survive mixed aggregate bundles; unknown waste stays unknown',()=>{
 const f=fixture();f.request.slots[0]={id:'slot',portions:3,lockedId:'meal-x',date:'2026-12-15'};f.offer('early','x','a',200,10,{useBy:'2026-12-13',litresPerPack:0.1});f.offer('late','x','b',200,100,{useBy:'2027-01-01',litresPerPack:0.2});let r=planJointWeek(f.state,f.request,f.context);assert.ok(r.alternatives.every(v=>v.plan.storeBasket.filter(l=>l.observationId==='late').reduce((n,l)=>n+l.count,0)>=2));
 f.state.capacity={køl:0.3};r=planJointWeek(f.state,f.request,f.context);assert.equal(r.alternatives.length,0);assert.ok(r.rejections.some(v=>v.errors.some(e=>e.key==='capacity')));
});

test('122 newer explicit unknown supersedes price; membership and hard budget/preferences never relax',()=>{
 const f=fixture();f.offer('base','x','a',200,100);const latest=f.offer('new','x','a',200,null);latest.skuId='sku-base';delete f.state.priceBook.skus['sku-new'];f.state.events.at(-1).sku=structuredClone(f.state.priceBook.skus['sku-base']);f.state.events.at(-1).observation=structuredClone(latest);assert.equal(planJointWeek(f.state,f.request,f.context).alternatives.length,0);
 const g=fixture(),member=g.offer('member','x','a',200,1);member.member=true;g.state.events.at(-1).observation=structuredClone(member);assert.equal(planJointWeek(g.state,g.request,g.context).alternatives.length,0);g.state.member=true;assert.ok(planJointWeek(g.state,g.request,g.context).alternatives.length);assert.equal(planJointWeek(g.state,{...g.request,budgetOre:0},g.context).alternatives.length,0);const hard={...g.request,slots:[{...g.request.slots[0],hard:{cuisines:['missing']}}]};assert.equal(planJointWeek(g.state,hard,g.context).alternatives.length,0);
});
test('122 backup proof rejects changed route status dates and aggregate SKU quantities',()=>{
 const f=runtimeFixture(),p=planJointWeek(f.state,f.request).alternatives[0].plan,s=applyCommand(f.state,{id:'proof',kind:'joint-week-confirm',date,expectedRevision:f.state.revision,payload:{request:f.request,plan:p}});for(const mutate of [s=>s.plan.weekly.joint.details[0].count++,s=>s.plan.weekly.joint.details[0].from='invalid',s=>s.plan.weekly.joint.route.totalMetres++,s=>s.plan.weekly.joint.route.status='unverified']){const bad=structuredClone(s);mutate(bad);assert.throws(()=>parseBackup(JSON.stringify(bad)));}
});

test('review122 dated assignment retains minimum measured waste at identical basket cash and walk',()=>{
 for(const reverseSlots of [false,true])for(const reverseIds of [false,true])for(const unknownEdible of [false,true]){
  const f=fixture();f.request.slots=[{id:'s1',portions:2,date:start},{id:'s2',portions:2,date:'2026-12-14'}];if(reverseSlots)f.request.slots.reverse();
  f.state.lots=[{id:'old-y',item:'y',quantity:100,zone:'køl',acquired:start,useBy:start,litresPerUnit:0}];if(unknownEdible)f.context.products.y.edibleGrams=false;
  f.offer('xa','x','a',200,100);f.offer('ya','y','a',200,100);
  if(reverseIds){f.context.entries=f.context.entries.map(e=>({...e,id:e.baseId==='meal-y'?'a-y':'z-x'}));f.request.eligibleRecipeIds=f.context.entries.map(e=>e.id);}
  const result=planJointWeek(f.state,f.request,f.context);assert.equal(result.exhaustive,true);assert.equal(result.evaluated,2);assert.ok(result.alternatives.length);for(const best of result.alternatives){assert.equal(best.status,'feasible');assert.equal(best.cashOre,200);assert.equal(best.route.totalMetres,200);assert.equal(best.wasteG,0);assert.equal(best.coverage.waste,true);assert.equal(best.rows.find(r=>r.date===start).meal.id,'meal-y');assert.equal(best.rows.find(r=>r.date==='2026-12-14').meal.id,'meal-x');}
 }
});
test('review122 deduplicates only opposite routes for the same exact dated assignment',()=>{
 for(const reverse of [false,true]){const f=fixture();f.request.slots=[{id:'s1',portions:2,date:start,lockedId:'meal-x'},{id:'s2',portions:2,date:'2026-12-14',lockedId:'meal-y'}];f.offer('xa','x','a',200,100);f.offer('yb','y','b',200,100);if(reverse){f.state.walking.metres.a.b=300;f.state.walking.metres.b.a=250;}
  const result=planJointWeek(f.state,f.request,f.context);assert.equal(result.exhaustive,true);assert.equal(result.evaluated,2);assert.equal(result.alternatives.length,1);const best=result.alternatives[0];assert.equal(best.route.totalMetres,750);assert.deepEqual(best.plan.storeOrder,reverse?['b','a']:['a','b']);assert.equal(new Set([...result.alternatives,...result.unverified].map(v=>v.key)).size,result.alternatives.length+result.unverified.length);
 }
});
