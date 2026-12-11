import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../src/data.js';
import {blank,parseBackup,serializeBackup} from '../src/storage.js';
import {materializePlan,applyCommand} from '../src/household.js';
import {emptyRoutines} from '../src/recurring.js';
import {shoppingRows} from '../src/shopping.js';
import {packFor,cash,basketLots,plan} from '../src/domain.js';
import {validateCommand} from '../src/contracts.js';
import {emptyPriceBook,validateSku,validateObservation,validatePriceBook,applyPriceCommand,unitPrice,compareUnitPrices,observationStatus,manualPack,centsFromInput} from '../src/pricing.js';
const date='2026-12-11';
const sku=(id='sku-pasta',item='pasta',quantity=500,unit='g')=>({id,item,label:'Syntetisk pakning',form:catalog[item]?.form??null,unit:catalog[item]?.unit??'g',net:{quantity,unit},drained:null,basis:'net'});
const observation=(s,id='price-1',priceCents=2000)=>({id,skuId:s.id,store:'Syntetisk butik',priceCents,currency:'DKK',observedOn:date,from:date,to:'2026-12-18',member:false,reference:'Manuelt syntetisk testtal',sourceType:'manual'});
const cmd=(s,kind,payload,id=kind+'-'+s.revision)=>({id,kind,date,expectedRevision:s.revision,payload});
const record=(state,product,obs=observation(product),select=true,id)=>applyCommand(state,cmd(state,'price-record',{sku:product,observation:obs,select},id));
test('SKU is distinct from ingredient variant; g/kg, ml/l and counted units compare without density inference',()=>{
 const a=sku(),b=sku('sku-half-kg','pasta',0.5,'kg');validateSku(a,catalog);validateSku(b,catalog);
 const oa=observation(a),ob=observation(b);assert.equal(unitPrice(a,oa).value,40);assert.equal(compareUnitPrices({sku:a,observation:oa},{sku:b,observation:ob}),0);
 const oil=sku('oil','olie',0.5,'l');validateSku(oil,catalog);assert.equal(unitPrice(oil,observation(oil)).unit,'l');assert.equal(unitPrice(oil,observation(oil)).value,40);
 assert.throws(()=>validateSku({...oil,net:{quantity:500,unit:'g'}},catalog));
 const unresolved={...oil,basis:'unknown',net:{quantity:500,unit:'g'}};validateSku(unresolved,catalog);assert.equal(unitPrice(unresolved,observation(unresolved)),null);
 assert.equal(compareUnitPrices({sku:a,observation:oa},{sku:oil,observation:observation(oil)}),null);
});
test('drained beans use explicit240g, not400g brine/net weight, and incompatible states reject',()=>{
 const s={...sku('beans','kikaert',400),drained:{quantity:240,unit:'g'},basis:'drained'};validateSku(s,catalog);assert.equal(unitPrice(s,observation(s,'bean-price',1200)).value,50);
 assert.throws(()=>validateSku({...s,basis:'net'},catalog));assert.throws(()=>validateSku({...s,drained:null},catalog));assert.throws(()=>validateSku({...s,drained:{quantity:500,unit:'g'}},catalog));
 assert.throws(()=>validateSku({...s,item:'tomat',form:catalog.tomat.form},catalog));
});
test('unknown price is null; explicit zero is a manual free price; cents and malformed source metadata are strict',()=>{
 const s=sku();assert.equal(centsFromInput(''),null);assert.equal(centsFromInput('0'),0);assert.equal(centsFromInput('19.95'),1995);
 for(const x of['-1','1.234','1e3','NaN'])assert.throws(()=>centsFromInput(x));
 assert.equal(unitPrice(s,observation(s,'unknown',null)),null);assert.equal(unitPrice(s,observation(s,'free',0)).value,0);
 for(const changes of[{priceCents:NaN},{priceCents:0.1},{currency:'EUR'},{sourceType:'official-verified'},{actor:'injected'}])assert.throws(()=>validateObservation({...observation(s),...changes}));
});
test('dates are inclusive, future/expired/membership prices stay separate and cannot mask as current',()=>{
 const s=sku(),o={...observation(s),observedOn:'2026-12-09',from:'2026-12-10',to:'2026-12-12',member:true};
 assert.equal(observationStatus(o,'2026-12-08',true),'not-yet-observed');assert.equal(observationStatus(o,'2026-12-09',true),'future');assert.equal(observationStatus(o,'2026-12-10',true),'current');assert.equal(observationStatus(o,'2026-12-12',false),'membership-required');assert.equal(observationStatus(o,'2026-12-13',true),'expired');
 let state=record(blank(),s,o);assert.equal(packFor('pasta',state,date).price,null);state={...state,member:true};assert.equal(packFor('pasta',state,date).price,20);assert.equal(packFor('pasta',state,'2026-12-13').price,null);
 assert.throws(()=>record(blank(),s,{...o,observedOn:'2026-12-12'}));
});
test('price commands are atomic, immutable, idempotent and do not change actual stock',()=>{
 const s=sku(),c=cmd(blank(),'price-record',{sku:s,observation:observation(s),select:true},'record-once'),state=applyCommand(blank(),c),before=serializeBackup(state);
 assert.deepEqual(state.lots,[]);assert.equal(applyCommand(state,c),state);assert.equal(state.priceBook.observations.length,1);
 assert.throws(()=>record(state,{...s,net:{quantity:1000,unit:'g'}},observation(s,'changed')));assert.throws(()=>record(state,s));assert.equal(serializeBackup(state),before);
 const next=record(state,s,observation(s,'price-2',2500),false);assert.equal(next.priceBook.observations.length,2);assert.equal(packFor('pasta',next,date).price,25);assert.equal(state.priceBook.observations[0].priceCents,2000);
});
test('price history and SKU snapshots survive backup; inconsistent edits reject without replacing original',()=>{
 const state=record(blank(),sku()),original=serializeBackup(state);assert.deepEqual(parseBackup(original),state);
 for(const mutate of[s=>s.priceBook.observations[0].priceCents=1,s=>s.priceBook.skus['sku-pasta'].net.quantity=1,s=>s.events=[],s=>s.priceBook.version=2,s=>delete s.priceBook]){const changed=structuredClone(state);mutate(changed);assert.throws(()=>parseBackup(JSON.stringify(changed)));}
 assert.deepEqual(parseBackup(original),state);assert.equal(Object.hasOwn(parseBackup(serializeBackup(blank())),'priceBook'),false);
});
test('selected unknown/expired product never silently falls back to illustrative prices; clearing selection is explicit',()=>{
 const s=sku(),state=record(blank(),s,observation(s,'missing',null));assert.equal(manualPack(state,'pasta',date).selected,true);assert.equal(packFor('pasta',state,date).price,null);
 const cleared=applyCommand(state,cmd(state,'price-select',{item:'pasta',skuId:null}));assert.equal(packFor('pasta',cleared,date).source,'Illustrativ pris');assert.equal(cleared.priceBook.observations.length,1);
 assert.throws(()=>applyCommand(state,cmd(state,'price-select',{item:'tomat',skuId:s.id})));
});
test('reprice changes planned package cost while preserving manual shopping and actual lots',()=>{
 let state=applyCommand(blank(),cmd(blank(),'manual-set',{item:'salt',quantity:11,note:'Bevar mig',store:''}));state=applyCommand(state,cmd(state,'plan-confirm',{slots:[{id:'rigatoni',instanceId:'m',portions:2}]}));
 const before=structuredClone(state),s=sku('tomato-pack','tomat',500),next=record(state,s,observation(s,'tomato-price',1200));
 const line=next.plan.basket.find(b=>b.item==='tomat');assert.equal(line.pack,500);assert.equal(line.price,12);assert.equal(line.count,1);assert.deepEqual(next.shopping.manual,before.shopping.manual);assert.deepEqual(next.lots,before.lots);assert.deepEqual(next.plan.meals,before.plan.meals);
});
test('new observations cannot backfill a past plan date or silently advance the household period',()=>{
 const old=applyCommand(blank(),{id:'old-plan',kind:'plan-confirm',date:'2026-12-10',expectedRevision:0,payload:{slots:[{id:'rigatoni',instanceId:'old-meal',portions:2}]}}),s=sku('new-tomato-price','tomat',500),next=record(old,s,observation(s,'new-today',1200));
 assert.equal(next.plan.start,'2026-12-10');assert.equal(next.plan.basket.find(b=>b.item==='tomat').price,null);assert.equal(packFor('tomat',next,date).price,12);assert.deepEqual(next.lots,old.lots);
 const replanned=applyCommand(next,cmd(next,'plan-confirm',{slots:[{id:'rigatoni',instanceId:'new-meal',portions:2}]}));assert.equal(replanned.plan.start,date);assert.equal(replanned.plan.basket.find(b=>b.item==='tomat').price,12);
});
test('custom nonfood packs use declared piece counts and cannot become weight/nutrition conversions',()=>{
 const state=blank();state.custom.cloths={name:'Syntetiske klude',unit:'stk',food:false};
 const s={id:'cloth-pack',item:'cloths',label:'Syntetiske klude',form:null,unit:'stk',net:{quantity:6,unit:'stk'},drained:null,basis:'net'},next=record(state,s,observation(s,'cloth-price',1995));
 assert.equal(unitPrice(s,next.priceBook.observations[0]).unit,'stk');assert.equal(packFor('cloths',next,date).pack,6);assert.throws(()=>validateSku({...s,net:{quantity:500,unit:'g'}},{...catalog,...state.custom}));
});
test('nested command injection rejects before mutation; manual literal notes remain inert data',()=>{
 const s=sku(),payload={sku:s,observation:observation(s),select:true},state=blank();
 for(const mutate of[p=>p.sku.actor='x',p=>p.sku.net.image='x',p=>p.observation.actor='x',p=>p.select='true']){const p=structuredClone(payload);mutate(p);const c=cmd(state,'price-record',p);assert.throws(()=>validateCommand(c));assert.throws(()=>applyCommand(state,c));}
 const text='<img src=x onerror=alert(1)>',next=record(state,{...s,label:text},{...observation(s),reference:text});assert.equal(parseBackup(serializeBackup(next)).priceBook.skus[s.id].label,text);
});
test('later unknown observations supersede earlier known quotes, without lookahead or deleting history',()=>{
 const s=sku();let state=record(blank(),s,observation(s,'first'));state=record(state,s,observation(s,'later',null),false);assert.equal(packFor('pasta',state,date).price,null);assert.equal(state.priceBook.observations.length,2);
 assert.equal(manualPack(state,'pasta','2026-12-10').pack.price,null);
});
test('bounded append-only price history rejects overflow without silently deleting observations',()=>{
 const s=sku(),book=emptyPriceBook();book.skus[s.id]=s;book.observations=Array.from({length:1000},(_,i)=>observation(s,'obs-'+i));validatePriceBook(book,catalog);
 const before=JSON.stringify(book);assert.throws(()=>applyPriceCommand({priceBook:book},{id:'overflow',kind:'price-record',date,payload:{sku:s,observation:observation(s,'too-many'),select:false}},catalog));assert.equal(JSON.stringify(book),before);
});

test('review R1: known packages survive unknown costs and strict budgets exclude incomplete quotes',()=>{
 for(const [portions,quantity]of [[2,500],[6,1000]]){
  const product=sku('tomato-review','tomat',500),priced=record(blank(),product,observation(product,'unknown-review',null));
  const state=applyCommand(priced,cmd(priced,'plan-confirm',{slots:[{id:'rigatoni',instanceId:'review-meal',portions}]}));
  const line=state.plan.basket.find(b=>b.item==='tomat');assert.equal(line.pack*line.count,quantity);assert.equal(line.skuId,product.id);assert.equal(line.price,null);
  assert.equal(shoppingRows(state).find(r=>r.item==='tomat').cost,null);assert.equal(cash(state.plan.basket),null);assert.equal(basketLots([line],date)[0].unitPrice,null);
  const options={count:1,portions,start:date,locked:[{id:'rigatoni',portions,variant:''}]};
  assert.equal(plan(priced,{...options,budget:100000}).length,0);assert.equal(cash(plan(priced,options)[0].basket),null);
 }
 const product={...sku(),basis:'unknown'},state=record(blank(),product);assert.equal(packFor('pasta',state,date),null);
});
test('review R2: price-only actions preserve routine period; explicit roll advances it',()=>{
 let state=blank();state.routines={...emptyRoutines(),anchor:'2026-12-10'};
 state=applyCommand(state,{...cmd(state,'plan-confirm',{slots:[{id:'rigatoni',instanceId:'old-routine-meal',portions:2}]}),date:'2026-12-10'});
 const product=sku('routine-tomato','tomat',500);state=record(state,product);
 assert.equal(state.routines.anchor,'2026-12-10');assert.equal(state.plan.demandStart,'2026-12-10');assert.equal(state.plan.basket.find(b=>b.item==='tomat').price,null);
 state=applyCommand(state,cmd(state,'price-select',{item:'tomat',skuId:product.id}));assert.equal(state.routines.anchor,'2026-12-10');assert.equal(state.plan.basket.find(b=>b.item==='tomat').price,null);
 state=applyCommand(state,cmd(state,'period-roll',{start:date}));assert.equal(state.routines.anchor,date);assert.equal(state.plan.basket.find(b=>b.item==='tomat').price,20);
});
test('review R3: same-day membership changes reprice stored basket in both directions',()=>{
 for(const nonmember of[false,true]){
  const product=sku('member-tomato','tomat',500);let state=blank();state.member=true;
  if(nonmember)state=record(state,product,observation(product,'public-price',2500));
  state=record(state,product,{...observation(product,'member-price'),member:true});state=applyCommand(state,cmd(state,'manual-set',{item:'salt',quantity:11,note:'keep',store:''}));state=applyCommand(state,cmd(state,'plan-confirm',{slots:[{id:'rigatoni',instanceId:'member-meal',portions:2}]}));
  const original=structuredClone(state);state=applyCommand(state,cmd(state,'settings-set',{fields:{member:false}}));assert.equal(state.plan.basket.find(b=>b.item==='tomat').price,nonmember?25:null);assert.equal(shoppingRows(state).find(r=>r.item==='tomat').cost,nonmember?25:null);
  assert.deepEqual(state.lots,original.lots);assert.deepEqual(state.shopping.manual,original.shopping.manual);assert.equal(state.plan.demandStart,original.plan.demandStart);
  state=applyCommand(state,cmd(state,'settings-set',{fields:{member:true}}));assert.equal(state.plan.basket.find(b=>b.item==='tomat').price,20);
 }
});

test('review R1 exact300/600g demands round to500/1000g while unknown basis remains unsized',()=>{
 for(const [need,purchase]of[[300,500],[600,1000]]){
  const product=sku(),state=record(blank(),product,observation(product,'exact-unknown',null));state.staples.pasta=need;
  const basket=materializePlan(state,[{id:'linser',instanceId:'exact-demand',portions:2}],'exact-plan',date).basket;
  const line=basket.find(b=>b.item==='pasta');assert.equal(line.pack*line.count,purchase);assert.equal(line.price,null);assert.equal(line.skuId,product.id);
 }
});
