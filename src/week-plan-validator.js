import {planningRequest,canonical,checkPreference,cmp,nutrientNames} from './week-planning-contract.js';
import {allocationEligible,micros,volumeAt,validateInventory} from './inventory.js';
import {dailyDemands} from './recurring.js';
import {availableLots,validateShopping} from './shopping.js';
import {validatePriceHistory} from './pricing.js';
import {dateOffset} from './domain.js';
import {approvalStatus} from './recipe-household-helpers.js';
import {calendarDate} from './contracts.js';
const add=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error('Ugen overstiger den sikre talgrænse.');return n;};
const zero=()=>Object.fromEntries(nutrientNames.map(k=>[k,0]));
export function materializedWeekMeal(entry,portions,products){
 const meal=structuredClone(entry.materialize(portions));if(!meal||meal.portions!==portions||!Array.isArray(meal.inputs)||!meal.inputs.length||!meal.need)throw Error('Ugyldig opskriftsmaterialisering.');
 const totals={},slots=new Set();for(const i of meal.inputs){const p=products[i.item];if(!p||!(p.kind==='food'||p.food===true)||p.kind==='nonfood'||p.food===false||p.unit!==i.unit||p.form!==i.form||slots.has(i.slotId)||micros(i.quantity)<=0)throw Error('Ugyldig ingrediens eller form.');slots.add(i.slotId);totals[i.item]=add(totals[i.item]??0,micros(i.quantity));}
 if(canonical(Object.fromEntries(Object.entries(totals).map(([k,n])=>[k,n/1e6])))!==canonical(meal.need))throw Error('Ingredienslisten svarer ikke til behovet.');return meal;
}
// Reconstruct demands independently of optimizer/additionalNeeds. Fixed reservations first.
export function weekDemands(state,request,rows){
 const end=dateOffset(request.start,6),fixed=dailyDemands(state,request.start,7).map(d=>({id:d.id,date:d.date,need:{[d.item]:d.remaining},kind:'routine'}));
 const staples=Object.entries(state.staples).map(([item,q])=>({id:'staple:'+item,date:end,need:{[item]:q},kind:'staple'}));
 return [...fixed,...staples,...rows.slice().sort((a,b)=>cmp(a.date,b.date)||cmp(a.slotId,b.slotId)).map(r=>({id:r.slotId,date:r.date,need:r.meal.need,kind:'meal'}))];
}
function allocation(lots,item,q,day){
 let remaining=micros(q),valueOre=0;const uses=[];
 const eligible=lots.filter(l=>l.item===item&&allocationEligible(l,day)).sort((a,b)=>cmp(a.useBy||a.bestBefore||'9999',b.useBy||b.bestBefore||'9999')||cmp(a.acquired||'',b.acquired||'')||cmp(a.id,b.id));
 for(const lot of eligible){const n=Math.min(remaining,lot.micros);if(!n)continue;lot.micros-=n;lot.quantity=lot.micros/1e6;remaining-=n;uses.push({lotId:lot.id,item,quantity:n/1e6});if(lot.unitPrice==null)valueOre=null;else if(valueOre!==null)valueOre+=lot.unitPrice*n/1e6*100;}
 return {missing:remaining/1e6,uses,valueOre};
}
const asLots=xs=>xs.map(l=>({...l,micros:micros(l.quantity)}));
function execute(lots,demands){const allocations=[],missing={};let consumedValueOre=0;for(const d of demands)for(const [item,q]of Object.entries(d.need)){if(q===0)continue;const a=allocation(lots,item,q,d.date);if(a.missing)missing[item]=(missing[item]??0)+a.missing;allocations.push(...a.uses.map(u=>({...u,demandId:d.id,date:d.date})));if(a.valueOre===null)consumedValueOre=null;else if(consumedValueOre!==null)consumedValueOre+=a.valueOre;}return {allocations,missing,consumedValueOre};}
export function validateWeekPlan(state,rawRequest,plan,context){
 return validateNormalizedWeekPlan(state,planningRequest(state,rawRequest),plan,context);
}
// Only the internal cash baseline may have no dinners; public requests still need 1–7 slots.
export function validateWeekBaseline(state,rawRequest,basket,context){
 const request={...planningRequest(state,rawRequest),slots:[]};
 return validateNormalizedWeekPlan(state,request,{version:1,contextVersion:context.version,revision:state.revision,start:request.start,rows:[],basket},context);
}
function validateNormalizedWeekPlan(state,request,plan,context){
 validateInventory(state);validateShopping(state);validatePriceHistory(state,context.products);
 const inventoryTotals={};for(const l of state.lots)inventoryTotals[l.item]=add(inventoryTotals[l.item]??0,micros(l.quantity));
 const errors=[],unknown=[];const reject=(key,detail)=>errors.push({key,detail}),unverified=(key,detail)=>unknown.push({key,detail});
 if(plan.revision!==state.revision||plan.start!==request.start||plan.contextVersion!==context.version||!Array.isArray(plan.rows)||plan.rows.length!==request.slots.length||!Array.isArray(plan.basket)||plan.basket.length>1000)return {status:'infeasible',errors:[{key:'snapshot'}],unknown:[],cashOre:null,wasteG:null};
 const bases=new Set(),rows=[],nutrients=zero();let portions=0,meatG=0;
 for(let i=0;i<request.slots.length;i++){
  const slot=request.slots[i],row=plan.rows[i],entry=context.entries.find(e=>e.id===row.candidateId);
  if(!entry||entry.technicalEligible!==true||!request.eligibleRecipeIds.includes(entry.id)||approvalStatus(request.approvals,entry.baseId)!=='approved'||slot.lockedId!==undefined&&slot.lockedId!==entry.id||row.slotId!==slot.id||row.date!==slot.date){reject('eligibility-or-slot',slot.id);continue;}
  if(bases.has(entry.baseId))reject('distinct-base',entry.baseId);bases.add(entry.baseId);
  let meal;try{meal=materializedWeekMeal(entry,slot.portions,context.products);}catch(e){reject('materialization',e.message);continue;}
  if(canonical(meal)!==canonical(row.meal))reject('modified-snapshot',slot.id);
  const hard=checkPreference({...meal,planningDate:slot.date},entry,slot.hard,state);hard.blocked.forEach(k=>reject('preference:'+k,slot.id));hard.unknown.forEach(k=>unverified('preference:'+k,slot.id));
  const equipment=(entry.metadataFor?.(slot.portions)??entry.metadata)?.equipment;if(!Array.isArray(equipment))unverified('equipment',slot.id);else if(equipment.some(e=>!state.equipment.includes(e)))reject('equipment',slot.id);
  rows.push({...row,meal});portions+=meal.portions;
  if(meal.meatG==null)meatG=null;else if(!Number.isFinite(meal.meatG)||meal.meatG<0)reject('meat-value',slot.id);else if(meatG!==null)meatG+=meal.meatG;
  for(const k of nutrientNames){const n=meal.nutrition?.[k];if(n==null)nutrients[k]=null;else if(!Number.isFinite(n)||n<0)reject('nutrition-value',slot.id);else if(nutrients[k]!==null)nutrients[k]+=n;}
 }
 const original=availableLots(state),allLots=asLots(state.lots),simulated=asLots(original),demands=weekDemands(state,request,rows),end=dateOffset(request.start,6);
 // Original-only allocation independently decides target replenishment thresholds.
 const baseline=asLots(original);execute(baseline,demands);
 const purchased={},basketIds=new Set();let knownCashOre=0,estimatedCashOre=0,priceUnknown=false;
 for(const line of plan.basket){
  const p=context.products[line.item],quote=context.pack(line.item,request.start),facts=request.purchaseFacts[line.item]??{};
  if(!p||basketIds.has(line.item)||!quote||quote.unit!==p.unit||line.pack!==quote.pack||!Number.isSafeInteger(line.count)||line.count<1||line.count>1e6||!Number.isFinite(line.pack)||line.pack<=0||line.priceOre!==quote.priceOre){reject('package',line.item);continue;}
  basketIds.add(line.item);let q;try{q=micros(line.pack*line.count)/1e6;}catch{reject('package-quantity',line.item);continue;}
  if(['litresPerUnit','fixedLitres'].some(k=>quote[k]!==undefined&&quote[k]!==null&&(!Number.isFinite(quote[k])||quote[k]<0))||quote.useBy!==undefined&&quote.useBy!==''&&!calendarDate(quote.useBy)){reject('package-facts',line.item);continue;}
  purchased[line.item]=q;
  if(quote.priceOre===null||quote.priceVerified!==true)priceUnknown=true;
  if(quote.priceOre!==null){if(!Number.isSafeInteger(quote.priceOre)||quote.priceOre<0||!Number.isSafeInteger(quote.priceOre*line.count)){reject('price',line.item);continue;}estimatedCashOre=add(estimatedCashOre,quote.priceOre*line.count);if(quote.priceVerified===true)knownCashOre=add(knownCashOre,quote.priceOre*line.count);}
  const zone=facts.zone??quote.zone;if(!['køl','frys','skab'].includes(zone))unverified('purchase-storage',line.item);
  const lot={id:'planned-buy:'+line.item,item:line.item,quantity:q,micros:micros(q),zone:zone??'unknown',acquired:request.start,useBy:facts.useBy??quote.useBy??'',litresPerUnit:facts.litresPerUnit??quote.litresPerUnit??null,fixedLitres:(facts.fixedLitres??quote.fixedLitres??0)*line.count,unitPrice:quote.priceOre===null?null:quote.priceOre/100/line.pack};
  if(quote.proposedLots){if(!Array.isArray(quote.proposedLots)||!quote.proposedLots.length||quote.proposedLots.reduce((n,l)=>n+micros(l.quantity),0)!==micros(q)){reject('package-lots',line.item);continue;}for(const source of quote.proposedLots){if(source.item!==line.item||!['køl','frys','skab'].includes(source.zone)||source.useBy!==''&&!calendarDate(source.useBy)||source.acquired!==request.start||!source.id.startsWith('planned-buy:')||source.litresPerUnit!==null&&(!Number.isFinite(source.litresPerUnit)||source.litresPerUnit<0)||!Number.isFinite(source.fixedLitres)||source.fixedLitres<0){reject('package-lot-facts',line.item);continue;}const separate={...source,micros:micros(source.quantity)};allLots.push({...separate});simulated.push(separate);}}else{allLots.push({...lot});simulated.push(lot);}
 }
 const peaks=[];
 const checkCapacity=(lots,event)=>{const v=volumeAt(lots.filter(l=>l.zone!=='unknown'),state.capacity,state.containers);peaks.push({event,...v});if(v.exceeded.length)reject('capacity',v.exceeded);for(const z of Object.keys(state.capacity)){if(v.unknown[z].length||lots.some(l=>l.zone==='unknown'))unverified('capacity-unknown',z);}};
 const allocations=[];let consumedValueOre=0;
 for(const d of demands)for(const [item,q]of Object.entries(d.need)){if(q===0)continue;const a=allocation(simulated,item,q,d.date);if(a.missing){const detail={item,quantity:a.missing,date:d.date};if(!context.pack(item,request.start))unverified('package-unknown',detail);else reject('shortage',detail);}allocations.push(...a.uses.map(u=>({...u,demandId:d.id,date:d.date})));if(a.valueOre===null)consumedValueOre=null;else if(consumedValueOre!==null)consumedValueOre+=a.valueOre;}
 const eventDays=[...new Set([request.start,...demands.map(d=>d.date),...allLots.map(l=>l.acquired).filter(d=>d&&d>=request.start&&d<=end)])].sort(cmp);
 for(const slot of request.slots)if(slot.hard.stockItems?.length&&!allocations.some(a=>a.demandId===slot.id&&slot.hard.stockItems.includes(a.item)&&!a.lotId.startsWith('planned-buy:')))reject('preference:reserved-stock-item',slot.id);
 for(const day of eventDays)for(const after of [false,true]){const physical=allLots.filter(l=>!l.acquired||l.acquired<=day).map(l=>({...l,quantity:(micros(l.quantity)-allocations.filter(a=>a.lotId===l.id&&(after?a.date<=day:a.date<day)).reduce((n,a)=>n+micros(a.quantity),0))/1e6}));checkCapacity(physical,day+(after?':after':':arrival'));}
 for(const [item,t]of Object.entries(state.routines?.targets??{})){const prior=baseline.filter(l=>l.item===item&&allocationEligible(l,end)).reduce((n,l)=>add(n,l.micros),0)/1e6;const required=(prior<t.min||t.active)?t.target:t.min;const terminal=simulated.filter(l=>l.item===item&&allocationEligible(l,end)).reduce((n,l)=>add(n,l.micros),0)/1e6;if(terminal+1e-6<required){if(!context.pack(item,request.start))unverified('target-package-unknown',item);else reject('target-stock',item);}}
 for(const [item,m]of Object.entries(state.shopping.manual)){const remaining=m.quantity===null?null:Math.max(0,m.quantity-((state.shopping.fulfilled[item]??0)-(m.fulfilledBaseline??0)));if(remaining===null)unverified('manual-quantity',item);else if((purchased[item]??0)+1e-6<remaining){if(!context.pack(item,request.start))unverified('package-unknown',item);else reject('manual-purchase',item);}}
 for(const [item,status]of Object.entries(state.shopping.statuses))if(status==='Løbet tør'&&!state.shopping.suppressed.includes(item)&&!basketIds.has(item)&&!Object.hasOwn(state.shopping.manual,item))unverified('depleted-quantity',item);
 if(unknown.some(u=>u.key.includes('package-unknown')||u.key==='manual-quantity'||u.key==='depleted-quantity'))priceUnknown=true;
 if(request.budgetOre!==undefined){if(knownCashOre>request.budgetOre)reject('budget',knownCashOre);else if(priceUnknown)unverified('budget-price');}
 const testRange=(value,r,key)=>{if(value===null)unverified(key);else if(r.min!==undefined&&value<r.min-1e-8||r.max!==undefined&&value>r.max+1e-8)reject(key,value);};
 if(request.meatG)testRange(meatG,request.meatG,'meat');
 for(const [k,r]of Object.entries(request.nutritionPerServing??{}))testRange(nutrients[k]===null||!portions?null:nutrients[k]/portions,r,'nutrition:'+k);
 const projectedExpiry=[],terminal=[],retainedFrozen=[],unknownWaste=[];let wasteMicros=0;
 for(const lot of simulated){if(!lot.micros)continue;const p=context.products[lot.item],food=p?.kind!=='nonfood'&&p?.food!==false;
  if(food&&(!lot.useBy||lot.zone==='frys'||['unverified','excluded'].includes(lot.safetyStatus))){unknownWaste.push({id:lot.id,item:lot.item,reason:!lot.useBy?'no-declared-expiry':'frozen-or-unverified'});wasteMicros=null;}
  if(lot.useBy&&lot.useBy>=request.start&&lot.useBy<=end){projectedExpiry.push({id:lot.id,item:lot.item,quantity:lot.quantity,unit:p?.unit});if(!food)continue;if(p?.unit!=='g'||p.edibleGrams!==true)wasteMicros=null;else if(wasteMicros!==null)wasteMicros=add(wasteMicros,lot.micros);}
  else (lot.zone==='frys'?retainedFrozen:terminal).push({id:lot.id,item:lot.item,quantity:lot.quantity,unit:p?.unit});}
 if(state.shopping.unconfirmedLots.length)wasteMicros=null;
 return {status:errors.length?'infeasible':unknown.length?'unverified':'feasible',errors,unknown,revision:state.revision,rows,basket:structuredClone(plan.basket),cashOre:priceUnknown?null:knownCashOre,knownCashOre,estimatedCashOre,consumedValueOre,meatG,nutritionTotal:nutrients,nutritionPerServing:Object.fromEntries(nutrientNames.map(k=>[k,nutrients[k]===null||!portions?null:nutrients[k]/portions])),portions,allocations,projectedExpiry,wasteG:wasteMicros===null?null:wasteMicros/1e6,unknownWaste,terminal,retainedFrozen,capacityPeaks:peaks,certifiedFoodSafety:false};
}
