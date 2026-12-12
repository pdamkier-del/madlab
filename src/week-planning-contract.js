import {shape,safeId,calendarDate,isRecord} from './contracts.js';
import {dateOffset} from './domain.js';
import {availableLots} from './shopping.js';
import {allocationEligible} from './inventory.js';
export const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export const cmp=(a,b)=>a<b?-1:a>b?1:0;
export const nutrientNames=['kcal','protein','fat','availableCarbs','fiber'];
const finite=x=>Number.isFinite(x)&&x>=0&&x<=1e9;
const strings=x=>Array.isArray(x)&&x.length<=100&&new Set(x).size===x.length&&x.every(s=>typeof s==='string'&&s.length>0&&s.length<=160);
export function range(x){shape(x,['min','max']);if(!Object.keys(x).length||!Object.values(x).every(finite)||x.min!==undefined&&x.max!==undefined&&x.min>x.max)throw Error('Ugyldigt interval.');return x;}
export function preferences(x={}){
 shape(x,['cuisines','equipment','techniques','maxActiveMinutes','maxElapsedMinutes','maxLeadMinutes','mealTypes','ambitions','stockItems','favoritesOnly','noveltyOnly','seasons','nutritionPerServing']);
 for(const [k,v]of Object.entries(x)){if(k==='nutritionPerServing'){shape(v,nutrientNames);Object.values(v).forEach(range);continue;}if(k.startsWith('max')?!finite(v):['favoritesOnly','noveltyOnly'].includes(k)?typeof v!=='boolean':!strings(v))throw Error('Ugyldigt ønske.');}return x;
}
export function planningRequest(state,request){
 shape(request,['version','start','revision','slots','eligibleRecipeIds','approvals','away','budgetOre','meatG','nutritionPerServing','purchaseFacts','maxEvaluations','maxNodes','limit'],['version','start','revision','slots','eligibleRecipeIds','approvals']);
 if(request.version!==1||!calendarDate(request.start)||request.revision!==state.revision||!Array.isArray(request.slots)||!request.slots.length||request.slots.length>7||!strings(request.eligibleRecipeIds)||!request.eligibleRecipeIds.every(id=>safeId(id,160))||!isRecord(request.approvals)||!Object.entries(request.approvals).every(([id,v])=>safeId(id,160)&&['approved','rejected','pending'].includes(v)))throw Error('Ugyldig eller forældet ugeforespørgsel.');
 const away=request.away??[];if(!Array.isArray(away)||new Set(away).size!==away.length||!away.every(calendarDate))throw Error('Ugyldige fraværsdage.');
 const dates=Array.from({length:7},(_,i)=>dateOffset(request.start,i)).filter(d=>!away.includes(d)),ids=new Set();
 const explicit=new Set();
 const checked=request.slots.map(s=>{shape(s,['id','portions','date','lockedId','hard','soft'],['id','portions']);if(!safeId(s.id,160)||ids.has(s.id)||!Number.isInteger(s.portions)||s.portions<1||s.portions>20||s.lockedId!==undefined&&!safeId(s.lockedId,160))throw Error('Ugyldigt eller gentaget slot.');ids.add(s.id);if(s.date!=null){if(!dates.includes(s.date))throw Error('Maddagen ligger uden for ugen eller på en fraværsdag.');if(explicit.has(s.date))throw Error('Flere retter på samme modeldag kræver særskilt tidsplan.');explicit.add(s.date);}return {...s,hard:preferences(s.hard),soft:preferences(s.soft)};});
 const remainingDates=dates.filter(d=>!explicit.has(d));let nextDate=0;
 const slots=checked.map(s=>{const date=s.date??remainingDates[nextDate++];if(!date)throw Error('Maddagen ligger uden for ugen eller på en fraværsdag.');return {...s,date};});
 if(request.budgetOre!==undefined&&(!Number.isSafeInteger(request.budgetOre)||request.budgetOre<0))throw Error('Ugyldigt budget.');
 if(request.meatG!==undefined)range(request.meatG);
 if(request.nutritionPerServing!==undefined){shape(request.nutritionPerServing,nutrientNames);for(const r of Object.values(request.nutritionPerServing))range(r);}
 const purchaseFacts=request.purchaseFacts??{};if(!isRecord(purchaseFacts))throw Error('Ugyldige købsfakta.');
 for(const [id,p]of Object.entries(purchaseFacts)){if(!safeId(id))throw Error('Ugyldig vare.');shape(p,['zone','useBy','litresPerUnit','fixedLitres','source']);if(p.zone!==undefined&&!['køl','frys','skab'].includes(p.zone)||p.useBy!==undefined&&p.useBy!==''&&!calendarDate(p.useBy)||['litresPerUnit','fixedLitres'].some(k=>p[k]!==undefined&&!finite(p[k]))||(['litresPerUnit','fixedLitres'].some(k=>p[k]!==undefined)&&(!p.source||typeof p.source!=='string'))||p.source!==undefined&&(typeof p.source!=='string'||!p.source.trim()))throw Error('Ugyldige købsfakta.');}
 for(const [k,max]of [['maxEvaluations',1000],['maxNodes',20000],['limit',20]])if(request[k]!==undefined&&(!Number.isInteger(request[k])||request[k]<1||request[k]>max))throw Error('Søgegrænsen er overskredet.');
 return {...request,slots,away,purchaseFacts,maxEvaluations:request.maxEvaluations??1000,maxNodes:request.maxNodes??20000,limit:request.limit??10};
}
export function checkPreference(meal,entry,pref,state){
 const blocked=[],unknown=[],matched=[];const m=entry.metadataFor?.(meal.portions)??entry.metadata??{};
 for(const [key,want]of Object.entries(pref)){
  if((Array.isArray(want)&&!want.length)||want===false)continue;
  if(key==='nutritionPerServing'){let failed=false,missing=false;for(const [k,r]of Object.entries(want)){const n=meal.nutrition?.[k];if(n==null){missing=true;continue;}const value=n/meal.portions;if(r.min!==undefined&&value<r.min||r.max!==undefined&&value>r.max)failed=true;}if(failed)blocked.push(key);if(missing)unknown.push(key);if(!failed&&!missing)matched.push(key);continue;}
  let value;
  if(key==='stockItems')value=meal.inputs.filter(i=>availableLots(state).some(l=>l.item===i.item&&allocationEligible(l,meal.planningDate??state.routines?.anchor??state.plan?.start??'9999-12-31'))).map(i=>i.item);
  else if(key==='favoritesOnly')value=state.favorites.includes(entry.baseId);
  else if(key==='noveltyOnly')value=state.history.some(e=>!e.undoneBy&&(e.meal?.baseIdentity===entry.baseId||e.meal?.id===entry.baseId||e.recipe===entry.baseId))?false:state.history.some(e=>e.legacy&&!e.meal)?null:true;
  else if(key.startsWith('max'))value=m[{maxActiveMinutes:'activeMinutes',maxElapsedMinutes:'elapsedMinutes',maxLeadMinutes:'leadMinutes'}[key]];
  else value=m[key];
  if(value===null||value===undefined){unknown.push(key);continue;}
  const ok=key.startsWith('max')?value<=want:['favoritesOnly','noveltyOnly'].includes(key)?value===true:want.some(x=>value.includes(x))||key==='seasons'&&value.includes('helaar');
  (ok?matched:blocked).push(key);
 }
 return {blocked,unknown,matched};
}
