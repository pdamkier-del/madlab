import {gomaKinds,applyGoma,validateGoma} from './goma-evidence.js';
import {validateJointPlan,validateJointSnapshot} from './joint-basket.js';
import {validateWalking} from './walking.js';
import {combinedShoppingNeeds} from './purchase-needs.js';
import {planningRequest} from './week-planning-contract.js';
import {shape,isRecord} from './contracts.js';
import {micros} from './inventory.js';
import {assertRecipeEquipment,isEligibleBatch} from './recipe-eligibility.js';
import {hasBatchRecipe} from './recipe-batch.js';
import {isPrivateRecipe,privateDish,assertPrivateSelection,applyRecipeCommand,validateRecipeBook,householdApprovals} from './private-recipes.js';
import {readyWeekSlots} from './week-planner.js';
import {applyPriceCommand} from './pricing.js';
import {additionalNeeds,reserveRoutines,editRoutine,consumeRoutine,undoRoutine,latchTargets} from './recurring.js';
import {validateCommand,safeId,validateStateIds} from './contracts.js';
import {applyInventoryEvent,capacityAfter,subtractQuantity} from './inventory.js';
import {dish,take,today,dateOffset,packFor} from './domain.js';
import {catalog} from './data.js';
import {availableLots,replanShopping,confirmPurchases,setStockStatus,setManual,removeShopping,checkShopping,confirmLotQuantity} from './shopping.js';

const clone = value => structuredClone(value);
const canonical = value => JSON.stringify(value,(_,v)=>v && !Array.isArray(v) && typeof v==='object'
  ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
const positive = q => Number.isFinite(q) && q>0 && q<=1e9;
const validDate = d => typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
export const activeMeals = state => (state.plan?.meals ?? []).filter(m=>m.status==='active');
export const lockedActiveMeals=state=>activeMeals(state).filter(m=>state.plan.locked.includes(m.instanceId)||state.plan.locked.includes(m.id));
function retainPlanLocks(state,plan){
 const prior=lockedActiveMeals(state),keys=['id','variant','portions','date','sourceVersion','recipeVersion','inputs','need'];
 for(const old of prior){const next=plan.meals.find(m=>m.instanceId===old.instanceId);if(!next||keys.some(k=>canonical(next[k]??null)!==canonical(old[k]??null)))throw Error('En låst ret må ikke erstattes eller ændres. Ophæv først låsen i Ugeplan.');}
 return {...plan,locked:prior.map(m=>m.instanceId)};
}
export function householdDish(state,id,portions=2,variant='',sourceVersion){
 if(!isPrivateRecipe(id))return dish(id,portions,variant,sourceVersion);
 if(variant!=='')throw Error('Egne opskrifter har ikke automatisk godkendte varianter.');
 let version=sourceVersion;if(typeof version==='string'){if(!/^private-recipes-v1:[1-9]\d*$/.test(version))throw Error('Ukendt privat kildeversion.');version=Number(version.split(':')[1]);}
 return privateDish(state,id,portions,version);
}

// One aggregate demand: dated personal reservations precede dinners; explicit
// weekly shared reserves remain conservative. No stock is allocated twice.
export function materializePlan(state,slots,id,start=today(),weekly=null) {
  if (!safeId(id,160) || !validDate(start) || !Array.isArray(slots) || !slots.length || slots.length>20
    || new Set(slots.map(s=>s.instanceId)).size!==slots.length) throw Error('Kontrollér planens retter.');
  const meals=slots.map((s,i)=>{
    if (!safeId(s.instanceId,160)) throw Error('Måltidet mangler ID.');
    const meal=householdDish(state,s.id,s.portions,s.variant??'',s.sourceVersion??s.recipeVersion);
    return {...meal,instanceId:s.instanceId,status:s.status??'active',completedBy:s.completedBy??null,date:s.date??null,order:i};
  });
  const anchor=state.routines?.anchor&&state.routines.anchor>start?state.routines.anchor:start;
  const projection=weekly?combinedShoppingNeeds(state,meals.filter(m=>m.status==='active'),anchor):additionalNeeds(state,meals.filter(m=>m.status==='active'),anchor,7),missing=projection.missing;
  const basket=Object.entries(missing).filter(([,q])=>q!==0).map(([item,q])=>{
    const raw=packFor(item,state,anchor),cents=raw?.price==null?null:raw.price*100;const pack=raw&&weekly?{...raw,price:cents===null||!Number.isSafeInteger(Math.round(cents))||Math.abs(cents-Math.round(cents))>1e-6?null:Math.round(cents)/100}:raw;
    // Preserve known physical packs independently of cost. Unknown pack basis
    // remains an explicit unsized demand, not a claimed purchasable package.
    return pack?{...pack,count:Math.ceil(micros(q)/micros(pack.pack)),missing:q,reasons:projection.reasons[item]}:{item,pack:q,count:1,price:null,store:'',source:'Ukendt pris',missing:q,reasons:projection.reasons[item]};
  });
  const finalBasket=weekly?.joint&&!weekly.changed?weekly.confirmedBasket.map(l=>({...l,price:l.priceOre===null?null:l.priceOre/100,store:[...new Set(weekly.joint.details.filter(d=>d.item===l.item).map(d=>state.walking?.stores.find(s=>s.id===d.storeId)?.label??d.storeId))].join(' + '),source:weekly.joint.details.some(d=>d.source.startsWith('synthetic:'))?'Syntetisk Goma-prøve · ikke live':'Manuel fysisk butikskurv',missing:missing[l.item]??0,reasons:projection.reasons[l.item]??['Manuelt']})):basket;
  return {id,start,demandStart:anchor,meals,basket:finalBasket,locked:[],...(weekly?{weekly:clone(weekly)}:{})};
}
export function refreshPlan(state) {
  if (!state.plan) return state;
  const plan=materializePlan(state,state.plan.meals,state.plan.id,state.plan.start,state.plan.weekly?{...state.plan.weekly,changed:true}:null);return replanShopping({...state,plan:{...plan,locked:state.plan.locked.filter(id=>plan.meals.some(m=>m.id===id||m.instanceId===id))}});
}
function cooking(state,c) {
  const m=activeMeals(state).find(m=>m.instanceId===c.payload.instanceId);
  if (!m) throw Error('Måltidet er ikke længere aktivt.');
  if(isEligibleBatch(m.id,m.variant??'')){assertRecipeEquipment(state,m);if(c.payload.basisConfirmed!==true)throw Error('Afstem opskriftens rå/drænede grundlag og faktiske lagertræk.');}
  if(isPrivateRecipe(m.id)&&(c.payload.basisConfirmed!==true||m.equipment.some(e=>!state.equipment.includes(e))))throw Error('Afstem egen opskrifts fremgangsmåde, råvaregrundlag og udstyr.');
  const {actual,portions,leftover}=c.payload;
  if (!Number.isInteger(portions)||portions<1||portions>20 || !actual || typeof actual!=='object' || Array.isArray(actual)
    || Object.keys(actual).length!==Object.keys(m.need).length
    || !Object.entries(actual).every(([id,q])=>Object.hasOwn(m.need,id)&&Number.isFinite(q)&&q>=0&&q<=1e9)
    || !Object.values(actual).some(positive)) throw Error('Bekræft de faktiske ingrediensmængder og portioner.');
  const reserved=reserveRoutines(state,c.date,7);
  const use=take(reserved.lots,actual,c.date);
  if (Object.keys(use.missing).length) throw Error('Der mangler registrerede råvarer efter reservation til faste varer. Ret lager eller faktisk mængde.');
  const used=new Map(use.allocations.map(a=>[a.lot,a.quantity]));
  const before=state.lots.filter(l=>used.has(l.id)).map(clone);
  const lots=state.lots.map(l=>({...l,quantity:subtractQuantity(l.quantity,used.get(l.id)??0)})).filter(l=>l.quantity>1e-8);
  let leftoverLot=null;
  if (leftover) {
    if (!positive(leftover.quantity) || leftover.quantity>portions || !['køl','frys'].includes(leftover.zone)) throw Error('Kontrollér antallet af restportioner og opbevaring.');
    const item='leftover-'+c.id;
    state.custom[item]={id:item,name:m.name+' (rest)',unit:'stk'};
    leftoverLot={id:item,item,quantity:leftover.quantity,zone:leftover.zone,acquired:c.date,useBy:'',unitPrice:null,litresPerUnit:null,safetyStatus:'unverified'};
    lots.push(leftoverLot);
    // No invented safety/expiry: leftovers await explicit inventory reconciliation.
    state.shopping.unconfirmedLots.push(item);
  }
  state.lots=lots;
  state.plan.meals=state.plan.meals.map(meal=>meal.instanceId===m.instanceId?{...meal,status:'completed',completedBy:c.id}:meal);
  const entry={id:c.id,type:'meal-cooked',date:c.date,planId:state.plan.id,instanceId:m.instanceId,
    meal:clone(m),portions,actual:clone(actual),used:use.allocations,before,
    after:lots.filter(l=>used.has(l.id)).map(clone),leftoverLot,undoneBy:null};
  state.history.push(entry);state.events.push(clone(entry));
  return refreshPlan(state);
}
function undoCooking(state,c) {
  const entry=state.history.find(e=>e.id===c.payload.eventId);
  const meal=state.plan?.meals.find(m=>m.instanceId===entry?.instanceId);
  if (!entry || entry.type!=='meal-cooked' || entry.undoneBy || state.plan?.id!==entry.planId
    || meal?.completedBy!==entry.id || meal.status!=='completed') throw Error('Tilberedningen kan ikke fortrydes i denne plan.');
  const ids=new Set(entry.before.map(l=>l.id));
  const actual=state.lots.filter(l=>ids.has(l.id));
  if (canonical(actual)!==canonical(entry.after)) throw Error('De berørte lagerpartier er ændret. Afstem lageret før fortrydelse.');
  if (entry.leftoverLot) {
    const l=state.lots.find(l=>l.id===entry.leftoverLot.id);
    if (canonical(l)!==canonical(entry.leftoverLot) || !state.shopping.unconfirmedLots.includes(l.id) || Object.hasOwn(state.shopping.manual,l.item) || Object.hasOwn(state.shopping.statuses,l.item)) throw Error('Resten er ændret eller taget i brug. Afstem den før fortrydelse.');
    state.lots=state.lots.filter(l=>l.id!==entry.leftoverLot.id);
    state.shopping.unconfirmedLots=state.shopping.unconfirmedLots.filter(id=>id!==entry.leftoverLot.id);
    delete state.custom[entry.leftoverLot.item];
  }
  state.lots=[...state.lots.filter(l=>!ids.has(l.id)),...clone(entry.before)];
  state.plan.meals=state.plan.meals.map(m=>m.instanceId===entry.instanceId?clone(entry.meal):m);
  entry.undoneBy=c.id;
  state.events.push({id:c.id,type:'meal-cooking-undone',date:c.date,compensates:entry.id});
  return refreshPlan(state);
}
export const commandKinds=[...gomaKinds,'joint-week-confirm','walking-set','week-confirm','recipe-save','recipe-archive','recipe-approval','plan-confirm','cook','undo-cook','skip','purchase','stock-status','manual-set','shopping-remove','shopping-check','shopping-undo','lot-set','lot-discard','lot-transfer','lot-open','container-set','custom-add','settings-set','staple-set','favorite-set','offer-add','price-record','price-select','journal-set','plan-lock','person-set','habit-set','exception-set','target-set','period-roll','habit-consume','habit-undo'];
export function applyCommand(state,command) {
  validateCommand(command);
  const c=clone(command);
  if (typeof c.id!=='string' || !c.id || c.id.length>160 || !validDate(c.date) || !c.payload) throw Error('Ugyldig hændelse.');
  const fingerprint=canonical({kind:c.kind,date:c.date,payload:c.payload});
  const receipt=state.receipts.find(r=>r.id===c.id);
  if (receipt) {
    if (receipt.fingerprint!==fingerprint) throw Error('Hændelses-ID er allerede brugt med andet indhold.');
    return state; // Retry returns the current projection, never a new deduction.
  }
  if(state.events.some(e=>e.id===c.id))throw Error('Hændelses-ID er allerede brugt.');
  if (c.expectedRevision!==state.revision) throw Error('Data er ændret i en anden fane. Genindlæs og kontrollér handlingen.');
  let next=clone(state);
  if(gomaKinds.includes(c.kind)){
   next=applyGoma(next,c,{...catalog,...next.custom});
   next.revision=state.revision+1;
   next.events.push({id:c.id,type:c.kind,date:c.date,schemaVersion:1,revision:next.revision});
   next.receipts.push({id:c.id,fingerprint,revision:next.revision});
   return next;
  }
  const priceOnly=['walking-set','recipe-save','recipe-archive','recipe-approval','price-record','price-select'].includes(c.kind)||c.kind==='settings-set'&&Object.hasOwn(c.payload.fields,'member');
  const anchorChanged=!priceOnly&&!!next.routines&&c.date>next.routines.anchor;if(anchorChanged)next.routines.anchor=c.date;
  if(c.kind==='walking-set'){if(c.payload.profile===null)delete next.walking;else{validateWalking(c.payload.profile);next.walking=clone(c.payload.profile);}next.events.push({id:c.id,type:'walking-profile-set',date:c.date});if(next.plan?.weekly?.joint)next=refreshPlan(next);}
  else if(['recipe-save','recipe-archive','recipe-approval'].includes(c.kind))next=applyRecipeCommand(next,c);
  else if(['price-record','price-select'].includes(c.kind)){const result=applyPriceCommand(next,c,{...catalog,...next.custom});next.priceBook=result.book;next.events.push(result.event);next=refreshPlan(next);}
  else if(['person-set','habit-set','exception-set','target-set','period-roll'].includes(c.kind))next=refreshPlan(editRoutine(next,c));
  else if(c.kind==='habit-consume')next=refreshPlan(consumeRoutine(next,c));
  else if(c.kind==='habit-undo')next=refreshPlan(undoRoutine(next,c));
  else if(c.kind==='week-confirm'||c.kind==='joint-week-confirm'){
    const request={...c.payload.request,approvals:householdApprovals(next)};
    if(c.date!==request.start)throw Error('Planens startdato er ændret. Kontrollér forslaget igen.');
    // The server derives current approvals; a client cannot approve its own proposal.
    const prior=lockedActiveMeals(next);if(prior.some(m=>isPrivateRecipe(m.id)))throw Error('Ugeforslag kan ikke erstatte en låst egen opskrift. Ophæv først låsen i Ugeplan.');
    const joint=c.kind==='joint-week-confirm'?validateJointPlan(next,request,c.payload.plan):null;if(joint&&joint.status!=='feasible')throw Error('Butikskurven kræver afklaring.');
    const ready=joint?joint.rows.map(r=>({instanceId:r.slotId,id:r.meal.id,portions:r.meal.portions,variant:r.meal.variant??'',date:r.date})):readyWeekSlots(next,request,c.payload.plan);
    const slots=ready.map((slot,i)=>({...slot,instanceId:prior.some(m=>m.instanceId===slot.instanceId)?slot.instanceId:c.id+':'+i}));
    const weekly={version:1,confirmedRevision:next.revision+1,request:{...clone(request),slots:request.slots.map((slot,i)=>({...slot,id:slots[i].instanceId}))},confirmedBasket:clone(c.payload.plan.basket),changed:false,...(joint?{joint:{details:clone(joint.storeBasket),route:clone(joint.route)}}:{})};
    const plan=retainPlanLocks(next,materializePlan(next,slots,c.id,c.date,weekly));
    const stored=plan.basket.map(l=>({item:l.item,pack:l.pack,count:l.count,priceOre:l.price===null?null:Math.round(l.price*100)})).sort((a,b)=>a.item.localeCompare(b.item));
    const validated=[...c.payload.plan.basket].sort((a,b)=>a.item.localeCompare(b.item));if(canonical(stored)!==canonical(validated))throw Error('Indkøbskurven er ændret. Beregn ugeforslaget igen.');
    plan.locked=[...new Set([...plan.locked,...request.slots.flatMap((slot,i)=>slot.lockedId?[slots[i].instanceId]:[])])];
    next=replanShopping({...next,plan});
    next.events.push({id:c.id,type:'plan-confirmed',date:c.date,planId:c.id,planningRequest:clone(request)});
  }
  else if (c.kind==='plan-confirm') {
    c.payload.slots.forEach(s=>{if(isPrivateRecipe(s.id))assertPrivateSelection(next,s,c.payload.manualRecipeAcknowledged);else{if(s.recipeVersion!==undefined)throw Error('Ukendt offentlig opskriftsversion.');assertRecipeEquipment(next,s);}});
    next=replanShopping({...next,plan:retainPlanLocks(next,materializePlan(next,c.payload.slots.map(s=>({...s,status:'active',completedBy:null})),c.id,c.date))});
    next.events.push({id:c.id,type:'plan-confirmed',date:c.date,planId:c.id});
  } else if (c.kind==='cook') next=cooking(next,c);
  else if (c.kind==='undo-cook') next=undoCooking(next,c);
  else if (c.kind==='skip') {
    if (!activeMeals(next).some(m=>m.instanceId===c.payload.instanceId)) throw Error('Måltidet er ikke længere aktivt.');
    next.plan.meals=next.plan.meals.map(m=>m.instanceId===c.payload.instanceId?{...m,status:'skipped'}:m);
    next.events.push({id:c.id,type:'meal-skipped',date:c.date,instanceId:c.payload.instanceId});
    next=refreshPlan(next);
  } else if (c.kind==='purchase'){next=confirmPurchases(next,{id:c.id,date:c.date,lines:c.payload.lines});if(next.plan?.weekly)next.plan.weekly.changed=true;}
  else if (['stock-status','manual-set','shopping-remove','shopping-check'].includes(c.kind)) {
    const before=clone(next.shopping),p=c.payload;
    if(c.kind==='stock-status')next=refreshPlan(setStockStatus(next,p.item,p.status));
    if(c.kind==='manual-set'){next=setManual(next,p.item,p.quantity,p.note,p.store);if(next.plan?.weekly)next=refreshPlan(next);}
    if(c.kind==='shopping-remove'){next=removeShopping(next,p.item);if(next.plan?.weekly)next=refreshPlan(next);}
    if(c.kind==='shopping-check'){if(typeof p.checked!=='boolean')throw Error('Ugyldig afkrydsning.');next=checkShopping(next,p.item,p.checked);}
    next.events.push({id:c.id,date:c.date,type:c.kind,beforeShopping:before});
  } else if(c.kind==='shopping-undo') {
    const entry=next.events.find(e=>e.id===c.payload.eventId);
    if(!entry?.beforeShopping||entry.revision!==state.revision)throw Error('Listen er ændret siden handlingen. Afstem før fortrydelse.');
    next=refreshPlan({...next,shopping:clone(entry.beforeShopping)});
    next.events.push({id:c.id,date:c.date,type:c.kind,compensates:entry.id});
  } else if(['lot-set','lot-discard','lot-transfer','lot-open','container-set'].includes(c.kind)) {
    const kind=c.kind==='lot-set'?(next.lots.some(l=>l.id===c.payload.lot?.id)?'correct':'add'):c.kind==='lot-discard'?'discard':c.kind==='lot-transfer'?'transfer':c.kind==='lot-open'?'open':'container-set';
    next=applyInventoryEvent(next,{id:c.id,date:c.date,kind,payload:c.payload});
    if(c.kind==='lot-set')next=confirmLotQuantity(next,c.payload.lot.id);
    if(['lot-transfer','lot-open','container-set'].includes(c.kind))next.shopping.unconfirmedLots=[...new Set([...next.shopping.unconfirmedLots,...next.lots.filter(l=>['unverified','excluded'].includes(l.safetyStatus)).map(l=>l.id)])];
    next=refreshPlan(next);
  } else if(c.kind==='custom-add') {
    const {id,name,unit,food=null}=c.payload;if(typeof id!=='string'||!/^custom-[a-zA-Z0-9-]+$/.test(id)||Object.hasOwn(catalog,id)||Object.hasOwn(next.custom,id)||typeof name!=='string'||!name.trim()||name.length>200||!['g','ml','stk'].includes(unit)||!(food===null||typeof food==='boolean'))throw Error('Ugyldig egen vare.');
    next.custom[id]={id,name:name.trim(),unit,food};
  } else if(c.kind==='settings-set') {
    const fields=c.payload.fields;if(!fields||Object.keys(fields).some(k=>!['portions','notes','member','equipment','capacity'].includes(k)))throw Error('Ugyldige indstillinger.');
    next={...next,...fields};
    if(Object.hasOwn(fields,'member')&&fields.member!==state.member||next.plan?.weekly&&['equipment','capacity'].some(k=>Object.hasOwn(fields,k)))next=refreshPlan(next);
  } else if(c.kind==='staple-set') {
    const {item,quantity}=c.payload;if(!Object.hasOwn({...catalog,...next.custom},item)||!(quantity===0||positive(quantity)))throw Error('Ugyldig fast vare.');
    if(quantity)next.staples[item]=quantity;else delete next.staples[item];next=refreshPlan(next);
  } else if(c.kind==='favorite-set') {
    const {id,value}=c.payload;if(!hasBatchRecipe(id)||typeof value!=='boolean')throw Error('Ugyldig favorit.');
    next.favorites=value?[...new Set([...next.favorites,id])]:next.favorites.filter(x=>x!==id);
  } else if(c.kind==='offer-add'){next.offers=[clone(c.payload.offer),...next.offers];if(next.plan?.weekly)next=refreshPlan(next);}
  else if(c.kind==='journal-set') {if(typeof c.payload.text!=='string'||c.payload.text.length>50000)throw Error('Ugyldige noter.');next.journal=c.payload.text;}
  else if(c.kind==='plan-lock') {
    if(!next.plan||!Array.isArray(c.payload.ids)||!c.payload.ids.every(id=>next.plan.meals.some(m=>m.id===id||m.instanceId===id)))throw Error('Ugyldig planlås.');next.plan.locked=[...new Set(c.payload.ids)];
  } else throw Error('Ukendt hændelsestype.');
  if(!next.events.some(e=>e.id===c.id))next.events.push({id:c.id,type:c.kind,date:c.date});
  if(anchorChanged&&!['week-confirm','joint-week-confirm'].includes(c.kind))next=refreshPlan(next);
  if(!['recipe-save','recipe-archive','recipe-approval'].includes(c.kind))next=latchTargets(next);
  const capacity=capacityAfter(state,next);
  next.events=next.events.map(e=>state.events.some(old=>old.id===e.id)?e:{...e,capacity});
  next.revision=state.revision+1;
  const oldIds=new Set(state.events.map(e=>e.id));
  next.events=next.events.map(e=>oldIds.has(e.id)?e:{...e,schemaVersion:1,revision:next.revision});
  next.receipts.push({id:c.id,fingerprint,revision:next.revision});
  validateRecipeBook(next);
  return next;
}
export function migrate(state) {
  const next=clone(state);
  if (next.version===1) {
    next.version=2;next.revision=0;next.receipts=[];next.history=[];
    next.events=next.events.map((e,i)=>({...e,id:e.id||'legacy-event-'+i}));
    if (next.plan) {
      next.plan.id=next.plan.id??'legacy-plan';
      next.plan.locked=next.plan.locked??[];
      next.plan.meals=(next.plan.meals??[]).map((m,i)=>({...m,instanceId:'legacy-meal-'+i,
        status:next.cooked.includes(m.id)?'completed':'active',variant:m.variant??''}));
    }
    // Preserve original events and cooked markers. Historical undo isn't invented.
    next.history=next.events.filter(e=>e.type==='cook').map(e=>({...clone(e),legacy:true}));
  }
  return next;
}
const snapshotLot = l => l && typeof l.id==='string' && typeof l.item==='string' && positive(l.quantity)
  && ['køl','frys','skab'].includes(l.zone) && (l.acquired===''||validDate(l.acquired)) && (l.useBy===''||validDate(l.useBy))
  && (l.unitPrice==null||Number.isFinite(l.unitPrice)&&l.unitPrice>=0) && (l.litresPerUnit==null||Number.isFinite(l.litresPerUnit)&&l.litresPerUnit>=0);
function validMaterialization(meal,state){
  const keys=['inputs','sourceVersion','materializationVersion','baseIdentity','classification'];
  if(isPrivateRecipe(meal.id))keys.push('recipeVersion','name','steps','equipment','time','activeMinutes','elapsedMinutes','leadMinutes','region','seasons');
  if(isEligibleBatch(meal.id,meal.variant??''))keys.push('steps','equipment','inputBasisPolicy','inputBasisText','allergenNote','activationReview','corpusSourceVersion','eligibilityVersion');
  if(!keys.some(k=>Object.hasOwn(meal,k)))return true;
  try{
    const expected=householdDish(state,meal.id,meal.portions,meal.variant??'',meal.sourceVersion);
    return keys.every(k=>canonical(meal[k])===canonical(expected[k]))&&canonical(meal.need)===canonical(expected.need);
  }catch{return false;}
}
function validHistory(e,state) {
  if (!e || typeof e.id!=='string') return false;
  if(e.legacy===true)return e.type==='cook';
  if(e.type!=='meal-cooked'||!validDate(e.date)||!e.meal||!validMaterialization(e.meal,state)||typeof e.instanceId!=='string'||typeof e.planId!=='string'
    || !Number.isInteger(e.portions)||e.portions<1||e.portions>20||!(e.undoneBy===null||typeof e.undoneBy==='string')
    || !e.actual || Array.isArray(e.actual) || !Object.values(e.actual).every(q=>Number.isFinite(q)&&q>=0&&q<=1e9)
    || !Array.isArray(e.before)||!e.before.every(snapshotLot)||!Array.isArray(e.after)||!e.after.every(snapshotLot)
    || !Array.isArray(e.used)||!e.used.every(u=>u&&typeof u.lot==='string'&&positive(u.quantity))
    || new Set(e.before.map(l=>l.id)).size!==e.before.length||new Set(e.after.map(l=>l.id)).size!==e.after.length
    || new Set(e.used.map(u=>u.lot)).size!==e.used.length||e.used.length!==e.before.length
    || (e.leftoverLot!==null&&!snapshotLot(e.leftoverLot)))return false;
  return e.before.every(l=>{const used=e.used.find(u=>u.lot===l.id),after=e.after.find(a=>a.id===l.id);
    return used?.item===l.item && used.quantity<=l.quantity && Math.abs((after?.quantity??0)-(l.quantity-used.quantity))<1e-8;
  }) && e.after.every(l=>e.before.some(b=>b.id===l.id&&b.item===l.item));
}
export function validateContract(state) {
  validateStateIds(state);
  validateRecipeBook(state);
  validateWalking(state.walking);
  validateGoma(state.goma,{...catalog,...state.custom});
  if(state.plan?.weekly){const w=shape(state.plan.weekly,['version','confirmedRevision','request','confirmedBasket','changed','joint'],['version','confirmedRevision','request','confirmedBasket','changed']);if(w.version!==1||!Number.isSafeInteger(w.confirmedRevision)||w.confirmedRevision<1||w.confirmedRevision>state.revision||typeof w.changed!=='boolean'||!isRecord(w.request)||!Number.isSafeInteger(w.request.revision)||w.request.revision<0||w.confirmedRevision!==w.request.revision+1||!Array.isArray(w.confirmedBasket)||w.confirmedBasket.length>1000||new Set(w.confirmedBasket.map(l=>l.item)).size!==w.confirmedBasket.length)throw Error('Ugyldig kontrolleret kurv.');planningRequest({...state,revision:w.request.revision},w.request);if(w.joint!==undefined)validateJointSnapshot(w.joint,w.confirmedBasket);for(const l of w.confirmedBasket){shape(l,['item','pack','count','priceOre'],['item','pack','count','priceOre']);if(!Object.hasOwn({...catalog,...state.custom},l.item)||!positive(l.pack)||!Number.isSafeInteger(l.count)||l.count<1||l.count>1e6||l.priceOre!==null&&(!Number.isSafeInteger(l.priceOre)||l.priceOre<0))throw Error('Ugyldig bekræftet pakning.');}if(!w.changed){const current=state.plan.basket.map(l=>({item:l.item,pack:l.pack,count:l.count,priceOre:l.price===null?null:Math.round(l.price*100)})).sort((a,b)=>a.item.localeCompare(b.item));const original=[...w.confirmedBasket].sort((a,b)=>a.item.localeCompare(b.item));if(canonical(current)!==canonical(original))throw Error('Den uændrede kurv matcher ikke bekræftelsen.');}}
  if (!Array.isArray(state.cooked)||!state.cooked.every(id=>typeof id==='string') || state.version!==2 || !Number.isSafeInteger(state.revision)||state.revision<0
    || !Array.isArray(state.receipts)||!Array.isArray(state.history)||!state.history.every(e=>validHistory(e,state))
    || !state.receipts.every(r=>typeof r.id==='string' && typeof r.fingerprint==='string' && Number.isSafeInteger(r.revision))
    || new Set(state.receipts.map(r=>r.id)).size!==state.receipts.length
    || !state.events.every(e=>e && typeof e.id==='string' && e.id)
    || new Set(state.events.map(e=>e.id)).size!==state.events.length) throw Error('Ugyldig hændelsesversion eller revision.');
  if (state.plan && (typeof state.plan.id!=='string' || !Array.isArray(state.plan.locked) || !state.plan.locked.every(id=>typeof id==='string') || !Array.isArray(state.plan.meals) || !Array.isArray(state.plan.basket)
    || !validDate(state.plan.start) || new Set(state.plan.meals.map(m=>m.instanceId)).size!==state.plan.meals.length
    || !state.plan.meals.every(m=>typeof m.instanceId==='string' && m.instanceId.length>0 && typeof m.name==='string' && (m.date==null||validDate(m.date)) && ['active','completed','skipped'].includes(m.status)
      && m.need && !Array.isArray(m.need) && Object.entries(m.need).every(([id,q])=>Object.hasOwn({...catalog,...state.custom},id)&&positive(q))
      && validMaterialization(m,state) && (()=>{try {householdDish(state,m.id,m.portions,m.variant??'',m.sourceVersion);return true;}catch{return false;}})())
    || !state.plan.basket.every(l=>Object.hasOwn({...catalog,...state.custom},l.item)&&positive(l.pack)&&positive(l.count)
      && (l.price===null||Number.isFinite(l.price)&&l.price>=0)))) throw Error('Ugyldig gemt plan.');
}
