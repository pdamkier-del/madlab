import {gomaView} from './goma-evidence.js';
import {planWeek} from './week-planner.js';
import {runtimePlanningContext} from './week-planning-adapter.js';
// Reuse the existing recipe/stock/staple/package/capacity validator. Chain-only
// proposals are nonconfirmable even if every numerical calculation succeeds.
export function indicativeGomaWeek(state,request,base=runtimePlanningContext(state)){
 if(!state.goma?.enabled)return {candidates:[],scope:'chain',confirmedBasket:null};
 const view=gomaView(state,request.start,base.products);
 const chains=[...new Set(view.candidates.map(c=>c.chain))].sort(),sets=chains.map(c=>[c]);
 for(let i=0;i<chains.length;i++)for(let j=i+1;j<chains.length;j++)sets.push([chains[i],chains[j]]);
 const candidates=[];
 for(const subset of sets){
  const quotes=new Map();
  for(const c of view.candidates){
   if(!subset.includes(c.chain)||!['date-window-only','observed-on-shopping-day'].includes(c.timing))continue;
   const old=quotes.get(c.skuProposal.item);
   // Unknown newer evidence is not substituted with a historic/manual price.
   if(!old||c.priceOre!==null&&(old.priceOre===null||c.priceOre/c.skuProposal.net.quantity<old.priceOre/old.skuProposal.net.quantity))quotes.set(c.skuProposal.item,c);
  }
  const context={...base,pack:item=>{const c=quotes.get(item);return c?{item,unit:base.products[item].unit,pack:c.skuProposal.net.quantity/(['kg','l'].includes(c.skuProposal.unit)?1000:1),priceOre:c.priceOre,priceVerified:false,zone:base.products[item].zone??'skab',useBy:'',litresPerUnit:null}:null;}};
  const result=planWeek(state,request,context);
  for(const v of [...result.pareto,...result.alternatives,...result.unverified]){
   const sources=v.plan.basket.map(l=>quotes.get(l.item));
   const usedChains=[...new Set(sources.map(c=>c.chain))].sort();
   const key=JSON.stringify([v.plan.rows.map(r=>[r.slotId,r.date,r.candidateId,r.meal.portions]),v.plan.basket,sources.map(c=>c.evidenceId)]);
   if(candidates.some(c=>c.key===key))continue;
   const indicativeQuoteOre=v.plan.basket.every(l=>l.priceOre!==null)?v.plan.basket.reduce((sum,l)=>sum+l.count*l.priceOre,0):null;
   candidates.push({...v,indicativeQuoteOre,key,scope:'chain',status:'indicative',confirmedBasket:null,eligibleForConfirmedBasket:false,chains:usedChains,distanceMetres:null,priceCoverage:'incomplete-or-unknown',providerFreshness:'unknown',entitlement:'unknown',multibuy:'unknown',unknown:[...v.unknown,{key:'provider-chain-only'}]});
  }
 }
 candidates.sort((a,b)=>a.indicativeQuoteOre===null?b.indicativeQuoteOre===null?a.key.localeCompare(b.key):1:b.indicativeQuoteOre===null?-1:a.indicativeQuoteOre-b.indicativeQuoteOre||a.key.localeCompare(b.key));
 return {candidates:candidates.slice(0,3),scope:'chain',confirmedBasket:null,globalOptimalityClaim:false};
}
