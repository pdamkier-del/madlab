import test from 'node:test';
import assert from 'node:assert/strict';
import {createGomaPrototype} from '../review/goma-adapter-prototype.mjs';
import {createRefreshPolicy} from '../review/goma-refresh-policy.mjs';
import {projectGomaCatalog} from '../review/goma-catalog-bridge.mjs';
import {validateSku,validateObservation} from '../src/pricing.js';

// Test-only composition. No scheduler, network, token or application state wiring.
const day='2026-03-10';
const registry=[{chain:'Netto',productId:'fixture-x',itemId:'x',form:'raw',quantity:500,unit:'g',basis:'net',skuId:'fixture-sku',label:'Syntetisk vare X'}];
const {skuId,label,...match}=registry[0];
const catalog={x:{id:'x',name:'Synthetic X',unit:'g',form:'raw',food:true}};
const row=(extra={})=>({productId:'fixture-x',name:label,storeName:'Netto',amount:0.5,unit:'kg',price:12.95,normalPrice:20,isOnSale:true,url:'https://goma.gg/dagligvarer/fixture-x/netto/fixture-x',validFrom:'2026-03-09',validTo:'2026-03-12',...extra});
const configuration={enabled:true,scheduledAllowed:true,onDemandAllowed:true,maxCallsPerWindow:2,windowSeconds:1000,windowAnchor:0,minIntervalSeconds:10,maxTransientRetries:2,retryBaseSeconds:20,retryMaxSeconds:100,leaseSeconds:60};
const project=batches=>projectGomaCatalog({catalog,registry,batches,asOf:day,shoppingOn:day});

test('125 combined: mock reservation -> adapter -> catalog remains indicative and nonmanual',async()=>{
 const policy=createRefreshPolicy(configuration);
 const initial=policy.initial(10);
 const reserved=policy.reserve(initial,{now:10,trigger:'on-demand',id:'request-1'});
 assert.equal(reserved.allowed,true);
 assert.equal(reserved.state.used,1);
 let calls=0;
 const adapter=createGomaPrototype({chains:['Netto'],reviewedMatches:[match],transport:async request=>{
  calls++;assert.equal(request.name,'search_offers');
  return {results:[{query:'fixture',totalCount:1,currentOffers:[row()],upcomingOffers:[]}]};
 }});
 const batch=await adapter.lookup({mode:'offers',queries:['fixture'],fetchedOn:day});
 const projected=project([batch]);
 assert.equal(projected.candidates.length,1);
 assert.equal(validateSku(projected.candidates[0].skuProposal,catalog).id,skuId);
 assert.throws(()=>validateObservation(projected.candidates[0]));
 assert.equal(projected.candidates[0].eligibleForConfirmedBasket,false);
 assert.equal(projected.candidates[0].providerFreshness,'unknown');
 assert.equal(projected.confirmedBasket,null);
 const finished=policy.finish(reserved.state,{now:11,id:'request-1',sequence:1,outcome:'success'});
 assert.equal(finished.lastSuccess,11);
 assert.equal(calls,1);
 assert.equal(initial.used,0);
});

test('125 combined: two charged mock lookups cannot resurrect upstream conflicting evidence',async()=>{
 const policy=createRefreshPolicy(configuration);
 let state=policy.initial(10),calls=0;
 const adapter=createGomaPrototype({chains:['Netto'],reviewedMatches:[match],transport:async request=>{
  calls++;
  const rows=request.name==='search_offers'?[row(),row({price:1})]:[row()];
  return {results:[request.name==='search_offers'?{query:'fixture',totalCount:rows.length,currentOffers:rows,upcomingOffers:[]}:{query:'fixture',totalCount:rows.length,products:rows}]};
 }});
 const batches=[];
 for(const [mode,now,id] of [['offers',10,'offers'],['prices',20,'prices']]){
  const decision=policy.reserve(state,{now,trigger:'on-demand',id});
  assert.equal(decision.allowed,true);
  batches.push(await adapter.lookup({mode,queries:['fixture'],fetchedOn:day}));
  state=policy.finish(decision.state,{now:now+1,id,sequence:decision.state.pending.sequence,outcome:'success'});
 }
 assert.equal(batches[0].rejected['conflicting-duplicate'],1);
 const out=project(batches);
 assert.equal(out.candidates.length,0);
 assert.equal(out.confirmedBasket,null);
 assert.equal(out.rejected['upstream-conflicting-duplicate'],1);
 const third=policy.reserve(state,{now:30,trigger:'scheduled',id:'third'});
 assert.equal(third.allowed,false);
 assert.equal(third.reason,'quota');
 assert.equal(calls,2); // The test caller never invokes transport after denial.
});

test('125 combined: transitive conflict taint survives all three-batch input orders',async()=>{
 const adapterFor=rows=>createGomaPrototype({chains:['Netto'],reviewedMatches:[match],transport:async()=>({results:[{query:'fixture',totalCount:rows.length,products:rows}]})});
 const A=await adapterFor([row()]).lookup({mode:'prices',queries:['fixture'],fetchedOn:day});
 const B=await adapterFor([row({price:1})]).lookup({mode:'prices',queries:['fixture'],fetchedOn:day});
 const C=await adapterFor([row({price:5,validFrom:'2026-03-08',validTo:'2026-03-14'})]).lookup({mode:'prices',queries:['fixture'],fetchedOn:day});
 for(const input of [[A,B,C],[A,C,B],[B,A,C],[B,C,A],[C,A,B],[C,B,A]])assert.equal(project(input).candidates.length,0);
});

test('125 combined: corrected extreme quota boundary stays denied with unknown nextAt',()=>{
 const policy=createRefreshPolicy({...configuration,maxCallsPerWindow:1});
 const now=Number.MAX_SAFE_INTEGER-100;
 const reservation=policy.reserve(policy.initial(now),{now,trigger:'scheduled',id:'edge'});
 const completed=policy.finish(reservation.state,{now:now+1,id:'edge',sequence:1,outcome:'success'});
 const denied=policy.decision(completed,now+10,'on-demand');
 assert.equal(denied.allowed,false);assert.equal(denied.reason,'quota');assert.equal(denied.nextAt,null);
});

