// Independent reviewer regression expectations against the exact, unmodified PR heads.
// Run: node --test goma125-regressions.mjs
// Set GOMA_REVIEW_ROOT to the parent containing pr49, pr50 and pr51 if needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve(process.env.GOMA_REVIEW_ROOT??'..');
const {createGomaPrototype}=await import(pathToFileURL(path.join(root,'pr49/review/goma-adapter-prototype.mjs')));
const {projectGomaCatalog}=await import(pathToFileURL(path.join(root,'pr51/review/goma-catalog-bridge.mjs')));
const {createRefreshPolicy}=await import(pathToFileURL(path.join(root,'pr50/review/goma-refresh-policy.mjs')));
const day='2026-03-10';
const registry=[{chain:'Netto',productId:'fixture-x',itemId:'x',form:'raw',quantity:500,unit:'g',basis:'net',skuId:'fixture-sku',label:'Syntetisk vare X'}];
const {skuId,label,...match}=registry[0];
const catalog={x:{id:'x',name:'Synthetic X',unit:'g',form:'raw',food:true}};
const row=(extra={})=>({productId:'fixture-x',name:label,storeName:'Netto',amount:0.5,unit:'kg',price:12.95,normalPrice:20,isOnSale:true,url:'https://goma.gg/dagligvarer/fixture-x/netto/fixture-x',validFrom:'2026-03-09',validTo:'2026-03-12',...extra});
async function batch(rows,mode='offers'){
 return createGomaPrototype({chains:['Netto'],reviewedMatches:[match],transport:async()=>({results:[mode==='offers'?{query:'fixture',totalCount:rows.length,currentOffers:rows,upcomingOffers:[]}:{query:'fixture',totalCount:rows.length,products:rows}]})}).lookup({mode,queries:['fixture'],fetchedOn:day});
}
const project=batches=>projectGomaCatalog({catalog,registry,batches,asOf:day,shoppingOn:day});

test('R1: quarantine propagates from exact identity to overlapping contradictory evidence',async()=>{
 const a=await batch([row()]);
 const b=await batch([row({price:1})],'prices');
 const c=await batch([row({price:5,validFrom:'2026-03-08',validTo:'2026-03-14'})],'prices');
 for(const inputs of [[a,b,c],[c,b,a],[b,a,c]]){
  assert.equal(project(inputs).candidates.length,0,'A/B conflict must not make conflicting overlapping C admissible');
 }
});
test('R2: adapter conflict cannot silently disappear at the bridge boundary',async()=>{
 const conflicting=await batch([row(),row({price:1})]);
 assert.equal(conflicting.rejected['conflicting-duplicate'],1);
 const otherTool=await batch([row()],'prices');
 assert.equal(project([conflicting,otherTool]).candidates.length,0,'known upstream conflict must remain quarantined or fail closed');
});
test('R3 advisory: quota nextAt must remain a safe integer or be explicitly unknown',()=>{
 const policy=createRefreshPolicy({enabled:true,scheduledAllowed:true,onDemandAllowed:true,maxCallsPerWindow:1,windowSeconds:1000,windowAnchor:0,minIntervalSeconds:10,maxTransientRetries:2,retryBaseSeconds:20,retryMaxSeconds:100,leaseSeconds:60});
 const now=Number.MAX_SAFE_INTEGER-100;
 let state=policy.reserve(policy.initial(now),{now,trigger:'scheduled',id:'edge'}).state;
 state=policy.finish(state,{now:now+1,id:'edge',sequence:1,outcome:'success'});
 const decision=policy.decision(state,now+10,'scheduled');
 assert.equal(decision.reason,'quota');
 assert.ok(decision.nextAt===null||Number.isSafeInteger(decision.nextAt),'never return unsafe retry timestamps');
});

