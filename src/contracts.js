export const isRecord=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
export const safeId=(v,max=512)=>typeof v==='string'&&v.length<=max&&/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(v)&&!['constructor','prototype','__proto__'].includes(v);
export const calendarDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const fail=()=>{throw Error('Ugyldig hændelse eller fremmede felter.');};
export function shape(value,allowed,required=[]){if(!isRecord(value)||Object.keys(value).some(k=>!allowed.includes(k))||required.some(k=>!Object.hasOwn(value,k)))fail();return value;}
const text=(v,max)=>typeof v==='string'&&v.length<=max;
const quantity=(v,zero=false)=>Number.isFinite(v)&&(zero?v>=0:v>0)&&v<=1e9;
const identifier=v=>{if(!safeId(v))fail();};
const boolean=v=>{if(typeof v!=='boolean')fail();};
const zone=v=>{if(!['køl','frys','skab'].includes(v))fail();};
const list=(v,validate,max=1024)=>{if(!Array.isArray(v)||v.length>max)fail();v.forEach(validate);};
export const payloadKeys={
 'plan-confirm':['slots'],'cook':['instanceId','actual','portions','leftover'],'undo-cook':['eventId'],'skip':['instanceId'],'purchase':['lines'],
 'stock-status':['item','status'],'manual-set':['item','quantity','note','store'],'shopping-remove':['item'],'shopping-check':['item','checked'],'shopping-undo':['eventId'],
 'lot-set':['lot'],'lot-discard':['id','quantity'],'lot-transfer':['id','zone'],'lot-open':['id'],'container-set':['id','label','zone','litres','source','remove'],
 'custom-add':['id','name','unit'],'settings-set':['fields'],'staple-set':['item','quantity'],'favorite-set':['id','value'],'offer-add':['offer'],'journal-set':['text'],'plan-lock':['ids']
};
export function validateCommand(c){
 shape(c,['id','kind','date','expectedRevision','payload'],['id','kind','date','expectedRevision','payload']);
 if(!safeId(c.id,160)||!calendarDate(c.date)||!Number.isSafeInteger(c.expectedRevision)||c.expectedRevision<0||!Object.hasOwn(payloadKeys,c.kind))fail();
 const p=shape(c.payload,payloadKeys[c.kind]);
 for(const key of['item','instanceId','eventId','id'])if(Object.hasOwn(p,key))identifier(p[key]);
 switch(c.kind){
  case 'plan-confirm':list(p.slots,s=>{shape(s,['id','instanceId','portions','variant','date'],['id','instanceId','portions']);identifier(s.id);if(!safeId(s.instanceId,160)||!Number.isInteger(s.portions)||s.portions<1||s.portions>20||(s.variant!==undefined&&!text(s.variant,160))||(s.date!=null&&!calendarDate(s.date)))fail();},20);if(!p.slots.length)fail();break;
  case 'purchase':list(p.lines,l=>{shape(l,['item','quantity','zone','price'],['item','quantity','zone','price']);identifier(l.item);zone(l.zone);if(!quantity(l.quantity)||!(l.price===null||Number.isFinite(l.price)&&l.price>=0))fail();});if(!p.lines.length)fail();break;
  case 'cook':
   if(!safeId(p.instanceId,160)||!Number.isInteger(p.portions)||p.portions<1||p.portions>20||!isRecord(p.actual)||!Object.entries(p.actual).every(([k,v])=>safeId(k)&&quantity(v,true)))fail();
   if(p.leftover!==null){shape(p.leftover,['quantity','zone'],['quantity','zone']);zone(p.leftover.zone);if(!quantity(p.leftover.quantity))fail();}break;
  case 'undo-cook':case 'shopping-undo':if(!safeId(p.eventId,160))fail();break;
  case 'skip':if(!safeId(p.instanceId,160))fail();break;
  case 'stock-status':if(!safeId(p.item)||!['På lager','Snart tom','Løbet tør','Ikke på lager'].includes(p.status))fail();break;
  case 'manual-set':if(!safeId(p.item)||!(p.quantity===null||quantity(p.quantity))||(p.note!==undefined&&!text(p.note,500))||(p.store!==undefined&&!text(p.store,80)))fail();break;
  case 'shopping-remove':if(!safeId(p.item))fail();break;
  case 'shopping-check':if(!safeId(p.item))fail();boolean(p.checked);break;
  case 'lot-set':{
   const l=shape(p.lot,['id','item','quantity','zone','acquired','useBy','unitPrice','litresPerUnit','unit','basis','opened','bestBefore','qualityCheckedOn','safetyStatus','safetyReference','phase','containerId','fixedLitres','volumeSource','parents','valuation','labelSource'],['id','item','quantity','zone','acquired','useBy']);
   identifier(l.id);identifier(l.item);zone(l.zone);if(!quantity(l.quantity)||!(l.acquired===''||calendarDate(l.acquired))||!(l.useBy===''||calendarDate(l.useBy)))fail();
   if(l.containerId!=null)identifier(l.containerId);if(l.parents!==undefined)list(l.parents,identifier);
   for(const k of['opened','bestBefore','qualityCheckedOn'])if(l[k]!==undefined&&l[k]!==''&&!calendarDate(l[k]))fail();
   for(const k of['unit','basis','safetyStatus','safetyReference','phase','valuation','labelSource','volumeSource'])if(l[k]!=null&&!text(l[k],500))fail();
   for(const k of['unitPrice','litresPerUnit','fixedLitres'])if(l[k]!=null&&!(Number.isFinite(l[k])&&l[k]>=0))fail();break;
  }
  case 'lot-discard':if(!safeId(p.id)||(p.quantity!==undefined&&!quantity(p.quantity)))fail();break;
  case 'lot-open':if(!safeId(p.id))fail();break;
  case 'lot-transfer':if(!safeId(p.id))fail();zone(p.zone);break;
  case 'container-set':
   if(!safeId(p.id))fail();if(p.remove!==undefined)boolean(p.remove);
   if(p.remove){shape(p,['id','remove'],['id','remove']);break;}
   zone(p.zone);if(!(p.litres===null||Number.isFinite(p.litres)&&p.litres>=0)||!text(p.source,500)||!p.source.trim()||(p.label!==undefined&&!text(p.label,80)))fail();break;
  case 'custom-add':if(!safeId(p.id)||!text(p.name,200)||!p.name.trim()||!['g','ml','stk'].includes(p.unit))fail();break;
  case 'settings-set':{
   const f=shape(p.fields,['portions','notes','member','equipment','capacity']);
   if(f.portions!==undefined&&(!Number.isInteger(f.portions)||f.portions<1||f.portions>20))fail();if(f.notes!==undefined&&!text(f.notes,50000))fail();if(f.member!==undefined)boolean(f.member);
   if(f.equipment!==undefined)list(f.equipment,v=>{if(!text(v,200))fail();},100);
   if(f.capacity!==undefined){shape(f.capacity,['køl','frys','skab']);if(!Object.values(f.capacity).every(v=>Number.isFinite(v)&&v>0))fail();}break;
  }
  case 'staple-set':if(!safeId(p.item)||!quantity(p.quantity,true))fail();break;
  case 'favorite-set':if(!safeId(p.id))fail();boolean(p.value);break;
  case 'offer-add':{
   const o=shape(p.offer,['item','store','pack','price','from','to','reference','member'],['item','store','pack','price','from','to']);
   if(!safeId(o.item)||!text(o.store,200)||!quantity(o.pack)||!Number.isFinite(o.price)||o.price<0||!calendarDate(o.from)||!calendarDate(o.to)||o.from>o.to||(o.reference!==undefined&&!text(o.reference,2000)))fail();if(o.member!==undefined)boolean(o.member);break;
  }
  case 'journal-set':if(!text(p.text,50000))fail();break;
  case 'plan-lock':list(p.ids,identifier,20);break;
 }
 return c;
}
// Safe legacy IDs (UUIDs, legacy-event-N, purchase:item and leftover-N) are retained.
// Unsafe identities are rejected without overwriting the original recovery data.
export function validateStateIds(s){
 const check=v=>{if(!safeId(v))throw Error('Ugyldigt ID i data. Hent originalen før kontrolleret gendannelse.');};
 for(const[key,item]of Object.entries(s.custom??{})){check(key);if(item.id!==undefined){check(item.id);if(item.id!==key)throw Error('Uoverensstemmende vare-ID.');}}
 for(const l of s.lots??[]){check(l.id);check(l.item);if(l.containerId!=null)check(l.containerId);}
 for(const key of Object.keys(s.containers??{}))check(key);
 for(const r of s.receipts??[])check(r.id);
 const inspectEvent=e=>{
  check(e.id);for(const k of['instanceId','planId','compensates','completedBy','undoneBy'])if(e[k]!=null)check(e[k]);
  for(const key of['before','after'])if(Array.isArray(e[key]))for(const l of e[key]){check(l.id);check(l.item);}
  for(const a of e.used??[])check(a.lot);
  if(e.leftoverLot){check(e.leftoverLot.id);check(e.leftoverLot.item);}
 };
 for(const e of s.events??[])inspectEvent(e);for(const e of s.history??[])inspectEvent(e);
 for(const k of s.cooked??[])check(k);
 if(s.plan){check(s.plan.id);for(const id of s.plan.locked??[])check(id);for(const m of s.plan.meals??[]){check(m.id);check(m.instanceId);if(m.completedBy!=null)check(m.completedBy);}}
}
export function safeHref(value){
 if(typeof value!=='string'||/[\u0000-\u0020\u007f]/.test(value))return '#madplan';
 if(value.startsWith('#'))return value;
 try{const u=new URL(value);return u.protocol==='https:'?u.href:'#madplan';}catch{return '#madplan';}
}
export function routeParts(hash){try{return(hash.replace(/^#/,'')||'madplan').split('/').map(decodeURIComponent);}catch{return['madplan'];}}
