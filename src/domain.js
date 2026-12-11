import {isEligibleBatch,eligibleBatchDish} from './recipe-eligibility.js';
import {materializeInputs} from './recipe-engine.js';
import {manualPack} from './pricing.js';
import {reserveRoutines} from './recurring.js';
import {allocationEligible,micros,subtractQuantity,volumeAt} from './inventory.js';
import {catalog,recipes} from './data.js';
import {rules,techniques} from './research.js';

export const zones = {køl:'Køleskab',frys:'Fryser',skab:'Køkkenskab'};
export function dateOffset(date, days) {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0,10);
}
export function today(now=new Date()) {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Copenhagen',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
export function dish(id, portions = 2, swap = '', sourceVersion) {
  if(isEligibleBatch(id,swap))return eligibleBatchDish(id,portions,swap,sourceVersion);
  const template = recipes.find(recipe => recipe.id === id);
  if (!template || !Number.isInteger(portions) || portions < 1 || portions > 20) throw Error('Ukendt ret eller portionsantal.');
  const need = {...template.need};
  const steps = [...template.steps];
  let name = template.name;
  let researchRule = null;
  if (swap) {
    const rule = template.swap?.[swap];
    const from = catalog[swap];
    const to = rule && catalog[rule.id];
    if (!rule || !Object.hasOwn(need,swap) || !from?.roles.includes(rule.role) || !to?.roles.includes(rule.role)
        || from.form!==rule.sourceForm || to.form!==rule.targetForm || from.unit!==to.unit
        || !Object.hasOwn(rules,rule.rule) || (rule.technique && techniques[rule.technique]?.mode!=='opskrift')) {
      throw Error('Den udskiftning passer ikke til retten.');
    }
    researchRule = rule.rule;
    need[rule.id] = need[swap] * rule.ratio;
    delete need[swap];
    name = rule.name;
    steps[0] = rule.step;
  }
  const materialized=materializeInputs(Object.entries(need).map(([item,amount])=>({slotId:'legacy:'+item,componentId:'main',item,form:catalog[item].form,unit:catalog[item].unit,basis:catalog[item].quantityBasis??'declared',quantity:Math.ceil(amount*portions/2)})),catalog);
  return {...template,name,portions,variant:swap,researchRule,steps,sourceVersion:'legacy-recipes-v1',materializationVersion:1,baseIdentity:id,classification:swap?'adapted':'known',...materialized};
}
export function eligible(lot, date) {
  return allocationEligible(lot,date);
}
export function take(lots, need, date) {
  const next = lots.map(lot => ({...lot}));
  const missing = {};
  let value = 0;
  let unknownValue = false;
  const allocations = [];
  for (const [item,quantity] of Object.entries(need)) {
    let remaining = micros(quantity);
    const candidates = next.filter(lot => lot.item === item && eligible(lot,date))
      .sort((a,b) => (a.useBy || a.bestBefore || '9999').localeCompare(b.useBy || b.bestBefore || '9999')
        || (a.acquired || '').localeCompare(b.acquired || '') || a.id.localeCompare(b.id));
    for (const lot of candidates) {
      const usedMicros=Math.min(remaining,micros(lot.quantity));const used=usedMicros/1e6;
      if (!used) continue;
      allocations.push({lot:lot.id,item,quantity:used});
      lot.quantity=subtractQuantity(lot.quantity,used);
      remaining-=usedMicros;
      if (lot.unitPrice == null) unknownValue = true;
      else value += used * lot.unitPrice;
    }
    if (remaining > 0) missing[item] = remaining/1e6;
  }
  return {lots:next.filter(lot => lot.quantity > 0),missing,value,unknownValue,allocations};
}
export function packFor(item, state, date) {
  const explicit=manualPack(state,item,date);if(explicit.selected)return explicit.pack;
  const manual = state.offers.find(offer => offer.item === item && offer.from <= date && date <= offer.to
    && (!offer.member || state.member));
  const product = (state.custom ?? {})[item] ?? catalog[item];
  return manual ? {...manual,source:'Manuel pris'} : product?.pack
    ? {item,pack:product.pack,price:product.price,store:'Valgfri butik',source:'Illustrativ pris'} : null;
}
export function basketLots(basket, date) {
  return basket.map((entry,index) => ({
    id:'basket-' + index,item:entry.item,quantity:entry.pack * entry.count,
    zone:catalog[entry.item]?.zone ?? 'skab',acquired:date,unitPrice:entry.price==null?null:entry.price / entry.pack,
    litresPerUnit:entry.litresPerUnit ?? null,useBy:entry.useBy ?? ''
  }));
}
function capacity(lots,limits,containers) {
 const result=volumeAt(lots,limits,containers);
 return result.exceeded.length?{ok:false,reason:'Kapaciteten i '+result.exceeded.map(z=>zones[z]).join(', ')+' overskrides.'}:{ok:true,estimated:!result.certified};
}
export function validatePlan(state, meals, basket, start) {
  if (new Set(meals.map(meal => meal.id)).size !== meals.length) return {ok:false,reason:'Retterne skal være forskellige.'};
  let lots = [...state.lots,...basketLots(basket,start)];
  const peak = capacity(lots,state.capacity,state.containers);
  if (!peak.ok) return peak;
  const reserved = reserveRoutines({...state,lots},start,7);
  if (Object.keys(reserved.missing).length) return {ok:false,reason:'De faste varer kan ikke reserveres.'};
  lots = reserved.lots;
  let value = 0;
  let unknownValue = false;
  for (const meal of meals) {
    const use = take(lots,meal.need,meal.date);
    if (Object.keys(use.missing).length) return {ok:false,reason:'En ret mangler råvarer på maddagen.'};
    lots = use.lots;
    value += use.value;
    unknownValue ||= use.unknownValue;
  }
  const end = dateOffset(start,6);
  return {ok:true,lots,value,unknownValue,capacityUnknown:peak.estimated,
    expiring:lots.filter(lot => lot.useBy && lot.useBy <= end)};
}
function sizedBasket(state, meals, start) {
  const demand = {...state.staples};
  const lastUse = Object.fromEntries(Object.keys(demand).map(item => [item,dateOffset(start,6)]));
  for (const meal of meals) {
    for (const [item,q] of Object.entries(meal.need)) {
      demand[item] = (demand[item] ?? 0) + q;
      if (!lastUse[item] || lastUse[item] < meal.date) lastUse[item] = meal.date;
    }
  }
  const basket = [];
  for (const [item,q] of Object.entries(demand)) {
    const available = state.lots.filter(lot => lot.item === item && eligible(lot,lastUse[item])
      && (!lot.acquired || lot.acquired <= start)).reduce((sum,lot) => sum + lot.quantity,0);
    if (available >= q) continue;
    const pack = packFor(item,state,start);
    if (!pack) return null;
    basket.push({...pack,count:Math.ceil((q - available) / pack.pack)});
  }
  return basket;
}
export const cash = basket => basket.some(line=>line.price==null)?null:Math.round(basket.reduce((sum,line) => sum + line.count * line.price,0)*100)/100;

function combinations(values,n,from=0,picked=[]) {
  if (!n) return [picked];
  return values.slice(from).flatMap((value,index) => combinations(values,n-1,from+index+1,[...picked,value]));
}
function variants(template, portions) {
  return ['',...Object.keys(template.swap ?? {})].map(swap => dish(template.id,portions,swap));
}
function mergeBaskets(a,b) {
  const lines = new Map(a.map(line => [line.item,line]));
  for (const line of b) {
    if ((lines.get(line.item)?.count ?? 0) < line.count) lines.set(line.item,line);
  }
  return [...lines.values()];
}
export function plan(state,{count,portions,start=today(),budget=Infinity,locked=[],same=false,away=[]}) {
  const availableDays = Array.from({length:7},(_,i) => dateOffset(start,i)).filter(date => !away.includes(date));
  if (!Number.isInteger(count) || count < 1 || count > availableDays.length || locked.length > count) return [];
  const alternatives = combinations(recipes,count)
    .filter(selection => locked.every(lock => selection.some(template => template.id === lock.id)))
    .flatMap(selection => selection.reduce((lists,template) => {
      const lock = locked.find(entry => entry.id === template.id);
      const choices = lock ? [dish(lock.id,lock.portions,lock.variant)] : variants(template,portions);
      return lists.flatMap(list => choices.map(choice => [...list,choice]));
    },[[]]))
    .flatMap(selection => {
      const lockedDates = locked.map(entry => entry.date).filter(Boolean);
      if (new Set(lockedDates).size !== lockedDates.length || lockedDates.some(date => !availableDays.includes(date))) return [];
      const freeDates = availableDays.filter(date => !lockedDates.includes(date));
      const meals = selection.map(meal => ({...meal,date:locked.find(entry => entry.id === meal.id)?.date ?? freeDates.shift()}))
        .sort((a,b) => a.date.localeCompare(b.date));
      const basket = sizedBasket(state,meals,start);
      if (!basket || cash(basket)===null&&Number.isFinite(budget) || cash(basket) > budget) return [];
      const check = validatePlan(state,meals,basket,start);
      return check.ok ? [{meals,basket,check,key:selection.map(meal => meal.id).join('/'),start}] : [];
    }).sort((a,b) => (cash(a.basket)??Infinity)-(cash(b.basket)??Infinity));
  if (!same) return [...new Map(alternatives.slice().reverse().map(entry => [entry.key,entry])).values()]
    .sort((a,b) => (cash(a.basket)??Infinity)-(cash(b.basket)??Infinity)).slice(0,5);
  let winner;
  for (const [i,a] of alternatives.entries()) {
    for (const b of alternatives.slice(i+1)) {
      if (a.key === b.key) continue;
      const basket = mergeBaskets(a.basket,b.basket);
      const cost = cash(basket);
      if (cost===null&&Number.isFinite(budget) || cost > budget || (winner && (cost??Infinity) >= (winner.cost??Infinity))) continue;
      const first = validatePlan(state,a.meals,basket,start);
      const second = validatePlan(state,b.meals,basket,start);
      if (first.ok && second.ok) winner = {cost,options:[{...a,basket,check:first},{...b,basket,check:second}]};
    }
  }
  return winner?.options ?? [];
}
