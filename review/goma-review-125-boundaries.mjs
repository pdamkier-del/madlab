import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const root=process.env.GOMA_REVIEW_ROOT;
if(!root)throw Error('Set GOMA_REVIEW_ROOT to exact review checkout parent');
const {createGomaPrototype}=await import(pathToFileURL(path.join(root,'pr49/review/goma-adapter-prototype.mjs')));
const {projectGomaCatalog}=await import(pathToFileURL(path.join(root,'pr51/review/goma-catalog-bridge.mjs')));
const {validateObservation}=await import(pathToFileURL(path.join(root,'pr51/src/pricing.js')));
const day='2026-03-10';
const registry=[{chain:'Netto',productId:'fixture-x',itemId:'x',form:'raw',quantity:500,unit:'g',basis:'net',skuId:'fixture-sku',label:'Syntetisk vare X'}];
const {skuId,label,...match}=registry[0];
const catalog={x:{id:'x',name:'Synthetic X',unit:'g',form:'raw',food:true}};
const date=n=>n===null?null:'2026-03-'+String(n).padStart(2,'0');
async function batch(interval,price,fetchedOn=day){
 const row={productId:'fixture-x',name:label,storeName:'Netto',amount:0.5,unit:'kg',price,normalPrice:20,isOnSale:true,url:'https://goma.gg/dagligvarer/fixture-x/netto/fixture-x',validFrom:date(interval[0]),validTo:date(interval[1])};
 return createGomaPrototype({chains:['Netto'],reviewedMatches:[match],transport:async()=>({results:[{query:'fixture',totalCount:1,products:[row]}]})}).lookup({mode:'prices',queries:['fixture'],fetchedOn});
}
const solve=batches=>projectGomaCatalog({catalog,registry,batches,asOf:day,shoppingOn:day});
const intervals=[[null,null],[8,12],[9,14],[12,16],[15,17]];
let cases=0;
for(const a of intervals)for(const b of intervals)for(const x of [1,12])for(const y of [1,12]){
 // Independent finite-calendar enumeration, not the bridge overlap expression.
 const inInterval=(t,i)=>(i[0]===null||t>=i[0])&&(i[1]===null||t<=i[1]);
 const overlap=Array.from({length:31},(_,i)=>i+1).some(t=>inInterval(t,a)&&inInterval(t,b));
 const same=JSON.stringify(a)===JSON.stringify(b);
 const expected=x!==y&&overlap?0:same?1:2;
 const A=await batch(a,x),B=await batch(b,y);
 for(const inputs of [[A,B],[B,A]]){
  const before=JSON.stringify(inputs);
  const out=solve(inputs);
  assert.equal(out.candidates.length,expected,JSON.stringify({a,b,x,y}));
  assert.equal(out.confirmedBasket,null);
  assert.equal(out.coverage,'incomplete-or-unknown');
  for(const candidate of out.candidates){
   assert.equal(candidate.confirmedLocal,false);
   assert.equal(candidate.eligibleForConfirmedBasket,false);
   assert.throws(()=>validateObservation(candidate));
  }
  assert.equal(JSON.stringify(inputs),before);
  cases++;
 }
}
const A=await batch([8,12],12);
for(const rejected of [{unknown:1},{'conflicting-duplicate':0},{'conflicting-duplicate':'1'},{'row-money':400},null,[],{'row-money':Infinity}]){
 assert.throws(()=>solve([{...A,rejected}]),/bridge-rejection-summary/);cases++;
}
const tainted={...A,observations:[],rejected:{'conflicting-duplicate':1}};
const historic=await batch([8,12],12,'2026-03-09');
for(const inputs of [[tainted,A,historic],[historic,A,tainted],[A,tainted,A]]){
 const out=solve(inputs);
 assert.equal(out.candidates.filter(c=>c.fetchedOn===day).length,0);
 assert.equal(out.candidates.length,inputs.includes(historic)?1:0);
 assert.equal(out.confirmedBasket,null);cases++;
}
console.log(cases+' independent interval/order/rejection-day cases passed');

