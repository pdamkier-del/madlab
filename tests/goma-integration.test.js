import test from 'node:test';
import assert from 'node:assert/strict';
import {gomaFixture,memoryService,start,config} from './fixtures/goma-integration.js';
import {applyCommand} from '../src/household.js';
import {gomaView,localGomaOffers,validateGoma} from '../src/goma-evidence.js';
import {createGomaRunner} from '../src/goma-runner.js';
import {planJointWeek,validateJointPlan,localOffers} from '../src/joint-basket.js';
import {indicativeGomaWeek} from '../src/goma-planning.js';
import {parseBackup,serializeBackup,blank} from '../src/storage.js';
import {mockGomaTransport} from '../src/goma-ui.js';
import {runtimeGomaFixture} from './fixtures/runtime-goma.js';
import {readFile} from 'node:fs/promises';
const refresh=s=>s.runner().refresh({mode:'prices',queries:['synthetic'],date:start});
const reserve=(s,id='request',now=100)=>({id,date:start,kind:'goma-reserve',expectedRevision:s.revision,payload:{now,trigger:'on-demand',requestId:id,epoch:s.goma.epoch}});

test('126 default off, explicit setup is synthetic-only and cannot reset quotas',()=>{
 assert.equal(blank().goma,undefined);
 const f=gomaFixture(),g=f.state.goma;
 assert.equal(g.mode,'synthetic-only');assert.equal(g.policy.used,0);
 assert.throws(()=>validateGoma({...g,mode:'live'},f.context.products));
 assert.throws(()=>applyCommand(f.state,{id:'again',date:start,kind:'goma-setup',expectedRevision:f.state.revision,payload:{grantId:g.grantId,configuration:config,registry:g.registry,localEvidence:[],now:100}}));
 const disabled=applyCommand(f.state,{id:'off',date:start,kind:'goma-enable',expectedRevision:f.state.revision,payload:{enabled:false}});
 assert.throws(()=>applyCommand(disabled,reserve(disabled)));
 assert.throws(()=>createGomaRunner({transport:{mode:'live',call(){}}}));
});
test('126 end-to-end committed mock reservation, adapter, history, catalog, local joint plan',async()=>{
 const f=gomaFixture(),s=memoryService(f.state),initial=s.state;await refresh(s);
 const state=s.state;assert.equal(s.calls,1);assert.equal(state.goma.policy.used,1);assert.equal(state.goma.batches.length,1);
 assert.deepEqual(state.lots,initial.lots);assert.deepEqual(state.plan,initial.plan);assert.deepEqual(state.priceBook,initial.priceBook);assert.deepEqual(state.shopping,initial.shopping);
 assert.equal(gomaView(state,start,f.context.products).candidates.length,4);
 assert.equal(localGomaOffers(state,start,f.context.products).length,4);
 const result=planJointWeek(state,{...f.request,revision:state.revision},f.context);
 assert.ok(result.alternatives.length>0);assert.ok(result.alternatives.length<=3);
 const best=[...result.alternatives].sort((a,b)=>a.cashOre-b.cashOre)[0];
 assert.equal(best.rows[0].meal.id,'meal-y');assert.equal(best.cashOre,500);
 assert.ok(best.storeBasket.every(d=>d.source.startsWith('synthetic:')));
 assert.equal(validateJointPlan(state,{...f.request,revision:state.revision},best.plan,f.context).status,'feasible');
 assert.deepEqual(s.state, state); // Search and validation are pure.
});
test('126 offers change actual approved recipe selection, locks and individual portions remain',async()=>{
 for(const [prices,winner]of [[[1000,500],'meal-y'],[[100,2000],'meal-x']]){
  const f=gomaFixture({prices}),s=memoryService(f.state);await refresh(s);const state=s.state,request={...f.request,revision:state.revision};
  const results=planJointWeek(state,request,f.context).alternatives;
  assert.equal([...results].sort((a,b)=>a.cashOre-b.cashOre)[0].rows[0].meal.id,winner);
  const locked={...request,slots:[{id:'slot',portions:3,lockedId:'meal-x'}]};
  const out=planJointWeek(state,locked,f.context);assert.ok(out.alternatives.length);assert.equal(out.alternatives[0].rows[0].meal.portions,3);assert.equal(out.alternatives[0].rows[0].meal.id,'meal-x');
 }
});
test('126 exhaustive two-store pack enumeration matches independent arithmetic including multibuy',async()=>{
 const f=gomaFixture();f.state.goma.localEvidence.forEach(a=>{a.priceOre=a.chain==='Netto'?600:500;a.multibuy=a.chain==='Netto'?{count:2,priceCents:700}:null;});
 const s=memoryService(f.state);await refresh(s);const state=s.state;
 for(const portions of[2,3,4]){
  const request={...f.request,revision:state.revision,slots:[{id:'slot',portions,lockedId:'meal-x'}]};
  let oracle=Infinity;for(let a=0;a<5;a++)for(let b=0;b<5;b++)if((a+b)*200>=portions*100)oracle=Math.min(oracle,Math.floor(a/2)*700+(a%2)*600+b*500);
  const out=planJointWeek(state,request,f.context);assert.equal(out.exhaustive,true);assert.equal(Math.min(...out.alternatives.map(v=>v.cashOre)),oracle);
  assert.ok(out.alternatives.every(v=>v.route.storeIds.length<=2));
 }
});
test('126 grants shared scope: concurrent reservation CAS and replay cannot double dispatch',async()=>{
 const f=gomaFixture(),s=memoryService(f.state);
 const a=reserve(f.state,'a'),b=reserve(f.state,'b');
 const results=await Promise.allSettled([s.commit(a),s.commit(b)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const ack=await s.commit(a);assert.equal(ack.replayed,true);assert.equal(s.state.goma.policy.used,1);assert.equal(s.calls,0);
 const restarted=memoryService(parseBackup(serializeBackup(s.state)));await assert.rejects(refresh(restarted),/in-flight/);assert.equal(restarted.calls,0);
});
test('126 uncertain expired lease remains charged after backup/restart and quota window rollover',async()=>{
 const f=gomaFixture(),s=memoryService(f.state);await s.commit(reserve(f.state));
 const restarted=memoryService(parseBackup(serializeBackup(s.state)));restarted.setNow(2000);
 await assert.rejects(refresh(restarted),/uncertain-call/);assert.equal(restarted.calls,0);assert.equal(restarted.state.goma.policy.pending.id,'request');
});
test('126 durable ACK required; optimistic/offline reservation never invokes transport',async()=>{
 const f=gomaFixture();let calls=0;
 const runner=createGomaRunner({readCommitted:async()=>f.state,commit:async()=>({committed:false}),transport:{mode:'synthetic-only',call:async()=>{calls++;}},clock:()=>100,id:()=> 'id'});
 await assert.rejects(runner.refresh({mode:'prices',queries:['synthetic'],date:start}),/durable/);assert.equal(calls,0);
});
test('126 revocation after dispatch rejects result; re-enable does not resurrect pending lease',async()=>{
 const f=gomaFixture(),s=memoryService(f.state),base=mockGomaTransport(f.state.goma,start);
 const transport={mode:'synthetic-only',call:async r=>{const state=s.state;await s.commit({id:'revoke',date:start,kind:'goma-enable',expectedRevision:state.revision,payload:{enabled:false}});return base.call(r);}};
 await assert.rejects(s.runner(transport).refresh({mode:'prices',queries:['synthetic'],date:start}),/revoked/);
 assert.equal(s.state.goma.batches.length,0);assert.equal(s.state.goma.policy.used,1);
 const state=s.state;await s.commit({id:'enable-again',date:start,kind:'goma-enable',expectedRevision:state.revision,payload:{enabled:true}});s.setNow(200);
 await assert.rejects(refresh(s),/uncertain-call/);assert.equal(s.calls,1);
});
test('126 Retry-After, retry bounds, unauthorized and schema failures are persisted without payload logs',async()=>{
 for(const status of[429,503,401,'schema']){
  const f=gomaFixture(),s=memoryService(f.state),transport={mode:'synthetic-only',async call(){throw {status,retryAfterSeconds:90,message:'NEVER-PERSIST-RAW'};}};
  await s.runner(transport).refresh({mode:'prices',queries:['synthetic'],date:start});
  const state=s.state;assert.equal(state.goma.policy.used,1);assert.equal(state.goma.batches.length,0);assert.ok(!serializeBackup(state).includes('NEVER-PERSIST-RAW'));
  if([429,503].includes(status)){assert.equal(state.goma.policy.blockedUntil,status===429?190:120);s.setNow(110);await assert.rejects(refresh(s),/backoff/);}else assert.equal(state.goma.policy.disabledReason,status===401?'authorization':'schema');
 }
});
test('126 unknown quota, invalid clock and grant replay fail closed',async()=>{
 const f=gomaFixture(),s=memoryService(f.state);
 await s.runner({mode:'synthetic-only',call:async()=>{throw {status:429};}}).refresh({mode:'prices',queries:['synthetic'],date:start});
 assert.equal(s.state.goma.policy.disabledReason,'quota-unknown');s.setNow(2000);await assert.rejects(refresh(s),/quota-unknown/);
 assert.throws(()=>applyCommand(f.state,reserve(f.state,'backwards',99)),/clock/);
});
test('126 chain-only evidence cannot become local/manual/confirmed even when prices are zero',async()=>{
 const f=gomaFixture(),s=memoryService(f.state);s.state;
 const state=structuredClone(f.state);state.goma.localEvidence=[];
 const store=memoryService(state),mock=mockGomaTransport(f.state.goma,start);await store.runner(mock).refresh({mode:'prices',queries:['synthetic'],date:start});
 const current=store.state;assert.equal(gomaView(current,start,f.context.products).candidates.length,4);assert.deepEqual(localGomaOffers(current,start,f.context.products),[]);
 assert.equal(planJointWeek(current,{...f.request,revision:current.revision},f.context).alternatives.length,0);
 const indicative=indicativeGomaWeek(current,{...f.request,revision:current.revision},f.context);assert.ok(indicative.candidates.length);
 assert.ok(indicative.candidates.every(v=>v.cashOre===null&&v.eligibleForConfirmedBasket===false&&v.distanceMetres===null&&v.chains.length<=2));
 assert.deepEqual(current.priceBook,state.priceBook);assert.deepEqual(current.lots,state.lots);
});
test('126 freshness, entitlement, multibuy and changed catalog stay unknown or quarantined',async()=>{
 const f=gomaFixture(),s=memoryService(f.state);await refresh(s);
 assert.deepEqual(gomaView(s.state,'2026-12-12',f.context.products).candidates,[]);
 for(const field of['freshUntil','entitlement','multibuy','litresPerPack','useBy']){
  const state=s.state;state.goma.localEvidence.forEach(a=>a[field]=field==='freshUntil'?'2026-12-12':field==='entitlement'||field==='multibuy'?'unknown':field==='useBy'?'':null);
  if(field==='freshUntil'){assert.throws(()=>validateGoma(state.goma,f.context.products));continue;}
  assert.equal(localGomaOffers(state,start,f.context.products).length,0);
 }
 const changed=structuredClone(f.context.products);changed.x.form='different';assert.ok(gomaView(s.state,start,changed).candidates.every(c=>c.skuProposal.item!=='x'));
});

test('126 reviewed adapter, bridge and refresh policy promoted without algorithm changes',async()=>{
 for(const [a,b]of [['goma-adapter-prototype.mjs','goma-adapter.js'],['goma-catalog-bridge.mjs','goma-catalog-bridge.js'],['goma-refresh-policy.mjs','goma-refresh-policy.js']]){
  const normalize=s=>s.replace(/\r\n/g,'\n');
  assert.equal(normalize(await readFile(new URL('../review/'+a,import.meta.url),'utf8')),normalize(await readFile(new URL('../src/'+b,import.meta.url),'utf8')));
 }
});
test('126 cross-batch conflict is durable and never resurrected by later clean updates',async()=>{
 const f=gomaFixture(),s=memoryService(f.state);await refresh(s);s.setNow(110);
 const conflicting=mockGomaTransport(f.state.goma,start),transport={mode:'synthetic-only',async call(r){const result=await conflicting.call(r);result.results[0].products[0].price=1;return result;}};
 await s.runner(transport).refresh({mode:'prices',queries:['synthetic'],date:start});assert.equal(gomaView(s.state,start,f.context.products).status,'conflict');assert.equal(localGomaOffers(s.state,start,f.context.products).length,0);
 s.setNow(120);await refresh(s);const restored=parseBackup(serializeBackup(s.state));assert.equal(gomaView(restored,start,f.context.products).status,'conflict');assert.equal(restored.goma.batches.length,3);
});
test('126 versioned backup migration preserves absence, history, manual prices and rejects foreign schema',async()=>{
 const absent=blank();assert.equal(parseBackup(serializeBackup(absent)).goma,undefined);
 const f=gomaFixture(),s=memoryService(f.state);await refresh(s);const restored=parseBackup(serializeBackup(s.state));assert.deepEqual(restored,s.state);
 const bad=structuredClone(restored);bad.goma.version=2;assert.throws(()=>parseBackup(JSON.stringify(bad)));
 const forged=structuredClone(restored);forged.goma.credential='no';assert.throws(()=>parseBackup(JSON.stringify(forged)));
});

test('126 zero is a genuine mock price while unknown never becomes a free basket',async()=>{
 for(const price of[0,null]){
  const f=gomaFixture(),state=f.state;state.goma.localEvidence.forEach(a=>a.priceOre=price);
  const s=memoryService(state);await refresh(s);const current=s.state;
  const out=planJointWeek(current,{...f.request,revision:current.revision},f.context);
  if(price===0){assert.ok(out.alternatives.length);assert.equal(out.alternatives[0].cashOre,0);}else{assert.equal(out.alternatives.length,0);assert.ok(out.unverified.length);assert.equal(out.unverified[0].cashOre,null);}
 }
});

test('126 a later rejected row cannot recover an older known price on the same day',async()=>{
 const f=gomaFixture(),s=memoryService(f.state);await refresh(s);s.setNow(110);
 const mock=mockGomaTransport(f.state.goma,start),transport={mode:'synthetic-only',async call(r){const result=await mock.call(r);result.results[0].products[0].price=-1;return result;}};
 await s.runner(transport).refresh({mode:'prices',queries:['synthetic'],date:start});
 const view=gomaView(s.state,start,f.context.products);assert.equal(view.status,'review-required');assert.equal(view.candidates.length,0);assert.equal(localGomaOffers(s.state,start,f.context.products).length,0);
});

test('126 failed or unfinished newer refresh does not silently reuse the earlier successful evidence',async()=>{
 const f=gomaFixture(),s=memoryService(f.state);await refresh(s);assert.ok(localGomaOffers(s.state,start,f.context.products).length);
 s.setNow(110);await s.runner({mode:'synthetic-only',async call(){return {malformed:true};}}).refresh({mode:'prices',queries:['synthetic'],date:start});
 assert.equal(s.state.goma.batches.length,1);assert.equal(gomaView(s.state,start,f.context.products).status,'review-required');assert.equal(localGomaOffers(s.state,start,f.context.products).length,0);
});

test('126 provider observation IDs cannot shadow a pre-existing manual observation',async()=>{
 const f=gomaFixture(),sku={id:'manual-collision',item:'x',label:'Synthetic manual',form:'synthetic',unit:'g',net:{quantity:200,unit:'g'},drained:null,basis:'net'};
 const observation={id:'goma:local-0',skuId:sku.id,store:'Synthetic A',priceCents:0,currency:'DKK',observedOn:start,from:start,to:'2027-01-01',member:false,reference:'Synthetic manual only',sourceType:'manual',local:{storeId:'a',zone:'køl',useBy:'2027-01-01',litresPerPack:0.1}};
 const state=applyCommand(f.state,{id:'manual-before-provider',date:start,kind:'price-record',expectedRevision:f.state.revision,payload:{sku,observation,select:false}}),s=memoryService(state);
 await refresh(s);const offers=localOffers(s.state,start,f.context.products);
 assert.equal(offers.filter(o=>o.observation.id===observation.id).length,1);
 assert.equal(offers.find(o=>o.observation.id===observation.id).observation.sourceType,'manual');
 assert.deepEqual(s.state.priceBook,state.priceBook);
});

test('126 capacity/budget, reservations and two distinct individually portioned dishes use existing validator',async()=>{
 const f=gomaFixture(),s=memoryService(f.state);await refresh(s);let state=s.state;
 const request={...f.request,revision:state.revision,slots:[{id:'one',portions:2,lockedId:'meal-x'},{id:'two',portions:3,lockedId:'meal-y'}]};
 let out=planJointWeek(state,request,f.context);assert.ok(out.alternatives.length);assert.equal(out.alternatives[0].portions,5);
 assert.deepEqual(out.alternatives[0].rows.map(r=>r.meal.portions),[2,3]);
 assert.equal(planJointWeek(state,{...request,budgetOre:1},f.context).alternatives.length,0);
 state.capacity={'køl':0.01};assert.equal(planJointWeek(state,request,f.context).alternatives.length,0);
 state=s.state;state.lots=[{id:'stock-x',item:'x',quantity:200,zone:'køl',acquired:start,useBy:'2027-01-01',litresPerUnit:0}];state.staples={x:200};
 const fixed={...request,slots:[{id:'one',portions:2,lockedId:'meal-x'}]};
 out=planJointWeek(state,fixed,f.context);assert.ok(out.alternatives.length);assert.ok(out.alternatives[0].storeBasket.some(l=>l.item==='x'&&l.count>0));assert.equal(state.lots[0].quantity,200);
});

test('126 four-batch retention bound stops dispatch instead of deleting evidence or resetting quota',async()=>{
 const f=gomaFixture(),s=memoryService(f.state);
 for(const now of[100,110,120,130]){s.setNow(now);await refresh(s);}
 s.setNow(2000);await assert.rejects(refresh(s));assert.equal(s.calls,4);assert.equal(s.state.goma.batches.length,4);
});

test('126 mock timeout halts uncertain call without retry or ingestion',async()=>{
 const f=gomaFixture();f.state.goma.configuration.leaseSeconds=1;const s=memoryService(f.state);
 await s.runner({mode:'synthetic-only',call:()=>new Promise(()=>{})}).refresh({mode:'prices',queries:['synthetic'],date:start});
 assert.equal(s.state.goma.policy.disabledReason,'uncertain-call');assert.equal(s.calls,1);assert.equal(s.state.goma.batches.length,0);
});

test('126 wrong completion sequence is atomic; lease and quota survive rejection',async()=>{
 const f=gomaFixture(),s=memoryService(f.state);await s.commit(reserve(f.state));const before=s.state;
 await assert.rejects(s.commit({id:'wrong',date:start,kind:'goma-finish',expectedRevision:before.revision,payload:{now:101,requestId:'request',sequence:99,epoch:before.goma.epoch,outcome:'schema',retryAfterSeconds:null,batch:null}}),/lease/);
 assert.deepEqual(s.state,before);
});

test('126 refresh preserves a previously confirmed real runtime meal and manual shopping',async()=>{
 const f=runtimeGomaFixture(),id=f.request.eligibleRecipeIds[0];
 let state=applyCommand(f.state,{id:'prior-plan',date:start,kind:'plan-confirm',expectedRevision:f.state.revision,payload:{slots:[{id,instanceId:'prior-meal',portions:2}]}});
 state=applyCommand(state,{id:'manual',date:start,kind:'manual-set',expectedRevision:state.revision,payload:{item:Object.keys(state.plan.meals[0].need)[0],quantity:5,note:'synthetic note'}});
 state=applyCommand(state,{id:'enabled',date:start,kind:'goma-enable',expectedRevision:state.revision,payload:{enabled:true}});
 const before=structuredClone(state),s=memoryService(state);s.setNow(state.goma.policy.lastNow+10);await refresh(s);
 for(const key of['plan','shopping','history','lots','priceBook'])assert.deepEqual(s.state[key],before[key]);
});
