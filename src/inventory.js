import {safeId as canonicalId} from './contracts.js';
import {catalog} from './data.js';
const zones=['køl','frys','skab'];
const clone=structuredClone;
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const safeId=canonicalId;
const canonical=v=>JSON.stringify(v,(_,x)=>record(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
export function micros(q){
 if(!Number.isFinite(q)||q<0||q>1e9||Math.abs(q*1e6-Math.round(q*1e6))>0.001)throw Error('Mængder skal være positive og have højst seks decimaler.');
 return Math.round(q*1e6);
}
export const subtractQuantity=(a,b)=>{const rest=micros(a)-micros(b);if(rest<0)throw Error('Partiet har ikke nok tilbage.');return rest/1e6;};
export function validateInventory(state){
 const containers=state.containers??{};
 if(!record(containers))throw Error('Ugyldige beholdere.');
 for(const [id,c]of Object.entries(containers))if(!safeId(id)||!record(c)||!zones.includes(c.zone)||!(c.litres===null||Number.isFinite(c.litres)&&c.litres>=0)||typeof c.source!=='string'||!c.source.trim()||c.source.length>500||(c.label!==undefined&&(typeof c.label!=='string'||c.label.length>80)))throw Error('Kontrollér beholderens plads og kilde.');
 for(const lot of state.lots){
  if(!safeId(lot.id)||!zones.includes(lot.zone)||!Object.hasOwn({...catalog,...state.custom},lot.item)||!micros(lot.quantity))throw Error('Ugyldigt lagerparti.');
  for(const field of['acquired','useBy'])if(lot[field]!==undefined&&lot[field]!==''&&!date(lot[field]))throw Error('Ugyldig partihistorik eller datomærkning.');
  if(lot.litresPerUnit!=null&&(!Number.isFinite(lot.litresPerUnit)||lot.litresPerUnit<0))throw Error('Ugyldigt volumen.');
  const product={...catalog,...state.custom}[lot.item];
  if(lot.unit!==undefined&&lot.unit!==product?.unit)throw Error('Partiets enhed svarer ikke til råvaren.');
  if(lot.basis!==undefined&&lot.basis!==(product?.form??'declared'))throw Error('Ukendt mængdebasis kræver en dokumenteret konvertering.');
  for(const field of['opened','bestBefore','qualityCheckedOn'])if(lot[field]!==undefined&&lot[field]!==''&&!date(lot[field]))throw Error('Ugyldig partihistorik eller datomærkning.');
  if(lot.useBy&&lot.acquired&&lot.useBy<lot.acquired)throw Error('Sidste anvendelse ligger før anskaffelse.');
  if(lot.opened&&lot.acquired&&lot.opened<lot.acquired)throw Error('Åbning ligger før anskaffelse.');
  if(lot.safetyStatus!==undefined&&!['unverified','eligible','excluded'].includes(lot.safetyStatus))throw Error('Ugyldig eligibility.');
  if(lot.containerId!==undefined&&(!safeId(lot.containerId)||!Object.hasOwn(containers,lot.containerId)||containers[lot.containerId].zone!==lot.zone))throw Error('Partiet skal være i samme zone som sin beholder.');
  if(lot.fixedLitres!==undefined&&(!Number.isFinite(lot.fixedLitres)||lot.fixedLitres<0||typeof lot.volumeSource!=='string'||!lot.volumeSource.trim()))throw Error('Fast emballagevolumen kræver kilde og positivt volumen.');
 }
}
export function allocationEligible(lot,day){
 return lot.zone!=='frys'&&(!lot.acquired||lot.acquired<=day)&&(!lot.useBy||lot.useBy>=day)
  &&!['unverified','excluded'].includes(lot.safetyStatus)
  // Best-before is not an automatic safety expiry; a dated human assessment is required after it.
  &&(!lot.bestBefore||lot.bestBefore>=day||lot.qualityCheckedOn>=day);
}
export function volumeAt(lots,limits={},containers={}){
 const known=Object.fromEntries(zones.map(z=>[z,0])),unknown=Object.fromEntries(zones.map(z=>[z,[]]));
 for(const[id,c]of Object.entries(containers)){if(c.litres===null)unknown[c.zone].push('container:'+id);else known[c.zone]+=c.litres;}
 for(const lot of lots){
  if(lot.containerId){if(!Object.hasOwn(containers,lot.containerId)||containers[lot.containerId].zone!==lot.zone)throw Error('Ugyldig delt beholder.');continue;}
  known[lot.zone]+=lot.fixedLitres??0;
  if(lot.litresPerUnit==null)unknown[lot.zone].push(lot.id);else known[lot.zone]+=lot.quantity*lot.litresPerUnit;
 }
 const exceeded=zones.filter(z=>limits[z]!=null&&known[z]>limits[z]+1e-9);
 const unbounded=zones.filter(z=>(known[z]>0||unknown[z].length)&&limits[z]==null);
 return{known,unknown,exceeded,unbounded,certified:exceeded.length===0&&!unbounded.length&&zones.every(z=>unknown[z].length===0)};
}
export function capacityAfter(before,next){
 const a=volumeAt(before.lots,before.capacity,before.containers),b=volumeAt(next.lots,next.capacity,next.containers);
 // Corrections/discards may reduce an existing violation; never certify it as resolved.
 if(b.exceeded.some(z=>b.known[z]>a.known[z]+1e-9))throw Object.assign(Error('Kapaciteten i '+b.exceeded.join(', ')+' overskrides ved denne hændelse.'),{capacity:{before:a,after:b}});
 return{before:a,after:b};
}
// Facts, not food-safety advice. No transition invents a new safe use-by date.
export function applyInventoryEvent(state,event,{procedures={}}={}){
 const next=clone(state),p=event.payload??{};next.containers??={};
 if(!safeId(event.id)||!date(event.date)||(event.sequence!==undefined&&(!Number.isSafeInteger(event.sequence)||event.sequence<0)))throw Error('Ugyldig lagerhændelse.');
 const previous=next.events.find(e=>e.id===event.id);
 if(previous){if(previous.inventoryRequest!==canonical(event))throw Error('Lagerhændelses-ID er genbrugt.');return next;}
 const lot=next.lots.find(l=>l.id===p.id);
 if(event.kind==='add'||event.kind==='correct'){
  if(!p.lot||!safeId(p.lot.id)||!Object.hasOwn({...catalog,...next.custom},p.lot.item)||!zones.includes(p.lot.zone)||!micros(p.lot.quantity))throw Error('Ugyldigt lagerparti.');
  const found=next.lots.find(l=>l.id===p.lot.id);
  if((event.kind==='add'&&found)||(event.kind==='correct'&&!found))throw Error('Partiet er ændret.');
  if((p.lot.safetyStatus!==undefined&&p.lot.safetyStatus!==found?.safetyStatus&&p.lot.safetyStatus!=='unverified'&&p.lot.safetyStatus!=='excluded')||(p.lot.safetyReference!==undefined&&p.lot.safetyReference!==found?.safetyReference))throw Error('Godkendelse af tilstand kan ikke ændres gennem en almindelig lagerrettelse.');
  const updated={...found,...clone(p.lot)};for(const field of['containerId','fixedLitres','volumeSource'])if(updated[field]===null)delete updated[field];
  if((!found&&(updated.opened||updated.phase))||(found&&(updated.zone!==found.zone||updated.item!==found.item||updated.basis!==found.basis||updated.unit!==found.unit||updated.containerId!==found.containerId||updated.opened!==found.opened||updated.phase!==found.phase)))updated.safetyStatus='unverified';
  if(found&&updated.zone!==found.zone)updated.phase=updated.zone==='frys'?'frozen':found.zone==='frys'?'thawed':updated.phase;
  if(found&&((updated.useBy||'')!==(found.useBy||'')||(updated.bestBefore||'')!==(found.bestBefore||'')||(updated.acquired||'')!==(found.acquired||'')))updated.safetyStatus='unverified';
  if(found&&['unverified','excluded'].includes(found.safetyStatus))updated.safetyStatus=found.safetyStatus;
  next.lots=found?next.lots.map(l=>l.id===found.id?updated:l):[...next.lots,updated];
 }else if(event.kind==='discard'||event.kind==='consume'){
  const allocations=event.kind==='discard'?[{id:p.id,quantity:p.quantity??lot?.quantity}]:p.allocations;
  if(!Array.isArray(allocations)||!allocations.length||new Set(allocations.map(a=>a.id)).size!==allocations.length)throw Error('Ugyldig eller dobbelt allokering.');
  for(const a of allocations){const l=next.lots.find(l=>l.id===a.id);if(!l||!micros(a.quantity)||(event.kind==='consume'&&!allocationEligible(l,event.date))||(a.unit&&a.unit!==({...catalog,...next.custom}[l.item]?.unit)))throw Error('Ugyldigt parti eller enhed.');l.quantity=subtractQuantity(l.quantity,a.quantity);}
  next.lots=next.lots.filter(l=>l.quantity>0);
 }else if(event.kind==='transfer'||event.kind==='open'){
  if(!lot)throw Error('Partiet findes ikke længere.');
  if(event.kind==='open'){if(lot.opened)throw Error('Partiet er allerede registreret åbent.');lot.opened=event.date;}
  else{if(!zones.includes(p.zone))throw Error('Ugyldig opbevaring.');if(lot.containerId)throw Error('Flyt den delte beholder samlet.');lot.phase=p.zone==='frys'?'frozen':lot.zone==='frys'?'thawed':lot.phase;lot.zone=p.zone;}
  lot.safetyStatus='unverified';
 }else if(event.kind==='assess'){
  if(!lot||!p.reference||!procedures[p.reference]?.verified||procedures[p.reference].kind!=='inventory-eligibility')throw Error('Der mangler en gennemgået, anvendelig procedure.');
  // The trusted procedure registry is supplied by server code, never by event payload.
  const rule=procedures[p.reference];if(!rule.zones.includes(lot.zone)||!rule.phases.includes(lot.phase??'original')||!date(p.useBy)||p.useBy<event.date||!p.confirmed)throw Error('Afstem dato, tilstand og procedure.');
  lot.safetyStatus='eligible';lot.safetyReference=p.reference;lot.useBy=p.useBy;
 }else if(event.kind==='container-set'){
  if(!safeId(p.id))throw Error('Ugyldig beholder.');
  const stored=next.lots.filter(l=>l.containerId===p.id);
  if(p.remove){if(stored.length)throw Error('Beholderen indeholder stadig partier.');delete next.containers[p.id];}
  else{next.containers[p.id]={zone:p.zone,litres:p.litres,source:p.source,label:p.label??p.id};for(const l of stored){if(l.zone!==p.zone){l.phase=p.zone==='frys'?'frozen':l.zone==='frys'?'thawed':l.phase;l.safetyStatus='unverified';}l.zone=p.zone;}}
 }else if(event.kind==='produce'){
  if(!Array.isArray(p.inputs)||!Array.isArray(p.outputs)||!p.inputs.length||!p.outputs.length)throw Error('Ugyldig produktion.');
  const consumed=applyInventoryEvent(next,{id:event.id+':inputs',date:event.date,kind:'consume',payload:{allocations:p.inputs}},{procedures});
  next.lots=consumed.lots;
  for(const output of p.outputs){if(next.lots.some(l=>l.id===output.id)||!safeId(output.id)||!Object.hasOwn({...catalog,...next.custom},output.item)||!micros(output.quantity))throw Error('Ugyldigt produktionsparti.');next.lots.push({...clone(output),parents:p.inputs.map(a=>a.id),safetyStatus:'unverified',unitPrice:null,valuation:'unverified-yield'});}
  // Output capacity is evaluated with persistent containers, including emptied input containers.
 }else throw Error('Ukendt lagerhændelse.');
 validateInventory(next);const capacity=capacityAfter(state,next);
 const touched=state.lots.find(l=>l.id===(p.id??p.lot?.id));
 next.events.push({lotBefore:touched?clone(touched):null,lotAfter:clone(next.lots.find(l=>l.id===(p.id??p.lot?.id))??null),id:event.id,type:'inventory-'+event.kind,date:event.date,inventoryRequest:canonical(event),payload:clone(p),capacity});
 return next;
}
export function simulateInventory(initial,events,options={}){
 const untouched=clone(initial);let state=clone(initial);const trace=[],peaks={køl:0,frys:0,skab:0};let unknown=false,currentEvent=null;
 try{
  validateInventory(state);const start=volumeAt(state.lots,state.capacity,state.containers);if(start.exceeded.length)throw Error('Startlager overskrider kapacitet.');
  for(const z of zones)peaks[z]=start.known[z];unknown=!start.certified;
  const ordered=[...events].sort((a,b)=>a.date.localeCompare(b.date)||(a.sequence??0)-(b.sequence??0)||a.id.localeCompare(b.id));
  for(const e of ordered){currentEvent=e;state=applyInventoryEvent(state,e,options);const volume=volumeAt(state.lots,state.capacity,state.containers);if(volume.exceeded.length)throw Error('Kapacitet overskredet ved '+e.id);for(const z of zones)peaks[z]=Math.max(peaks[z],volume.known[z]);unknown||=!volume.certified;trace.push({id:e.id,volume});}
  return{ok:true,state,trace,peaks,unknownVolume:unknown,certified:!unknown};
 }catch(error){if(error.capacity){const volume=error.capacity.after;for(const z of zones)peaks[z]=Math.max(peaks[z],volume.known[z]);trace.push({id:currentEvent?.id,volume,rejected:true});}return{ok:false,state:untouched,trace,peaks,reason:error.message,certified:false};}
}
