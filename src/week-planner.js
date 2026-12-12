import {searchWeekCandidates} from './week-candidate-search.js';
import {approvalStatus} from './recipe-household-helpers.js';
import {additionalNeeds} from './recurring.js';
import {micros} from './inventory.js';
import {planningRequest,canonical,checkPreference,cmp} from './week-planning-contract.js';
import {runtimePlanningContext} from './week-planning-adapter.js';
import {materializedWeekMeal,validateWeekPlan} from './week-plan-validator.js';
export {validateWeekPlan} from './week-plan-validator.js';
function basketForMeals(state,request,meals,context){
 const projection=additionalNeeds(state,meals,request.start,7),missing={...projection.missing};
 for(const [item,m]of Object.entries(state.shopping.manual))if(m.quantity!==null)missing[item]=Math.max(missing[item]??0,Math.max(0,m.quantity-((state.shopping.fulfilled[item]??0)-(m.fulfilledBaseline??0))));
 const basket=[],unknownItems=[];for(const item of Object.keys(missing).sort(cmp)){const q=missing[item],quote=context.pack(item,request.start);if(q<=0)continue;if(!quote){unknownItems.push(item);continue;}if(!Number.isFinite(quote.pack)||quote.pack<=0||quote.unit!==context.products[item]?.unit)throw Error('Pakningen har ukendt eller forkert enhed.');const count=Math.ceil(micros(q)/micros(quote.pack));basket.push({item,pack:quote.pack,count,priceOre:quote.priceOre});}
 return {basket,unknownItems};
}
export function constructWeekPlan(state,rawRequest,choices,context=runtimePlanningContext(state)){
 const request=planningRequest(state,rawRequest);
 const rows=request.slots.map((slot,i)=>{const entry=context.entries.find(e=>e.id===choices[i]);if(!entry)throw Error('Ukendt opskrift.');return {slotId:slot.id,date:slot.date,candidateId:entry.id,meal:materializedWeekMeal(entry,slot.portions,context.products)};});
 const {basket}=basketForMeals(state,request,rows.map(r=>({...r.meal,date:r.date})),context);
 return {version:1,contextVersion:context.version,revision:state.revision,start:request.start,rows,basket};
}
function dominates(a,b){return a.wasteG<=b.wasteG&&a.cashOre<=b.cashOre&&(a.wasteG<b.wasteG||a.cashOre<b.cashOre);}
export function planWeek(state,rawRequest,context=runtimePlanningContext(state)){
 context={...context,entries:[...context.entries].sort((a,b)=>cmp(a.id,b.id))};
 const request=planningRequest(state,rawRequest),seen=new Set();for(const e of context.entries){if(seen.has(e.id))throw Error('Gentaget kandidat-ID.');seen.add(e.id);}
 const reports=[],excluded=[];
 const slots=request.slots.map(slot=>({id:slot.id,portions:slot.portions,...(slot.lockedId===undefined?{}:{lockedId:slot.lockedId}),options:context.entries.filter(e=>request.eligibleRecipeIds.includes(e.id)).map(e=>{
  if(e.technicalEligible!==true||approvalStatus(request.approvals,e.baseId)!=='approved')return {id:e.id,baseId:e.baseId,technicalEligible:e.technicalEligible===true,householdApproved:false};
  const meal=materializedWeekMeal(e,slot.portions,context.products),hard=checkPreference({...meal,planningDate:slot.date},e,slot.hard,state);if(hard.blocked.length)excluded.push({slotId:slot.id,id:e.id,reasons:hard.blocked});
  return {id:e.id,baseId:e.baseId,technicalEligible:e.technicalEligible===true&&!hard.blocked.length,householdApproved:approvalStatus(request.approvals,e.baseId)==='approved'};
 })}));
 for(const slot of slots)if(slot.lockedId!==undefined&&!slot.options.some(o=>o.id===slot.lockedId))throw Error('Låst valg er ikke i det eksplicitte udvalg.');
 const search=searchWeekCandidates(slots,choices=>{
  const plan=constructWeekPlan(state,request,choices.map(c=>c.id),context),validation=validateWeekPlan(state,request,plan,context);
  const key=canonical(choices.map(c=>c.id)),soft=request.slots.map((s,i)=>checkPreference({...plan.rows[i].meal,planningDate:s.date},context.entries.find(e=>e.id===plan.rows[i].candidateId),s.soft,state));
  request.slots.forEach((s,i)=>{if(s.soft.stockItems?.length&&!validation.allocations.some(a=>a.demandId===s.id&&s.soft.stockItems.includes(a.item)&&!a.lotId.startsWith('planned-buy:'))){soft[i].matched=soft[i].matched.filter(k=>k!=='stockItems');if(!soft[i].blocked.includes('stockItems'))soft[i].blocked.push('stockItems');}});
  const groups=new Map();let unknownCuisine=0;for(const row of plan.rows){const cs=context.entries.find(e=>e.id===row.candidateId).metadata?.cuisines;if(!Array.isArray(cs))unknownCuisine++;else for(const c of cs)groups.set(c,(groups.get(c)??0)+1);}
  reports.push({key,plan,...validation,soft,cuisineSummary:{groups:[...groups.keys()].sort(cmp),repeated:[...groups].filter(([,n])=>n>1).map(([group,count])=>({group,count})),unknownSlots:unknownCuisine}});return {status:validation.status,cashOre:validation.cashOre,wasteG:validation.wasteG};
 },{maxEvaluations:request.maxEvaluations,maxNodes:request.maxNodes,limit:request.limit});
 const complete=reports.filter(r=>r.status==='feasible'&&r.cashOre!==null&&r.wasteG!==null),pareto=complete.filter(r=>!complete.some(other=>dominates(other,r))).sort((a,b)=>a.wasteG-b.wasteG||a.cashOre-b.cashOre||cmp(a.key,b.key));
 const feasible=reports.filter(r=>r.status==='feasible'),unverified=reports.filter(r=>r.status==='unverified').sort((a,b)=>cmp(a.key,b.key));
 return {version:1,revision:state.revision,start:request.start,contextVersion:context.version,search,pareto:pareto.slice(0,request.limit),alternatives:feasible.filter(r=>!pareto.includes(r)).slice(0,request.limit),unverified:unverified.slice(0,request.limit),rejections:reports.filter(r=>r.status==='infeasible').map(r=>({key:r.key,errors:r.errors})),excluded:[...search.excluded,...excluded,...request.eligibleRecipeIds.filter(id=>!seen.has(id)).sort(cmp).map(id=>({id,reason:'not-in-trusted-recipe-context'}))],evaluated:reports.length,exhaustive:search.exhaustive,globalOptimalityClaim:false,ranking:'Pareto of verified projected edible expiry and new cash among evaluated feasible plans; lexicographic waste then cash for display. Time is never scored.',assumptions:['Unscheduled slots use provisional distinct in-week model dates; actual cooking is independently reconciled.','One aggregate purchase at start; later arrivals and every capacity peak are revalidated.','Fixed seven-day reservations precede dinner allocations.']};
}
export function commonWeekBasket(state,rawRequest,plans,context=runtimePlanningContext(state)){
 const request=planningRequest(state,rawRequest);if(!Array.isArray(plans)||plans.length<2||plans.length>10)throw Error('Vælg 2–10 alternativer.');
 const lines=new Map();for(const plan of plans){const v=validateWeekPlan(state,request,plan,context);if(v.status!=='feasible')throw Error('Fælles kurv kræver kontrollerede, gennemførlige alternativer.');for(const line of plan.basket)if((lines.get(line.item)?.count??0)<line.count)lines.set(line.item,{...line});}
 const basket=[...lines.values()].sort((a,b)=>cmp(a.item,b.item)),validations=plans.map(p=>validateWeekPlan(state,request,{...p,basket},context));
 const distinctPlanKeys=[...new Set(plans.map(p=>canonical(p.rows.map(r=>context.entries.find(e=>e.id===r.candidateId).baseId).sort(cmp))))];if(distinctPlanKeys.length<2)throw Error('Ombytninger eller varianter af samme retudvalg er ikke forskellige menuer.');
 return {basket,validations,status:validations.every(v=>v.status==='feasible')?'feasible':validations.some(v=>v.status==='infeasible')?'infeasible':'unverified',distinctPlanKeys,globalOptimalityClaim:false};
}
export function suggestWeekSlot(state,rawRequest,slotId,selected={},context=runtimePlanningContext(state)){
 const request=planningRequest(state,rawRequest),target=request.slots.find(s=>s.id===slotId);if(!target||!selected||typeof selected!=='object'||Array.isArray(selected))throw Error('Ukendt slot.');
 if(Object.keys(selected).some(id=>!request.slots.some(s=>s.id===id)||id===slotId))throw Error('Ukendt eller modstridende valgt slot.');
 if(request.slots.some(s=>Object.hasOwn(selected,s.id)&&s.lockedId!==undefined&&selected[s.id]!==s.lockedId))throw Error('Et låst valg må ikke erstattes.');
 const fixed=request.slots.filter(s=>s.id!==slotId&&Object.hasOwn(selected,s.id)).map(s=>({...s,lockedId:selected[s.id]}));
 const baselineRequest={...request,slots:fixed},baseline=fixed.length?constructWeekPlan(state,baselineRequest,fixed.map(s=>s.lockedId),context):null;
 // Fixed goods still belong to the baseline when no dinner is selected.
 const fixedBasket=baseline?null:basketForMeals(state,request,[],context);
 const baselineCash=baseline?validateWeekPlan(state,baselineRequest,baseline,context).cashOre:fixedBasket.unknownItems.length||Object.values(state.shopping.manual).some(m=>m.quantity===null)||fixedBasket.basket.some(l=>l.priceOre===null||context.pack(l.item,request.start).priceVerified!==true)?null:fixedBasket.basket.reduce((n,l)=>n+l.priceOre*l.count,0);
 const suggestions=[];
 for(const entry of context.entries.filter(e=>(target.lockedId===undefined||e.id===target.lockedId)&&request.eligibleRecipeIds.includes(e.id)&&e.technicalEligible===true&&approvalStatus(request.approvals,e.baseId)==='approved').sort((a,b)=>cmp(a.id,b.id))){
  const partial={...request,slots:[...fixed,{...target,lockedId:entry.id}]},plan=constructWeekPlan(state,partial,[...fixed.map(s=>s.lockedId),entry.id],context),validation=validateWeekPlan(state,partial,plan,context);
  suggestions.push({id:entry.id,baseId:entry.baseId,variant:entry.variant??'',plan,validation,baselineCashOre:baselineCash,marginalCashOre:baselineCash===null||validation.cashOre===null?null:validation.cashOre-baselineCash});
 }
 return {suggestions,globalOptimalityClaim:false};
}
// For055: revalidate against current revision immediately before existing atomic plan-confirm.
// No stock, shopping, approval or household data are written by this conversion.
export function readyWeekSlots(state,request,plan,context=runtimePlanningContext(state)){
 const v=validateWeekPlan(state,request,plan,context);if(v.status!=='feasible')throw Error('Ugeforslaget kræver afklaring eller opfylder ikke de valgte krav.');
 return v.rows.map(r=>({instanceId:r.slotId,id:r.meal.id,portions:r.meal.portions,variant:r.meal.variant??'',date:r.date}));
}
