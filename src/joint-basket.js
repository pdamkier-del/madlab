import {localGomaOffers} from './goma-evidence.js';
import {shape,safeId,calendarDate} from './contracts.js';
import {priceBook,validatePriceHistory,usablePack,observationStatus} from './pricing.js';
import {walkingRoute,walkingRoutes,validateWalking} from './walking.js';
import {planningRequest,canonical,cmp} from './week-planning-contract.js';
import {materializedWeekMeal,validateWeekPlan} from './week-plan-validator.js';
import {runtimePlanningContext} from './week-planning-adapter.js';
import {approvalStatus} from './recipe-household-helpers.js';
import {combinedShoppingNeeds} from './purchase-needs.js';
import {micros} from './inventory.js';
const fail=()=>{throw Error('Butikskurven er ændret eller kræver afklaring. Beregn igen.');};
// Latest admissible observation per physical store/SKU, including an explicit unknown
// superseding an older known price. Chain-only observations never imply local stock.
export function localOffers(state,date,products){
 validateWalking(state.walking);validatePriceHistory(state,products);const book=priceBook(state),map=new Map();
 for(const o of book.observations){if(!o.local||!state.walking?.stores.some(s=>s.id===o.local.storeId)||!['current','unknown-price'].includes(observationStatus(o,date,state.member)))continue;
  const key=canonical([o.skuId,o.local.storeId]),old=map.get(key);if(!old||o.observedOn>=old.observedOn)map.set(key,o);
 }
 return [...localGomaOffers(state,date,products),...[...map.values()].flatMap(o=>{const sku=book.skus[o.skuId],pack=usablePack(sku);return pack?[{observation:o,sku,quantity:pack.quantity}]:[];})].sort((a,b)=>cmp(a.observation.id,b.observation.id));
}
export function offerCash(o,count){if(o.priceCents===null)return null;const m=o.local?.multibuy,n=m?Math.floor(count/m.count)*Math.min(m.priceCents,m.count*o.priceCents)+(count%m.count)*o.priceCents:count*o.priceCents;if(!Number.isSafeInteger(n))fail();return n;}
// Independently reconstruct aggregate virtual packs from immutable source references.
// This context is used only by the existing independent dated stock/capacity validator.
export function bundleContext(state,start,lines,base=runtimePlanningContext(state)){
 if(!Array.isArray(lines)||lines.length>100)fail();const offers=localOffers(state,start,base.products),seen=new Set(),groups=new Map(),stores=new Set(),details=[];
 for(const line of lines){shape(line,['observationId','count'],['observationId','count']);if(!safeId(line.observationId,160)||seen.has(line.observationId)||!Number.isSafeInteger(line.count)||line.count<1||line.count>1e6)fail();seen.add(line.observationId);const o=offers.find(v=>v.observation.id===line.observationId);if(!o)fail();const {observation:obs,sku,quantity}=o,l=obs.local;stores.add(l.storeId);const amount=micros(quantity*line.count),cost=offerCash(obs,line.count),g=groups.get(sku.item)??{amount:0,cost:0,volume:0,volumeKnown:true,zone:l.zone,useBy:l.useBy,lots:[]};g.amount+=amount;if(!Number.isSafeInteger(g.amount))fail();g.cost=g.cost===null||cost===null?null:g.cost+cost;if(g.cost!==null&&!Number.isSafeInteger(g.cost))fail();g.volumeKnown=g.volumeKnown&&l.litresPerPack!==null;g.volume+=(l.litresPerPack??0)*line.count;g.lots.push({id:'planned-buy:'+sku.item+':'+obs.id,item:sku.item,quantity:amount/1e6,zone:l.zone,acquired:start,useBy:l.useBy,litresPerUnit:l.litresPerPack===null?null:0,fixedLitres:(l.litresPerPack??0)*line.count,unitPrice:cost===null?null:cost/100/(amount/1e6)});if(!l.useBy||!g.useBy)g.useBy='';else if(l.useBy<g.useBy)g.useBy=l.useBy;groups.set(sku.item,g);details.push({observationId:obs.id,skuId:sku.id,item:sku.item,label:sku.label,storeId:l.storeId,count:line.count,pack:quantity,cashOre:cost,source:obs.reference,from:obs.from,to:obs.to,member:obs.member});
 }
 if(stores.size>2)fail();const quotes=new Map([...groups].map(([item,g])=>[item,{item,unit:base.products[item].unit,pack:g.amount/1e6,priceOre:g.cost,priceVerified:g.cost!==null,zone:g.zone,useBy:g.useBy,litresPerUnit:g.volumeKnown?0:null,fixedLitres:g.volumeKnown?g.volume:0,proposedLots:g.lots}]));
 return {context:{...base,pack:item=>quotes.get(item)??null},details,storeIds:[...stores].sort(cmp)};
}
export function validateJointPlan(state,rawRequest,plan,base=runtimePlanningContext(state)){
 const request=planningRequest(state,rawRequest);shape(plan,['version','contextVersion','revision','start','rows','basket','storeBasket','storeOrder'],['version','contextVersion','revision','start','rows','basket','storeBasket','storeOrder']);if(plan.version!==1||!Array.isArray(plan.storeOrder)||plan.storeOrder.length>2||new Set(plan.storeOrder).size!==plan.storeOrder.length)fail();
 const b=bundleContext(state,request.start,plan.storeBasket,base);if(canonical([...plan.storeOrder].sort(cmp))!==canonical(b.storeIds))fail();
 const route=b.storeIds.length?walkingRoute(state.walking,plan.storeOrder):{storeIds:[],nodes:['home'],legs:[],totalMetres:0,knownMetres:0,missingEdges:[],status:'user-confirmed',verifiedOn:null};
 const expected=[...new Set(b.details.map(l=>l.item))].sort(cmp).map(item=>{const q=b.context.pack(item);return {item,pack:q.pack,count:1,priceOre:q.priceOre};});if(canonical(expected)!==canonical(plan.basket))fail();
 // Offer package facts are authoritative for this candidate; generic UI facts cannot
 // override a selected SKU's expiry/volume. The household validator still replays all days.
 const v=validateWeekPlan(state,{...request,purchaseFacts:{}},plan,b.context);const unknown=[...v.unknown];if(v.cashOre===null)unknown.push({key:'local-price-unknown'});for(const [item,facts]of Object.entries(request.purchaseFacts)){const q=b.context.pack(item);for(const k of ['zone','useBy','litresPerUnit','fixedLitres'])if(Object.hasOwn(facts,k)&&facts[k]!==q?.[k])v.errors.push({key:'purchase-facts-conflict',detail:item});}if(route.totalMetres===null)unknown.push({key:'walking-unknown'});else if(route.status==='unverified')unknown.push({key:'walking-not-confirmed'});
 return {...v,status:v.errors.length?'infeasible':unknown.length?'unverified':'feasible',unknown,route,storeBasket:b.details,coverage:{price:v.cashOre!==null,distance:route.totalMetres!==null,waste:v.wasteG!==null},globalOptimalityClaim:false};
}
// A date/slot assignment changes expiry allocations, coverage and preferences.
// Keep it in identity; only the two walking orders of this exact plan may merge.
const datedAssignments=rows=>rows.map(r=>[r.slotId,r.date,r.candidateId,r.meal.portions]);
function candidateKey(plan){return canonical([datedAssignments(plan.rows),plan.storeBasket]);}
export function planJointWeek(state,rawRequest,base=runtimePlanningContext(state)){
 const request=planningRequest(state,rawRequest),offers=localOffers(state,request.start,base.products),routes=state.walking?walkingRoutes(state.walking):[],reports=[],seen=new Set(),rejections=[];let nodes=0,evaluated=0,truncated=false;
 const tick=()=>{if(nodes>=request.maxNodes){truncated=true;return false;}nodes++;return true;};
 const evaluate=(rows,lines,order)=>{if(evaluated>=request.maxEvaluations){truncated=true;return;}const b=bundleContext(state,request.start,lines,base),basket=[...new Set(b.details.map(l=>l.item))].sort(cmp).map(item=>{const q=b.context.pack(item);return {item,pack:q.pack,count:1,priceOre:q.priceOre};}),plan={version:1,contextVersion:base.version,revision:state.revision,start:request.start,rows,basket,storeBasket:lines.slice().sort((a,b)=>cmp(a.observationId,b.observationId)),storeOrder:order};evaluated++;const v=validateJointPlan(state,request,plan,base),key=candidateKey(plan);if(v.status==='infeasible'){rejections.push({errors:v.errors});return;}const old=reports.find(r=>r.key===key);if(old){if(v.route.totalMetres!==null&&(old.route.totalMetres===null||v.route.totalMetres<old.route.totalMetres))Object.assign(old,{...v,plan,key});return;}reports.push({...v,plan,key});};
 function baskets(rows){const {missing}=combinedShoppingNeeds(state,rows.map(r=>({...r.meal,date:r.date})),request.start),items=Object.keys(missing).filter(k=>missing[k]>0).sort(cmp);if(!items.length){evaluate(rows,[],[]);return;}
  // Every unordered subset is visited once; both directed tours are evaluated later.
  for(const route of routes){if(route.storeIds.length===2&&route.storeIds[0]>route.storeIds[1])continue;if(truncated)return;const storeSet=new Set(route.storeIds);const choices=items.map(item=>offers.filter(o=>o.sku.item===item&&storeSet.has(o.observation.local.storeId)));if(choices.some(xs=>!xs.length))continue;
   function itemVisit(i,lines){if(truncated||!tick())return;if(i===items.length){const used=[...new Set(lines.map(l=>offers.find(o=>o.observation.id===l.observationId).observation.local.storeId))].sort(cmp),key=canonical([datedAssignments(rows),lines]);if(seen.has(key))return;seen.add(key);for(const tour of used.length===2?[used,[...used].reverse()]:[used]){evaluate(rows,lines,tour);if(truncated)return;}return;}
    const xs=choices[i],need=micros(missing[items[i]]),maxPack=Math.max(...xs.map(o=>micros(o.quantity))),maxExtra=Math.max(maxPack,...xs.map(o=>(o.observation.local.multibuy?.count??1)*micros(o.quantity)));
    function packVisit(j,amount,picks){if(truncated||!tick())return;if(j===xs.length){if(amount>=need&&amount<need+maxExtra)itemVisit(i+1,[...lines,...picks]);return;}const o=xs[j],q=micros(o.quantity),upper=Math.min(1e6,Math.ceil((need+maxExtra-1)/q));for(let count=0;count<=upper&&amount+q*count<need+maxExtra;count++){packVisit(j+1,amount+q*count,count?[...picks,{observationId:o.observation.id,count}]:picks);if(truncated)return;}}
    packVisit(0,0,[]);
   }itemVisit(0,[]);
  }
 }
 const options=request.slots.map(slot=>base.entries.filter(e=>request.eligibleRecipeIds.includes(e.id)&&e.technicalEligible===true&&approvalStatus(request.approvals,e.baseId)==='approved'&&(slot.lockedId===undefined||slot.lockedId===e.id)).sort((a,b)=>cmp(a.id,b.id)));
 function meals(i,rows,used){if(truncated||!tick())return;if(i===request.slots.length){baskets(rows);return;}for(const entry of options[i]){if(used.has(entry.baseId))continue;const slot=request.slots[i],row={slotId:slot.id,date:slot.date,candidateId:entry.id,meal:materializedWeekMeal(entry,slot.portions,base.products)};meals(i+1,[...rows,row],new Set([...used,entry.baseId]));if(truncated)return;}}
 meals(0,[],new Set());
 const comparable=reports.filter(r=>r.status==='feasible'&&r.cashOre!==null&&r.route.totalMetres!==null),dominates=(a,b)=>a.coverage.waste===b.coverage.waste&&a.cashOre<=b.cashOre&&a.route.totalMetres<=b.route.totalMetres&&(a.wasteG===null||a.wasteG<=b.wasteG)&&(a.cashOre<b.cashOre||a.route.totalMetres<b.route.totalMetres||a.wasteG!==null&&a.wasteG<b.wasteG),pareto=comparable.filter(b=>!comparable.some(a=>dominates(a,b))).sort((a,b)=>a.route.totalMetres-b.route.totalMetres||a.cashOre-b.cashOre||cmp(a.key,b.key));
 // Do not mix unknown waste with measured zero in the same comparison group.
 const groups=[true,false].map(known=>pareto.filter(r=>r.coverage.waste===known)),group=groups[0].length?groups[0].filter(r=>r.wasteG===Math.min(...groups[0].map(v=>v.wasteG))):groups[1],shortest=group[0],cheapest=[...group].sort((a,b)=>a.cashOre-b.cashOre||a.route.totalMetres-b.route.totalMetres||cmp(a.key,b.key))[0],middle=group[Math.floor((group.length-1)/2)],alternatives=[];
 for(const [label,r]of [['Korteste tur',shortest],['Kompromis',middle],['Billigste kurv',cheapest]])if(r&&!alternatives.some(v=>v.key===r.key))alternatives.push({...r,label,savingsVsShortestOre:shortest.cashOre-r.cashOre});
 return {alternatives,unverified:reports.filter(r=>!comparable.includes(r)).slice(0,3-alternatives.length),rejections,evaluated,visitedNodes:nodes,exhaustive:!truncated,globalOptimalityClaim:false,ranking:'Minimum measured waste first when available, then Pareto cash/walking in equal-coverage group; compromise is middle walking rank, no kr/km/time weight.',missingLocalCoverage:offers.length===0};
}

export function validateJointSnapshot(j,basket){
 shape(j,['details','route'],['details','route']);if(!Array.isArray(j.details)||j.details.length>100)fail();const ids=new Set(),stores=new Set();for(const d of j.details){shape(d,['observationId','skuId','item','label','storeId','count','pack','cashOre','source','from','to','member'],['observationId','skuId','item','label','storeId','count','pack','cashOre','source','from','to','member']);if(![d.observationId,d.skuId,d.item,d.storeId].every(id=>safeId(id,512))||ids.has(d.observationId)||!Number.isInteger(d.count)||d.count<1||d.count>1e6||!Number.isFinite(d.pack)||d.pack<=0||d.pack>1e9||d.cashOre!==null&&(!Number.isSafeInteger(d.cashOre)||d.cashOre<0)||typeof d.label!=='string'||d.label.length>100||typeof d.source!=='string'||d.source.length>500||typeof d.member!=='boolean'||!calendarDate(d.from)||!calendarDate(d.to)||d.from>d.to)fail();ids.add(d.observationId);stores.add(d.storeId);}
 const r=j.route;shape(r,['storeIds','nodes','legs','knownMetres','totalMetres','missingEdges','status','verifiedOn'],['storeIds','nodes','legs','knownMetres','totalMetres','missingEdges','status','verifiedOn']);if(stores.size>2||!Array.isArray(r.storeIds)||canonical([...r.storeIds].sort(cmp))!==canonical([...stores].sort(cmp))||canonical(r.nodes)!==canonical(stores.size?['home',...r.storeIds,'home']:['home'])||!Array.isArray(r.legs)||r.legs.length!==(stores.size?r.nodes.length-1:0))fail();let sum=0;const missing=[];r.legs.forEach((l,i)=>{shape(l,['from','to','metres'],['from','to','metres']);if(l.from!==r.nodes[i]||l.to!==r.nodes[i+1]||l.metres!==null&&(!Number.isSafeInteger(l.metres)||l.metres<0||l.metres>1e7))fail();if(l.metres===null)missing.push({from:l.from,to:l.to});else sum+=l.metres;});if(r.knownMetres!==sum||r.totalMetres!==(missing.length?null:sum)||canonical(missing)!==canonical(r.missingEdges)||!['incomplete','unverified','user-confirmed'].includes(r.status)||r.status!==(missing.length?'incomplete':r.verifiedOn===null&&stores.size?'unverified':'user-confirmed')||r.verifiedOn!==null&&!calendarDate(r.verifiedOn))fail();
 if(basket){const groups=new Map();for(const d of j.details){const g=groups.get(d.item)??{quantity:0,cash:0};g.quantity+=micros(d.pack*d.count);g.cash=g.cash===null||d.cashOre===null?null:g.cash+d.cashOre;if(!Number.isSafeInteger(g.quantity)||g.cash!==null&&!Number.isSafeInteger(g.cash))fail();groups.set(d.item,g);}if(groups.size!==basket.length)fail();for(const l of basket){const g=groups.get(l.item);if(!g||l.count!==1||micros(l.pack)!==g.quantity||l.priceOre!==g.cash)fail();}}
}
