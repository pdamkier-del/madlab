import test from 'node:test';
import assert from 'node:assert/strict';
import {projectGomaCatalog} from '../review/goma-catalog-bridge.mjs';
import {createGomaPrototype} from '../review/goma-adapter-prototype.mjs';
import {validateSku,validateObservation} from '../src/pricing.js';
function runBridgeChecks(project){
 const day="2026-03-10",chain="Netto",productId="fixture-x",label="Syntetisk vare X";
 const catalog={x:{id:"x",name:"Syntetisk råvare",unit:"g",form:"raw",food:true}};
 const reg={chain,productId,itemId:"x",form:"raw",quantity:500,unit:"g",basis:"net",skuId:"fixture-sku",label};
 const row=(extra={})=>({provider:"goma",scope:"chain",chain,productId,label,reference:"https://goma.gg/dagligvarer/fixture-x/netto/syntetisk-vare-x",fetchedOn:day,providerUpdatedAt:null,kind:"offer",section:"current",from:"2026-03-09",to:"2026-03-12",temporal:"date-window-current",currency:"DKK",priceOre:1295,normalOre:2000,pack:{quantity:500,unit:"g"},match:{status:"reviewed-exact",itemId:"x",form:"raw",basis:"net"},freshness:"unknown",entitlement:"unknown",multibuy:"unknown",confirmedLocal:false,eligibleForConfirmedBasket:false,reviewReasons:["chain-only"],...extra});
 const batch=(observations,mode="offers",fetchedOn=day)=>({provider:"goma",mode,fetchedOn,scope:"chain",coverage:"incomplete-or-unknown",freshness:"unknown",confirmedLocal:false,groups:[],observations,rejected:{}});
 const solve=(obs=[row()],options={})=>project({catalog,registry:[reg],batches:[batch(obs)],asOf:day,shoppingOn:day,...options});
 const checks=[],check=(n,v)=>{if(!v)throw Error(n);checks.push(n)},throws=(n,f,c)=>{try{f()}catch(e){check(n,e.message===c);return}throw Error(n)};
 const prior=JSON.stringify({catalog,reg});
 let o=solve(),v=o.candidates[0];
 check("valid catalog SKU proposal",v.skuProposal.id==="fixture-sku"&&v.skuProposal.net.quantity===500&&v.skuProposal.item==="x"&&v.skuProposal.basis==="net");
 check("no mutation",JSON.stringify({catalog,reg})===prior);
 check("chain only, no confirmed basket",v.confirmedLocal===false&&v.eligibleForConfirmedBasket===false&&o.confirmedBasket===null);
 check("no manual price observation",!Object.hasOwn(v,"sourceType")&&!Object.hasOwn(v,"local"));
 check("no inferred entitlement/freshness",v.entitlement==="unknown"&&v.providerFreshness==="unknown"&&v.multibuy==="unknown");
 check("current date window is not fresh proof",v.timing==="date-window-only"&&v.priceOre===1295);
 check("expired on shopping date",solve([row()],{shoppingOn:"2026-03-13"}).candidates[0].timing==="expired");
 check("upcoming on shopping date",solve([row({section:"upcoming",from:"2026-03-11",to:"2026-03-15"})]).candidates[0].timing==="future");
 check("missing validity remains unknown",solve([row({from:null,to:null})]).candidates[0].timing==="unknown-validity");
 check("unknown price not zero",solve([row({priceOre:null})]).candidates[0].priceOre===null);
 check("zero remains explicit",solve([row({priceOre:0})]).candidates[0].priceOre===0);
 check("review registry required",solve([row()],{registry:[]}).rejected["unreviewed-match"]===1);
 check("forged exact match rejected",solve([row({match:{status:"reviewed-exact",itemId:"other",form:"raw",basis:"net"}})]).rejected["unreviewed-match"]===1);
 check("changed label rejected",solve([row({label:"Syntetisk ændret vare"})]).rejected["changed-label"]===1);
 check("changed packaging rejected",solve([row({pack:{quantity:400,unit:"g"}})]).rejected["changed-pack"]===1);
 check("missing packaging rejected",solve([row({pack:null})]).rejected["changed-pack"]===1);
 check("deleted item rejected",solve([row()],{catalog:{}}).rejected["catalog-mismatch"]===1);
 check("changed catalog form rejected",solve([row()],{catalog:{x:{...catalog.x,form:"cooked"}}}).rejected["catalog-mismatch"]===1);
 check("mass-volume mismatch rejected",solve([row()],{catalog:{x:{...catalog.x,unit:"ml"}}}).rejected["catalog-mismatch"]===1);
 check("kg catalog retains original unit",solve([row()],{catalog:{x:{...catalog.x,unit:"kg"}}}).candidates[0].skuProposal.unit==="kg");
 check("drained basis not inferred from net",solve([row({match:{status:"reviewed-exact",itemId:"x",form:"drænet",basis:"net"}})],{catalog:{x:{...catalog.x,form:"drænet"}},registry:[{...reg,form:"drænet"}]}).rejected["catalog-mismatch"]===1);
 check("forged local rejected",solve([row({confirmedLocal:true})]).rejected["invalid-observation"]===1);
 check("forged freshness rejected",solve([row({freshness:"current"})]).rejected["invalid-observation"]===1);
 check("wrong scope rejected",solve([row({scope:"store"})]).rejected["invalid-observation"]===1);
 check("wrong currency rejected",solve([row({currency:"EUR"})]).rejected["invalid-observation"]===1);
 check("extra observation fields rejected",solve([row({token:"fixture-secret"})]).rejected["invalid-observation"]===1);
 check("negative price rejected",solve([row({priceOre:-1})]).rejected["invalid-observation"]===1);
 check("exact duplicates collapse",solve([row(),row()]).candidates.length===1);
 o=solve([],{batches:[batch([row()]),batch([row({section:"comparison"})],"prices")]});
 check("same evidence across tools collapses",o.candidates.length===1&&o.candidates[0].sections.join(",")==="comparison,current");
 o=solve([],{batches:[batch([row()]),batch([row({section:"comparison",priceOre:100})],"prices")]});
 check("cross-tool conflict quarantined",o.candidates.length===0&&o.rejected["conflicting-evidence"]===1);
 o=solve([],{batches:[batch([row()]),batch([row({section:"comparison",from:null,to:null,priceOre:100})],"prices")]});
 check("overlapping incomplete window conflict quarantined",o.candidates.length===0&&o.rejected["overlapping-conflict"]===2);
 o=solve([row(),row({section:"upcoming",from:"2026-03-13",to:"2026-03-15",priceOre:100})]);
 check("nonoverlap future campaign retained",o.candidates.length===2);
 o=solve([],{batches:[batch([row({kind:"ordinary",section:"comparison",from:null,to:null})],"prices")],shoppingOn:"2026-03-11"});
 check("ordinary not presumed valid tomorrow",o.candidates[0].timing==="historical-ordinary");
 throws("duplicate registry",()=>solve([row()],{registry:[reg,reg]}),"bridge-registry-duplicate");
 throws("future fetch rejected",()=>solve([],{batches:[batch([],"offers","2026-03-11")]}),"bridge-batch");
 throws("shopping before evaluation rejected",()=>solve([row()],{shoppingOn:"2026-03-09"}),"bridge-input");
 check("no full coverage claim for empty data",solve([]).coverage==="incomplete-or-unknown"&&solve([]).candidates.length===0);
 return checks;
}
test('synthetic Goma catalog bridge guards',()=>{const checks=runBridgeChecks(projectGomaCatalog);console.log(checks.length+' synthetic catalog bridge assertions passed');for(const c of checks)console.log('PASS '+c);});
test('Goma mock to catalog proposal matches actual pricing SKU contract without manual observation',async()=>{
 const catalog={x:{id:'x',name:'Synthetic X',unit:'g',form:'raw',food:true}};
 const registry=[{chain:'Netto',productId:'fixture-x',itemId:'x',form:'raw',quantity:500,unit:'g',basis:'net',skuId:'fixture-sku',label:'Syntetisk vare X'}];
 const {skuId,label,...match}=registry[0];
 const adapter=createGomaPrototype({chains:['Netto'],reviewedMatches:[match],transport:async()=>({results:[{query:'fixture',totalCount:1,currentOffers:[{productId:'fixture-x',name:label,storeName:'Netto',amount:0.5,unit:'kg',price:12.95,isOnSale:true,url:'https://goma.gg/dagligvarer/fixture-x/netto/fixture-x',validFrom:'2026-03-09',validTo:'2026-03-12'}],upcomingOffers:[]}]})});
 const b=await adapter.lookup({mode:'offers',queries:['fixture'],fetchedOn:'2026-03-10'});
 const before=JSON.stringify({catalog,registry,b});
 const result=projectGomaCatalog({catalog,registry,batches:[b],asOf:'2026-03-10',shoppingOn:'2026-03-10'});
 assert.equal(result.candidates.length,1);
 assert.equal(validateSku(result.candidates[0].skuProposal,catalog).id,skuId);
 assert.throws(()=>validateObservation(result.candidates[0]));
 assert.equal(result.candidates[0].eligibleForConfirmedBasket,false);
 assert.equal(result.confirmedBasket,null);
 assert.equal(JSON.stringify({catalog,registry,b}),before);
});


test('125 R1: exact-conflict taint survives overlap resolution in all input orders',async()=>{
 const day='2026-03-10';
 const registry=[{chain:'Netto',productId:'fixture-x',itemId:'x',form:'raw',quantity:500,unit:'g',basis:'net',skuId:'fixture-sku',label:'Syntetisk vare X'}];
 const {skuId,label,...match}=registry[0];
 const catalog={x:{id:'x',name:'Synthetic X',unit:'g',form:'raw',food:true}};
 const row=(extra={})=>({productId:'fixture-x',name:label,storeName:'Netto',amount:0.5,unit:'kg',price:12.95,normalPrice:20,isOnSale:true,url:'https://goma.gg/dagligvarer/fixture-x/netto/fixture-x',validFrom:'2026-03-09',validTo:'2026-03-12',...extra});
 async function batch(rows,mode='offers',fetchedOn=day){
  return createGomaPrototype({chains:['Netto'],reviewedMatches:[match],transport:async()=>({results:[mode==='offers'?{query:'fixture',totalCount:rows.length,currentOffers:rows,upcomingOffers:[]}:{query:'fixture',totalCount:rows.length,products:rows}]})}).lookup({mode,queries:['fixture'],fetchedOn});
 }
 const project=batches=>projectGomaCatalog({catalog,registry,batches,asOf:day,shoppingOn:day});
 const a=await batch([row()]),b=await batch([row({price:1})],'prices'),c=await batch([row({price:5,validFrom:'2026-03-08',validTo:'2026-03-14'})],'prices');
 for(const inputs of [[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]]){
  const before=JSON.stringify(inputs),result=project(inputs);
  assert.equal(result.candidates.length,0);
  assert.equal(result.rejected['conflicting-evidence'],1);
  assert.equal(result.rejected['overlapping-conflict'],1);
  assert.equal(JSON.stringify(inputs),before);
 }
 const samePrice=await batch([row({validFrom:'2026-03-08',validTo:'2026-03-14'})],'prices');
 assert.equal(project([a,b,samePrice]).candidates.length,0);
 const disjoint=await batch([row({price:5,validFrom:'2026-03-15',validTo:'2026-03-17'})],'prices');
 assert.equal(project([a,b,disjoint]).candidates[0].from,'2026-03-15');
 const linked=await batch([row({price:5,validFrom:'2026-03-14',validTo:'2026-03-16'})],'prices');
 assert.equal(project([a,b,c,linked]).candidates.length,0);
 assert.equal(project([a,a,b,c]).candidates.length,0);
 const conflicting=await batch([row(),row({price:1})]);
 assert.equal(conflicting.rejected['conflicting-duplicate'],1);
 for(const inputs of [[conflicting,a],[a,conflicting],[a,conflicting,a]]){
  const result=project(inputs);
  assert.equal(result.candidates.length,0);
  assert.equal(result.rejected['upstream-conflicting-duplicate'],1);
  assert.equal(result.rejected['upstream-conflict-day'],1);
 }
 const old=await batch([row()],'prices','2026-03-09');
 const historical=project([old,conflicting,a]);
 assert.equal(historical.candidates.length,1);
 assert.equal(historical.candidates[0].fetchedOn,'2026-03-09');
 assert.equal(historical.candidates[0].eligibleForConfirmedBasket,false);
 assert.equal(historical.confirmedBasket,null);
 for(const rejected of [null,[],{'conflicting-duplicate':0},{'conflicting-duplicate':'1'},{'conflicting-duplicate':-1},{'conflicting-duplicate':401},{unknown:1}]){
  assert.throws(()=>project([{...a,rejected}]),/bridge-rejection-summary/);
 }
 const unknown=project([{...a,rejected:{'row-money':1}}]);
 assert.equal(unknown.candidates.length,1);
 assert.equal(unknown.coverage,'incomplete-or-unknown');
});
