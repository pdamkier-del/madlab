import {safeId,safeDemandId,isRecord} from './contracts.js';
import {catalog} from './data.js';
import {allocationEligible,micros,subtractQuantity} from './inventory.js';
const clone=value=>structuredClone(value);
const id=v=>safeId(v,160);
const canonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const record=isRecord;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const addDay=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const product=(s,key)=>{const all={...catalog,...s.custom};return Object.hasOwn(all,key)?all[key]:null;};
export const emptyRoutines=()=>({version:1,people:{},habits:{},exceptions:{},targets:{},consumed:{},anchor:''});
export function validateRoutines(state){
 if(state.routines===undefined){if(state.events?.some(e=>e.type==='routine-consumed'))throw Error('Daglig historik mangler profildata.');return;}
 const r=state.routines;if(!record(r)||(r.version!==undefined&&r.version!==1)||!['people','habits','exceptions','targets','consumed'].every(k=>record(r[k]))||!(r.anchor===''||date(r.anchor)))throw Error('Ugyldige daglige behov.');
 for(const[key,p]of Object.entries(r.people))if(!id(key)||!record(p)||typeof p.name!=='string'||!p.name.trim()||p.name.length>80)throw Error('Ugyldig person.');
 for(const[key,h]of Object.entries(r.habits))if(!id(key)||!record(h)||!Object.hasOwn(r.people,h.person)||!product(state,h.item)||!micros(h.quantity)||!Array.isArray(h.weekdays)||!h.weekdays.length||new Set(h.weekdays).size!==h.weekdays.length||!h.weekdays.every(n=>Number.isInteger(n)&&n>=0&&n<=6)||!['morgen','frokost','aften'].includes(h.slot)||!date(h.from)||(h.until!==''&&(!date(h.until)||h.until<h.from)))throw Error('Kontrollér vane, person, mængde og dage.');
 for(const[key,e]of Object.entries(r.exceptions))if(!record(e)||key!==e.date+'@'+e.person||!date(e.date)||!Object.hasOwn(r.people,e.person)||typeof e.away!=='boolean'||!record(e.quantities)||!Object.entries(e.quantities).every(([key,q])=>Object.hasOwn(r.habits,key)&&r.habits[key].person===e.person&&micros(q)>=0))throw Error('Ugyldig undtagelse.');
 for(const[item,t]of Object.entries(r.targets))if(!product(state,item)||!record(t)||micros(t.min)<0||!micros(t.target)||t.target<t.min||(t.active!==undefined&&typeof t.active!=='boolean'))throw Error('Kontrollér minimum og ønsket lager.');
 for(const[key,c]of Object.entries(r.consumed))if(!record(c)||!safeDemandId(key)||key!==c.habit+'@'+c.date||!date(c.date)||!product(state,c.item)||!id(c.habit)||!id(c.person)||micros(c.quantity)<0)throw Error('Ugyldig registrering af dagligt forbrug.');
 for(const e of state.events??[])if(e.type==='routine-consumed'){
  const d=e.demand;if(!record(d)||!safeDemandId(d.id)||d.id!==d.habit+'@'+d.date||d.date!==e.date||!id(d.habit)||!id(d.person)||!product(state,d.item)||d.unit!==product(state,d.item).unit||![true,false,null].includes(d.food)||!micros(d.quantity)||micros(d.remaining)>micros(d.quantity)||!micros(e.quantity)||micros(e.quantity)>micros(d.remaining)||!Array.isArray(e.before)||!Array.isArray(e.after)||!Array.isArray(e.allocations)||!e.before.every(record)||!e.after.every(record)||!e.allocations.every(record))throw Error('Ugyldig daglig historik.');
  const before=new Map(e.before.map(l=>[l.id,l])),after=new Map(e.after.map(l=>[l.id,l]));
  if(before.size!==e.before.length||after.size!==e.after.length||new Set(e.allocations.map(a=>a.lot)).size!==e.allocations.length||e.allocations.length!==before.size||e.allocations.reduce((n,a)=>n+micros(a.quantity),0)!==micros(e.quantity))throw Error('Ugyldig historisk allokering.');
  for(const a of e.allocations){const old=before.get(a.lot),remaining=after.get(a.lot);if(!old||a.item!==d.item||old.item!==d.item||remaining&&remaining.item!==d.item||micros(old.quantity)-micros(a.quantity)!==micros(remaining?.quantity??0))throw Error('Ugyldig historisk lagerbalance.');}
  for(const key of after.keys())if(!before.has(key))throw Error('Ugyldigt historisk output.');
 }
 const consumptionEvents=(state.events??[]).filter(e=>e.type==='routine-consumed'),byId=new Map(consumptionEvents.map(e=>[e.id,e])),undos=(state.events??[]).filter(e=>e.type==='routine-consumption-undone'),undone=new Set(undos.map(e=>e.compensates));
 if(undone.size!==undos.length||undos.some(e=>!byId.has(e.compensates)))throw Error('Ugyldig modpostering af dagligt forbrug.');
 const totals=new Map(),metadata=new Map();for(const e of consumptionEvents)if(!undone.has(e.id)){const old=metadata.get(e.demand.id);if(old&&['person','habit','item','date'].some(k=>old[k]!==e.demand[k]))throw Error('Daglig identitet er omfordelt.');metadata.set(e.demand.id,e.demand);totals.set(e.demand.id,(totals.get(e.demand.id)??0)+micros(e.quantity));}
 for(const[key,c]of Object.entries(r.consumed))if(micros(c.quantity)!==(totals.get(key)??0))throw Error('Daglig tæller svarer ikke til hændelserne.');
 for(const[key,d]of metadata){const c=r.consumed[key];if(!c||['person','habit','item','date'].some(k=>c[k]!==d[k]))throw Error('Daglig historik mangler den oprindelige identitet.');}
}
export function dailyDemands(state,start,days=7){
 if(!date(start)||!Number.isInteger(days)||days<1||days>366)throw Error('Ugyldig reservationsperiode.');
 validateRoutines(state);const r=state.routines??emptyRoutines(),out=[];
 for(let offset=0;offset<days;offset++){const day=addDay(start,offset),weekday=(new Date(day+'T12:00:00Z').getUTCDay()+6)%7;
  for(const[habit,h]of Object.entries(r.habits)){
   if(day<h.from||(h.until&&day>h.until)||!h.weekdays.includes(weekday))continue;
   const exception=r.exceptions[day+'@'+h.person];if(exception?.away)continue;
   const quantity=exception&&Object.hasOwn(exception.quantities,habit)?exception.quantities[habit]:h.quantity;
   if(!quantity)continue;const demandId=habit+'@'+day,done=r.consumed[demandId]?.quantity??0;
   const p=product(state,h.item),food=Object.hasOwn(state.custom,h.item)?p.food??null:p.kind==='nonfood'?false:true;
   out.push({id:demandId,habit,person:h.person,item:h.item,date:day,slot:h.slot,quantity,remaining:Math.max(0,micros(quantity)-micros(done))/1e6,unit:p.unit,food});
  }
 }
 const slots={morgen:0,frokost:1,aften:2};return out.sort((a,b)=>a.date.localeCompare(b.date)||slots[a.slot]-slots[b.slot]||a.id.localeCompare(b.id));
}
function usable(state){return state.lots.filter(l=>!state.shopping.unconfirmedLots.includes(l.id)&&!['Løbet tør','Ikke på lager'].includes(state.shopping.statuses[l.item]));}
function allocate(lots,item,quantity,day){
 let remaining=micros(quantity);const allocations=[];
 const candidates=lots.filter(l=>l.item===item&&allocationEligible(l,day)).sort((a,b)=>(a.useBy||a.bestBefore||'9999').localeCompare(b.useBy||b.bestBefore||'9999')||(a.acquired||'').localeCompare(b.acquired||'')||a.id.localeCompare(b.id));
 for(const l of candidates){const used=Math.min(remaining,micros(l.quantity));if(!used)continue;l.quantity=subtractQuantity(l.quantity,used/1e6);remaining-=used;allocations.push({lot:l.id,item,quantity:used/1e6});}
 return{missing:remaining/1e6,allocations};
}
export function reserveRoutines(state,start,days=7){
 const lots=clone(usable(state)),missing={},reasons={},demands=dailyDemands(state,start,days);
 const request=(item,q,day,reason)=>{const result=allocate(lots,item,q,day);if(result.missing){missing[item]=((micros(missing[item]??0)+micros(result.missing))/1e6);(reasons[item]??=new Set()).add(reason);}return result;};
 for(const d of demands)d.reservation=request(d.item,d.remaining,d.date,'Personvaner');
 for(const[item,q]of Object.entries(state.staples))request(item,q,addDay(start,days-1),'Ugentlig fællesreserve');
 return{lots:lots.filter(l=>l.quantity>0),missing,reasons,demands};
}
export function additionalNeeds(state,meals,start,days=7,includeTargets=true){
 const result=reserveRoutines(state,start,days),end=addDay(start,days-1);
 for(const meal of [...meals].sort((a,b)=>(a.date??end).localeCompare(b.date??end)))for(const[item,q]of Object.entries(meal.need)){
  const {missing}=allocate(result.lots,item,q,meal.date??end);if(missing){result.missing[item]=(micros(result.missing[item]??0)+micros(missing))/1e6;(result.reasons[item]??=new Set()).add('Madplan');}
 }
 const targetTerminal={};
 for(const[item,target]of Object.entries(state.routines?.targets??{})){
  const terminal=result.lots.filter(l=>l.item===item&&allocationEligible(l,end)).reduce((n,l)=>n+micros(l.quantity),0)/1e6;
  targetTerminal[item]=terminal;
  if(includeTargets&&(terminal<target.min||target.active)&&terminal<target.target){const need=(micros(target.target)-micros(terminal))/1e6;result.missing[item]=(micros(result.missing[item]??0)+micros(need))/1e6;(result.reasons[item]??=new Set()).add('Minimumslager');}
 }
 return{...result,targetTerminal,reasons:Object.fromEntries(Object.entries(result.reasons).map(([k,v])=>[k,[...v]]))};
}
export function editRoutine(state,command){
 const next=clone(state),r=next.routines??=emptyRoutines(),p=command.payload;
 if(command.kind==='person-set'){if(!p.remove&&!Object.hasOwn(r.people,p.id)&&Object.values(r.consumed).some(c=>c.person===p.id))throw Error('Brug et nyt person-id; historik må ikke omfordeles.');if(!id(p.id))throw Error('Ugyldig person.');if(p.remove){if(Object.values(r.habits).some(h=>h.person===p.id))throw Error('Fjern personens vaner først.');delete r.people[p.id];for(const[key,e]of Object.entries(r.exceptions))if(e.person===p.id)delete r.exceptions[key];}else r.people[p.id]={name:p.name};}
 else if(command.kind==='habit-set'){
  if(!id(p.id))throw Error('Ugyldig vane.');const old=r.habits[p.id];
  if(p.remove){delete r.habits[p.id];for(const e of Object.values(r.exceptions))delete e.quantities[p.id];}
  else{if(!old&&Object.values(r.consumed).some(c=>c.habit===p.id))throw Error('Brug et nyt vane-id; historik bevares.');if(old&&(old.item!==p.habit?.item||old.person!==p.habit?.person)&&Object.values(r.consumed).some(c=>c.habit===p.id&&c.quantity>0))throw Error('Opret en ny vane for anden person eller vare; historik bevares.');r.habits[p.id]=clone(p.habit);}
 }else if(command.kind==='exception-set'){const key=p.date+'@'+p.person;if(p.remove)delete r.exceptions[key];else r.exceptions[key]={date:p.date,person:p.person,away:p.away,quantities:clone(p.quantities??{})};}
 else if(command.kind==='target-set'){if(!product(next,p.item))throw Error('Ukendt vare.');if(p.min===0&&p.target===0)delete r.targets[p.item];else r.targets[p.item]={min:p.min,target:p.target};}
 else if(command.kind==='period-roll'){if(!date(p.start))throw Error('Ugyldig periode.');r.anchor=p.start;}
 else throw Error('Ukendt behovsændring.');
 if(!r.anchor)r.anchor=command.date;validateRoutines(next);return next;
}
export function consumeRoutine(state,command){
 const next=clone(state),r=next.routines??=emptyRoutines(),p=command.payload;
 const demand=dailyDemands(next,command.date,1).find(d=>d.id===p.demandId);
 if(!demand||!micros(p.quantity)||p.quantity>demand.remaining)throw Error('Kontrollér den faktisk brugte mængde og dagens restbehov.');
 const lots=clone(usable(next)),use=allocate(lots,demand.item,p.quantity,command.date);if(use.missing)throw Error('Der mangler afstemt lager til det faktiske forbrug.');
 const used=new Map(use.allocations.map(a=>[a.lot,a.quantity]));const before=next.lots.filter(l=>used.has(l.id)).map(clone);
 next.lots=next.lots.map(l=>({...l,quantity:subtractQuantity(l.quantity,used.get(l.id)??0)})).filter(l=>l.quantity>0);
 const after=next.lots.filter(l=>used.has(l.id)).map(clone);const old=r.consumed[demand.id]?.quantity??0;
 r.consumed[demand.id]={habit:demand.habit,person:demand.person,item:demand.item,date:demand.date,quantity:(micros(old)+micros(p.quantity))/1e6};
 r.anchor=command.date;
 next.events.push({id:command.id,date:command.date,type:'routine-consumed',demand:clone(demand),quantity:p.quantity,allocations:use.allocations,before,after,undoneBy:null});return next;
}
export function undoRoutine(state,command){
 const next=clone(state),entry=next.events.find(e=>e.id===command.payload.eventId&&e.type==='routine-consumed');
 if(!entry||next.events.some(e=>e.type==='routine-consumption-undone'&&e.compensates===entry.id))throw Error('Forbruget kan ikke fortrydes.');const ids=new Set(entry.before.map(l=>l.id));
 if(canonical(next.lots.filter(l=>ids.has(l.id)))!==canonical(entry.after))throw Error('De berørte partier er ændret; afstem før fortrydelse.');
 next.lots=[...next.lots.filter(l=>!ids.has(l.id)),...clone(entry.before)];const consumed=next.routines?.consumed[entry.demand.id];if(!consumed||consumed.quantity<entry.quantity)throw Error('Forbrugshistorikken er ændret.');
 consumed.quantity=subtractQuantity(consumed.quantity,entry.quantity);
 next.events.push({id:command.id,date:command.date,type:'routine-consumption-undone',compensates:entry.id});return next;
}

export function nutritionDemandCoverage(demands){return{food:demands.filter(d=>d.food===true),nonFood:demands.filter(d=>d.food===false),unknown:demands.filter(d=>d.food===null)};}

export function latchTargets(state){
 if(!state.routines)return state;
 const start=state.routines.anchor||state.plan?.start;if(!start)return state;
 const projection=additionalNeeds(state,state.plan?.meals.filter(m=>m.status==='active')??[],start,7,false);
 const next={...state,routines:{...state.routines,targets:{...state.routines.targets}}};
 for(const[item,t]of Object.entries(next.routines.targets)){const q=projection.targetTerminal[item];next.routines.targets[item]={...t,active:q<t.target&&(q<t.min||t.active===true)};}
 return next;
}
