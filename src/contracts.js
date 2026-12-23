export const isRecord=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
export const safeId=(v,max=512)=>typeof v==='string'&&v.length<=max&&/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(v)&&!['constructor','prototype','__proto__'].includes(v);
export const calendarDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export const safeDemandId=v=>{if(typeof v!=='string')return false;const m=/^([^@]+)@(\d{4}-\d{2}-\d{2})$/.exec(v);return !!m&&safeId(m[1],160)&&calendarDate(m[2]);};
const fail=()=>{throw Error('Ugyldig hændelse eller fremmede felter.');};
export function shape(value,allowed,required=[]){if(!isRecord(value)||Object.keys(value).some(k=>!allowed.includes(k))||required.some(k=>!Object.hasOwn(value,k)))fail();return value;}
const text=(v,max)=>typeof v==='string'&&v.length<=max;
const quantity=(v,zero=false)=>Number.isFinite(v)&&(zero?v>=0:v>0)&&v<=1e9;
const identifier=v=>{if(!safeId(v))fail();};
const boolean=v=>{if(typeof v!=='boolean')fail();};
const zone=v=>{if(!['køl','frys','skab'].includes(v))fail();};
const list=(v,validate,max=1024)=>{if(!Array.isArray(v)||v.length>max)fail();v.forEach(validate);};
export const payloadKeys={
 'goma-setup':['grantId','configuration','registry','localEvidence','now'],
 'goma-enable':['enabled'],
 'goma-reserve':['now','trigger','requestId','epoch'],
 'goma-finish':['now','requestId','sequence','epoch','outcome','retryAfterSeconds','batch'],
 'walking-set':['profile'],
 'joint-week-confirm':['request','plan'],
 'week-confirm':['request','plan'],
 'plan-confirm':['slots','manualRecipeAcknowledged'],'cook':['instanceId','actual','portions','leftover','basisConfirmed'],'undo-cook':['eventId'],'skip':['instanceId'],'purchase':['lines'],
 'recipe-save':['id','expectedVersion','input','timing','approval'],'recipe-archive':['id','expectedVersion','archived'],'recipe-approval':['id','status'],
 'stock-status':['item','status'],'manual-set':['item','quantity','note','store'],'shopping-remove':['item'],'shopping-check':['item','checked'],'shopping-undo':['eventId'],
 'lot-set':['lot'],'lot-discard':['id','quantity'],'lot-transfer':['id','zone'],'lot-open':['id'],'container-set':['id','label','zone','litres','source','remove'],
 'custom-add':['id','name','unit','food'],'settings-set':['fields'],'staple-set':['item','quantity'],'favorite-set':['id','value'],'offer-add':['offer'],'price-record':['sku','observation','select'],'price-select':['item','skuId'],'journal-set':['text'],'plan-lock':['ids'],'person-set':['id','name','remove'],'habit-set':['id','habit','remove'],'exception-set':['date','person','away','quantities','remove'],'target-set':['item','min','target'],'period-roll':['start'],'habit-consume':['demandId','quantity'],'habit-undo':['eventId']
};
export function validateCommand(c){
 shape(c,['id','kind','date','expectedRevision','payload'],['id','kind','date','expectedRevision','payload']);
 if(!safeId(c.id,160)||!calendarDate(c.date)||!Number.isSafeInteger(c.expectedRevision)||c.expectedRevision<0||!Object.hasOwn(payloadKeys,c.kind))fail();
 const p=shape(c.payload,payloadKeys[c.kind]);
 for(const key of['item','instanceId','eventId','id'])if(Object.hasOwn(p,key))identifier(p[key]);
 switch(c.kind){
  case 'walking-set':shape(p,['profile'],['profile']);if(p.profile!==null&&!isRecord(p.profile))fail();break;
  case 'joint-week-confirm':case 'week-confirm':if(!isRecord(p.request)||!isRecord(p.plan))fail();break;
  case 'plan-confirm':if(p.manualRecipeAcknowledged!==undefined)boolean(p.manualRecipeAcknowledged);list(p.slots,s=>{shape(s,['id','instanceId','portions','variant','date','recipeVersion'],['id','instanceId','portions']);identifier(s.id);if(!safeId(s.instanceId,160)||!Number.isInteger(s.portions)||s.portions<1||s.portions>20||(s.variant!==undefined&&!text(s.variant,160))||(s.date!=null&&!calendarDate(s.date))||s.recipeVersion!==undefined&&(!Number.isInteger(s.recipeVersion)||s.recipeVersion<1||s.recipeVersion>30))fail();},20);if(!p.slots.length)fail();break;
  case 'recipe-save':if(!Number.isInteger(p.expectedVersion)||p.expectedVersion<0||p.expectedVersion>30||!text(p.input,200000)||!p.input.length||p.id!==undefined&&!safeId(p.id,160)||p.approval!==undefined&&!['approved','pending'].includes(p.approval))fail();if(p.timing!=null)shape(p.timing,['activeMinutes','elapsedMinutes','leadMinutes']);break;
  case 'recipe-archive':if(!safeId(p.id,160)||!Number.isInteger(p.expectedVersion)||p.expectedVersion<1)fail();boolean(p.archived);break;
  case 'recipe-approval':if(!safeId(p.id,160)||!['approved','rejected','pending'].includes(p.status))fail();break;
  case 'purchase':list(p.lines,l=>{shape(l,['item','quantity','zone','price'],['item','quantity','zone','price']);identifier(l.item);zone(l.zone);if(!quantity(l.quantity)||!(l.price===null||Number.isFinite(l.price)&&l.price>=0))fail();});if(!p.lines.length)fail();break;
  case 'cook':
   if(Object.hasOwn(p,'basisConfirmed')&&typeof p.basisConfirmed!=='boolean')fail();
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
  case 'custom-add':if(!safeId(p.id)||!text(p.name,200)||!p.name.trim()||!['g','ml','stk'].includes(p.unit)||(p.food!==undefined&&p.food!==null&&typeof p.food!=='boolean'))fail();break;
  case 'settings-set':{
   const f=shape(p.fields,['portions','notes','member','equipment','capacity']);
   if(f.portions!==undefined&&(!Number.isInteger(f.portions)||f.portions<1||f.portions>20))fail();if(f.notes!==undefined&&!text(f.notes,50000))fail();if(f.member!==undefined)boolean(f.member);
   if(f.equipment!==undefined)list(f.equipment,v=>{if(!text(v,200))fail();},100);
   if(f.capacity!==undefined){shape(f.capacity,['køl','frys','skab']);if(!Object.values(f.capacity).every(v=>Number.isFinite(v)&&v>0))fail();}break;
  }
  case 'staple-set':if(!safeId(p.item)||!quantity(p.quantity,true))fail();break;
  case 'favorite-set':if(!safeId(p.id))fail();boolean(p.value);break;
  case 'price-record':{
   shape(p,['sku','observation','select'],['sku','observation','select']);
   const s=shape(p.sku,['id','item','label','form','unit','net','drained','basis'],['id','item','label','form','unit','net','drained','basis']);
   const o=shape(p.observation,['id','skuId','store','priceCents','currency','observedOn','from','to','member','reference','sourceType','local'],['id','skuId','store','priceCents','currency','observedOn','from','to','member','reference','sourceType']);
   for(const id of[s.id,s.item,o.id,o.skuId])identifier(id);boolean(p.select);boolean(o.member);
   shape(s.net,['quantity','unit'],['quantity','unit']);if(s.drained!==null)shape(s.drained,['quantity','unit'],['quantity','unit']);break;
  }
  case 'price-select':shape(p,['item','skuId'],['item','skuId']);if(p.skuId!==null)identifier(p.skuId);break;
  case 'offer-add':{
   const o=shape(p.offer,['item','store','pack','price','from','to','reference','member'],['item','store','pack','price','from','to']);
   if(!safeId(o.item)||!text(o.store,200)||!quantity(o.pack)||!Number.isFinite(o.price)||o.price<0||!calendarDate(o.from)||!calendarDate(o.to)||o.from>o.to||(o.reference!==undefined&&!text(o.reference,2000)))fail();if(o.member!==undefined)boolean(o.member);break;
  }
  case 'journal-set':if(!text(p.text,50000))fail();break;
  case 'plan-lock':list(p.ids,identifier,20);break;
  case 'person-set':
   if(!safeId(p.id,160))fail();if(p.remove!==undefined)boolean(p.remove);
   if(p.remove){shape(p,['id','remove'],['id','remove']);break;}
   if(!text(p.name,80)||!p.name.trim())fail();break;
  case 'habit-set':{
   if(!safeId(p.id,160))fail();if(p.remove!==undefined)boolean(p.remove);
   if(p.remove){shape(p,['id','remove'],['id','remove']);break;}
   const h=shape(p.habit,['person','item','quantity','weekdays','slot','from','until'],['person','item','quantity','weekdays','slot','from','until']);
   if(!safeId(h.person,160)||!safeId(h.item)||!quantity(h.quantity)||!calendarDate(h.from)||(h.until!==''&&(!calendarDate(h.until)||h.until<h.from))||!['morgen','frokost','aften'].includes(h.slot))fail();
   list(h.weekdays,n=>{if(!Number.isInteger(n)||n<0||n>6)fail();},7);if(!h.weekdays.length||new Set(h.weekdays).size!==h.weekdays.length)fail();break;
  }
  case 'exception-set':
   if(!calendarDate(p.date)||!safeId(p.person,160))fail();if(p.remove!==undefined)boolean(p.remove);
   if(p.remove){shape(p,['date','person','remove'],['date','person','remove']);break;}
   boolean(p.away);if(!isRecord(p.quantities)||!Object.entries(p.quantities).every(([key,q])=>safeId(key,160)&&quantity(q,true)))fail();break;
  case 'target-set':if(!safeId(p.item)||!quantity(p.min,true)||!quantity(p.target,true)||p.target<p.min)fail();break;
  case 'period-roll':if(!calendarDate(p.start))fail();break;
  case 'habit-consume':if(!safeDemandId(p.demandId)||!p.demandId.endsWith('@'+c.date)||!quantity(p.quantity))fail();break;
  case 'habit-undo':if(!safeId(p.eventId,160))fail();break;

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
  if(e.type==='routine-consumed'||e.demand!==undefined){if(!isRecord(e.demand)||!safeDemandId(e.demand.id))throw Error('Ugyldig daglig historik.');check(e.demand.person);check(e.demand.habit);check(e.demand.item);}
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
