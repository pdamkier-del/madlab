import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {cash,dish} from '../../src/domain.js';
import {shoppingRows} from '../../src/shopping.js';
import {parseBackup,serializeBackup} from '../../src/storage.js';
export async function pricingApi({edge,a,b,c,check}){
 const name='Synthetic recipe price API',created=await edge(a,{action:'create',name});assert.equal(created.status,200);const householdId=created.data.id;
 try{
 const invitation=await edge(a,{action:'invite',householdId,email:b.email});assert.equal(invitation.status,200);assert.equal((await edge(b,{action:'join',token:invitation.data.token})).status,200);
 const read=async user=>{const r=await edge(user,{action:'read',householdId});assert.equal(r.status,200);return r.data.state;};let state=await read(a);
 const make=(kind,payload,date='2026-12-11')=>({id:randomUUID(),date,kind,payload,expectedRevision:state.revision});
 const send=async(user,cmd)=>{const r=await edge(user,{action:'command',householdId,command:cmd});assert.equal(r.status,200,'pricing command failed: '+cmd.kind);state=r.data.state;return r;};
 const plan=portions=>make('plan-confirm',{slots:[{id:'rigatoni',instanceId:'shared-priced-meal',portions,variant:'tomat'}]});
 const sku={id:'shared-price-passata',item:'passata',label:'Synthetic500g',form:'siet',unit:'g',net:{quantity:500,unit:'g'},drained:null,basis:'net'};
 const observation=(id,cents,member=false)=>({id,skuId:sku.id,store:'Synthetic',priceCents:cents,currency:'DKK',observedOn:'2026-12-11',from:'2026-12-11',to:'2026-12-18',member,reference:'Synthetic actual HTTPS test',sourceType:'manual'});
 const record=o=>make('price-record',{sku,observation:o,select:true});
 await send(a,make('person-set',{id:'synthetic-person',name:'Synthetic'},'2026-12-10'));await send(a,{...plan(3),date:'2026-12-10'});await send(b,record(observation('shared-public',1200)));
 check('actual shared price registration preserves old routine anchor, known physical pack and unknown old quote',()=>{assert.equal(state.routines.anchor,'2026-12-10');assert.equal(state.plan.demandStart,'2026-12-10');const line=state.plan.basket.find(b=>b.item==='passata');assert.equal(line.pack,500);assert.equal(line.price,null);assert.equal(cash(state.plan.basket),null);assert.deepEqual(state.lots,[]);});
 state=await read(b);check('second authorized session reads same materialized inputs and immutable manual price facts',()=>{assert.deepEqual(state.plan.meals[0].inputs,dish('rigatoni',3,'tomat').inputs);assert.equal(state.priceBook.observations[0].priceCents,1200);});
 await send(b,make('price-select',{item:'passata',skuId:sku.id}));check('actual price-select does not roll old routine period',()=>assert.equal(state.routines.anchor,'2026-12-10'));
 await send(a,make('period-roll',{start:'2026-12-11'}));check('explicit actual period roll enables current known quote',()=>assert.equal(state.plan.basket.find(b=>b.item==='passata').price,12));
 await send(b,record(observation('shared-member',2000,true)));await send(a,make('settings-set',{fields:{member:true}}));check('actual same-day membership enables member quote in stored basket',()=>assert.equal(state.plan.basket.find(b=>b.item==='passata').price,20));
 await send(b,make('settings-set',{fields:{member:false}}));check('actual membership removal restores eligible earlier public quote',()=>assert.equal(state.plan.basket.find(b=>b.item==='passata').price,12));
 await send(b,record(observation('shared-unknown',null)));await send(a,plan(6));
 check('actual variant600g demand retains two500g packs and null cost without stock mutation',()=>{const line=state.plan.basket.find(b=>b.item==='passata');assert.equal(line.missing,600);assert.equal(line.count,2);assert.equal(line.price,null);assert.equal(state.plan.meals[0].need.passata,600);assert.deepEqual(state.lots,[]);});
 const before=structuredClone(state),bad=make('price-record',{sku:{...sku,net:{quantity:1,unit:'g'}},observation:observation('forged',1),select:true});assert.equal((await edge(b,{action:'command',householdId,command:bad})).status,400);
 check('actual immutable SKU edit rejects atomically',()=>assert.deepEqual(before,state));
 state=await read(a);assert.deepEqual(state,before);
 await send(b,make('purchase',{lines:shoppingRows(state).map(r=>({item:r.item,quantity:r.quantity,zone:'skab',price:null}))}));const purchased=structuredClone(state.lots),meal=state.plan.meals[0],cook=make('cook',{instanceId:meal.instanceId,portions:6,actual:meal.need,leftover:null});await send(a,cook);const repeated=await send(b,cook);
 check('actual priced/materialized cook replay consumes once and keeps400g usable remainder',()=>{assert.equal(repeated.data.replayed,true);assert.equal(state.lots.find(l=>l.item==='passata').quantity,400);assert.deepEqual(state.history.at(-1).meal.inputs,meal.inputs);assert.equal(state.history.at(-1).meal.materializationVersion,1);});
 check('actual materialized/priced application backup preserves exact facts',()=>assert.deepEqual(parseBackup(serializeBackup(state)),state));
 await send(b,make('undo-cook',{eventId:cook.id}));check('actual cross-feature undo restores exact purchased lots',()=>assert.deepEqual(state.lots,purchased));
 assert.equal((await edge(c,{action:'read',householdId})).status,403);check('outsider cannot read manual price or recipe history',()=>assert.ok(true));
 const exported=await edge(a,{action:'export',householdId});assert.equal(exported.status,200);check('actual owner export keeps new price facts and versioned recipe inputs',()=>{assert.deepEqual(exported.data.household.state,state);assert.equal(exported.data.schemaVersions.length,9);});
 const memberSku={...sku,id:'member-only-sku'};await send(a,make('price-record',{sku:memberSku,observation:{...observation('member-only-quote',1200,true),skuId:memberSku.id},select:true}));await send(a,plan(20));
 check('actual member-only price with no public fallback retains known pack but unknown cost',()=>{const line=state.plan.basket.find(b=>b.item==='passata');assert.equal(line.pack,500);assert.equal(line.count,2);assert.equal(line.price,null);assert.equal(line.skuId,memberSku.id);});
 const stocked=structuredClone(state.lots);await send(b,make('settings-set',{fields:{member:true}}));assert.equal(state.plan.basket.find(b=>b.item==='passata').price,12);await send(a,make('settings-set',{fields:{member:false}}));check('actual member-only toggle reprices both directions without stock mutation',()=>{assert.equal(state.plan.basket.find(b=>b.item==='passata').price,null);assert.deepEqual(state.lots,stocked);});
 const unknownSku={...sku,id:'unknown-basis-sku',basis:'unknown'};await send(b,make('price-record',{sku:unknownSku,observation:{...observation('unknown-basis-quote',1200),skuId:unknownSku.id},select:true}));
 check('actual unknown physical basis stays unsized demand despite known monetary quote',()=>{const line=state.plan.basket.find(b=>b.item==='passata');assert.equal(line.missing,1000);assert.equal(line.pack,1000);assert.equal(line.skuId,undefined);assert.equal(line.price,null);assert.deepEqual(state.lots,stocked);});
 }finally{assert.equal((await edge(a,{action:'delete',householdId,confirmName:name})).status,200,'pricing synthetic cleanup failed');}
}
