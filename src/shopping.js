import {additionalNeeds} from './recurring.js';
import {packFor,today} from './domain.js';
import {micros} from './inventory.js';
import {catalog} from './data.js';
import {zones} from './domain.js';

export const stockStatuses = ['På lager','Snart tom','Løbet tør','Ikke på lager'];
export const emptyShopping = () => ({manual:{},statuses:{},suppressed:[],fulfilled:{},checked:[],unconfirmedLots:[]});
const products = state => ({...catalog,...state.custom});
const positive = q => Number.isFinite(q) && q > 0 && q <= 1e9;
const safeId = id => typeof id === 'string' && !['__proto__','constructor','prototype'].includes(id);
const known = (state,id) => safeId(id) && Object.hasOwn(products(state),id);
const record = x => x && typeof x === 'object' && !Array.isArray(x);
export const availableLots = state => state.lots.filter(lot=>!state.shopping.unconfirmedLots.includes(lot.id)
  && !['Løbet tør','Ikke på lager'].includes(state.shopping.statuses[lot.item]));
export function confirmLotQuantity(state,id) {
  if (!state.lots.some(l=>l.id===id && positive(l.quantity))) throw Error('Partiet skal have en bekræftet mængde.');
  const lot=state.lots.find(l=>l.id===id);
  return {...state,shopping:{...state.shopping,
    unconfirmedLots:['unverified','excluded'].includes(lot.safetyStatus)?[...new Set([...state.shopping.unconfirmedLots,id])]:state.shopping.unconfirmedLots.filter(x=>x!==id),
    statuses:{...state.shopping.statuses,[lot.item]:'På lager'}}};
}
const date = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)
  && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10) === x;

export function validateShopping(state) {
  const s = state.shopping;
  if (!record(s) || !record(s.manual) || !record(s.statuses) || !record(s.fulfilled)
    || !Array.isArray(s.suppressed) || !Array.isArray(s.checked) || !Array.isArray(s.unconfirmedLots)
    || !s.unconfirmedLots.every(id=>typeof id==='string' && id.length>0)) throw Error('Ugyldig indkøbsliste.');
  for (const [id,row] of Object.entries(s.manual)) {
    if (!known(state,id) || !record(row) || !(row.quantity === null || positive(row.quantity))
      || typeof row.note !== 'string' || row.note.length > 500
      || (row.fulfilledBaseline!==undefined && (!Number.isFinite(row.fulfilledBaseline) || row.fulfilledBaseline<0 || row.fulfilledBaseline>1e9))
      || typeof row.store !== 'string' || row.store.length > 80) throw Error('Ugyldig manuel vare.');
  }
  if (!Object.entries(s.statuses).every(([id,status])=>known(state,id) && stockStatuses.includes(status))
    || !Object.entries(s.fulfilled).every(([id,q])=>known(state,id) && Number.isFinite(q) && q>=0 && q<=1e9)
    || ![...s.suppressed,...s.checked].every(id=>known(state,id))) throw Error('Ugyldige lagerstatusser.');
  return s;
}

export function shoppingRows(state) {
  const s = state.shopping;
  const rows = new Map();
  const anchor=state.routines?.anchor||today();
  const live=!state.plan;
  const base=live?additionalNeeds(state,[],anchor,7):null;
  const basket=live?Object.entries(base.missing).map(([item,q])=>({item,pack:q,count:1,price:null,store:'',reasons:base.reasons[item]})):state.plan.basket;
  for (const line of basket) {
    const old = rows.get(line.item);
    const quantity = line.pack*line.count;
    rows.set(line.item,{item:line.item,calculated:(old?.calculated ?? 0)+quantity,
      cost:line.price==null||old?.cost===null?null:(old?.cost??0)+line.price*line.count,store:old?.store ?? line.store,reasons:[...new Set([...(old?.reasons??[]),...(line.reasons??['Madplan'])])],liveCalculated:live});
  }
  for (const [id,status] of Object.entries(s.statuses)) {
    if (status!=='Løbet tør' || s.suppressed.includes(id)) continue;
    const row = rows.get(id) ?? {item:id,calculated:0,cost:null,store:'',reasons:[]};
    row.reasons.push('Løbet tør');rows.set(id,row);
  }
  for (const [id,manual] of Object.entries(s.manual)) {
    const row = rows.get(id) ?? {item:id,calculated:0,cost:null,store:'',reasons:[]};
    row.manual = manual; row.reasons.push('Manuelt'); rows.set(id,row);
  }
  // Suppression only dismisses a depleted-stock request; never suppress a plan's calculated need.
  return [...rows.values()].map(row=>{
    const controlled=!!state.plan?.weekly;
    const total = controlled?(row.manual?.quantity===null?null:row.calculated||row.manual?.quantity||null):row.manual?.quantity ?? (row.calculated || null);
    const done = s.fulfilled[row.item] ?? 0;
    const baseline=row.manual?.fulfilledBaseline ?? 0;
    const calculatedRemaining=row.liveCalculated?row.calculated:Math.max(0,row.calculated-done);
    return {...row,cost:controlled&&done>0?null:row.cost,controlled,total,quantity:controlled?(total===null?null:Math.max(0,total-done)):row.manual?(total===null?null:Math.max(0,total-(done-baseline))):(row.liveCalculated?row.calculated:total===null?null:Math.max(0,total-done)),calculatedRemaining,
      note:row.manual?.note ?? '',store:row.manual?.store || row.store,
      checked:s.checked.includes(row.item),unit:products(state)[row.item].unit};
  }).filter(row=>row.quantity===null || row.quantity>1e-8);
}

export function setStockStatus(state,id,status) {
  if (!known(state,id) || !stockStatuses.includes(status)) throw Error('Ukendt vare eller lagerstatus.');
  const s=state.shopping;
  return {...state,shopping:{...s,statuses:{...s.statuses,[id]:status},
    unconfirmedLots:['Løbet tør','Ikke på lager'].includes(status)
      ? [...new Set([...s.unconfirmedLots,...state.lots.filter(l=>l.item===id).map(l=>l.id)])]
      : s.unconfirmedLots,
    suppressed:s.suppressed.filter(x=>x!==id)}};
}
export function setManual(state,id,quantity,note='',store='') {
  if (!known(state,id) || !(quantity===null || positive(quantity)) || typeof note!=='string'
    || note.length>500 || typeof store!=='string' || store.length>80) throw Error('Kontrollér vare, mængde og note.');
  const s=state.shopping;
  // The explicit amount is the new remaining amount, not an extra demand on top of a plan.
  return {...state,shopping:{...s,manual:{...s.manual,[id]:{quantity,note:note.trim(),store:store.trim(),fulfilledBaseline:s.fulfilled[id]??0}},
    suppressed:s.suppressed.filter(x=>x!==id)}};
}
export function removeShopping(state,id) {
  const s=state.shopping;const manual={...s.manual};delete manual[id];
  return {...state,shopping:{...s,manual,suppressed:[...new Set([...s.suppressed,id])],checked:s.checked.filter(x=>x!==id)}};
}
export function checkShopping(state,id,checked) {
  if (!shoppingRows(state).some(row=>row.item===id)) throw Error('Varen findes ikke længere på listen.');
  const s=state.shopping;
  return {...state,shopping:{...s,checked:checked?[...new Set([...s.checked,id])]:s.checked.filter(x=>x!==id)}};
}
export function replanShopping(state) {
  // Manual rows/notes/status choices survive; new calculated needs use the actual updated stock.
  const manual=Object.fromEntries(Object.entries(state.shopping.manual).map(([id,row])=>[id,
    {...row,quantity:row.quantity===null?null:Math.max(0,row.quantity-((state.shopping.fulfilled[id]??0)-(row.fulfilledBaseline??0))),fulfilledBaseline:0}])
    .filter(([,row])=>row.quantity===null || row.quantity>1e-8));
  return {...state,shopping:{...state.shopping,manual,fulfilled:{},checked:[]}};
}
export function confirmPurchases(state,command) {
  if (!safeId(command.id) || !command.id || !date(command.date) || !Array.isArray(command.lines)
    || !command.lines.length) throw Error('Ugyldigt køb.');
  const previous=state.events.find(e=>e.id===command.id);
  if (previous) {
    if (previous.type==='shopping-purchase' && JSON.stringify(previous.command)===JSON.stringify(command)) return state;
    throw Error('Købs-ID er allerede brugt med andet indhold.');
  }
  if (new Set(command.lines.map(l=>l.item)).size!==command.lines.length) throw Error('Samme vare må kun forekomme én gang i et køb.');
  const current=new Map(shoppingRows(state).map(row=>[row.item,row]));
  let next=state;
  const lots=[];const fulfilled={...state.shopping.fulfilled};
  const statuses={...state.shopping.statuses};
  for (const line of command.lines) {
    const row=current.get(line.item);
    if (!row || !positive(line.quantity) || !Object.hasOwn(zones,line.zone)
      || (line.price!==null && (!Number.isFinite(line.price)||line.price<0))
      || (row.quantity!==null && line.quantity-row.quantity>1e-8)) throw Error('Kontrollér den faktisk købte mængde og opbevaring.');
    lots.push({id:command.id+':'+line.item,item:line.item,quantity:line.quantity,zone:line.zone,
      acquired:command.date,useBy:'',unitPrice:line.price===null?null:line.price/line.quantity,litresPerUnit:null});
    fulfilled[line.item]=(micros(fulfilled[line.item]??0)+micros(line.quantity))/1e6;
    statuses[line.item]='På lager';
  }
  const bought=new Set(command.lines.map(l=>l.item));
  next={...next,lots:[...state.lots,...lots],events:[...state.events,{id:command.id,type:'shopping-purchase',date:command.date,command,lots}],
    shopping:{...state.shopping,fulfilled,statuses,checked:state.shopping.checked.filter(id=>!bought.has(id))}};
  const completed=new Set(command.lines.filter(line=>current.get(line.item).quantity!==null
    && current.get(line.item).quantity-line.quantity<=1e-8).map(line=>line.item));
  const manual={...next.shopping.manual};for (const id of completed) delete manual[id];
  // Fulfilment is separate from calculated requirements. A smaller manual override
  // must reveal the still-unmet plan requirement when that manual request is done.
  next={...next,shopping:{...next.shopping,manual}};
  // Unknown-quantity requests are resolved by the explicit purchase, not turned into perpetual rows.
  for (const line of command.lines) {
    if (current.get(line.item).total===null) next=removeShopping(next,line.item);
  }
  return {...next,purchased:shoppingRows(next).length===0};
}
