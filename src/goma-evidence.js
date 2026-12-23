import {shape,safeId,calendarDate,isRecord} from './contracts.js';
import {createRefreshPolicy} from './goma-refresh-policy.js';
import {projectGomaCatalog} from './goma-catalog-bridge.js';
const fail=()=>{throw Error('Tilbudsprøven kræver afklaring. Ingen leverandør er aktiveret.');};
export const gomaKinds=['goma-setup','goma-enable','goma-reserve','goma-finish'];
const clone=x=>structuredClone(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
export function gomaView(state,date,products){
 const g=state.goma;
 if(!g)return {version:1,scope:'chain',candidates:[],rejected:{},confirmedBasket:null,coverage:'incomplete-or-unknown',status:'disabled'};
 const batches=g.batches.filter(b=>b.fetchedOn<=date);
 const all=projectGomaCatalog({catalog:products,registry:g.registry,batches,asOf:date,shoppingOn:date});
 // Aggregate upstream rejection cannot identify the offending SKU. Preserve a
 // conservative tombstone; a later clean batch must not erase the conflict.
 const conflict=Object.keys(all.rejected).some(k=>/conflict/.test(k));
 const latest=batches.map(b=>b.fetchedOn).sort().at(-1);
 const unresolved=Object.keys(all.rejected).length>0||batches.some(b=>b.fetchedOn===latest&&Object.keys(b.rejected).length>0);
 const unfinished=g.policy.disabledReason!==null||g.policy.lastAttempt!==null&&(g.policy.lastSuccess===null||g.policy.lastSuccess<g.policy.lastAttempt);
 return {...all,candidates:conflict||unresolved||unfinished?[]:all.candidates.filter(c=>c.fetchedOn===latest).map(c=>({...c,evidenceId:JSON.stringify(['goma',c.chain,c.productId,c.kind,c.fetchedOn,c.from,c.to])})),status:conflict?'conflict':unresolved||unfinished?'review-required':g.enabled?'synthetic':'disabled'};
}
export function validateGoma(g,products){
 if(g===undefined)return;
 shape(g,['version','mode','enabled','grantId','epoch','configuration','policy','registry','batches','ingestions','localEvidence'],['version','mode','enabled','grantId','epoch','configuration','policy','registry','batches','ingestions','localEvidence']);
 if(g.version!==1||g.mode!=='synthetic-only'||typeof g.enabled!=='boolean'||!safeId(g.grantId,100)||!integer(g.epoch)||!isRecord(g.configuration)||g.configuration.enabled!==true||!Array.isArray(g.localEvidence)||g.localEvidence.length>100)fail();
 const policy=createRefreshPolicy(g.configuration);
 // Validates all policy fields without advancing or resetting durable quotas.
 policy.decision(g.policy,g.policy.lastNow,'on-demand');
 projectGomaCatalog({catalog:products,registry:g.registry,batches:g.batches,asOf:'9999-12-31',shoppingOn:'9999-12-31'});
 if(!Array.isArray(g.ingestions)||g.ingestions.length!==g.batches.length||new Set(g.ingestions.map(i=>i.id)).size!==g.ingestions.length||new Set(g.ingestions.map(i=>i.sequence)).size!==g.ingestions.length)fail();
 for(const [index,i]of g.ingestions.entries()){
  shape(i,['id','requestId','sequence','epoch','date'],['id','requestId','sequence','epoch','date']);
  if(![i.id,i.requestId].every(v=>safeId(v,160))||!integer(i.sequence)||i.sequence<1||i.sequence>g.policy.sequence||!integer(i.epoch)||i.epoch>g.epoch||i.date!==g.batches[index].fetchedOn)fail();
 }
 const ids=new Set();
 for(const a of g.localEvidence){
  shape(a,['id','synthetic','chain','productId','storeId','fetchedOn','priceOre','from','to','freshUntil','entitlement','multibuy','zone','useBy','litresPerPack','reference'],['id','synthetic','chain','productId','storeId','fetchedOn','priceOre','from','to','freshUntil','entitlement','multibuy','zone','useBy','litresPerPack','reference']);
  if(a.synthetic!==true||![a.id,a.productId,a.storeId].every(id=>safeId(id,160))||ids.has(a.id)||!g.registry.some(r=>r.chain===a.chain&&r.productId===a.productId)||![a.fetchedOn,a.from,a.to,a.freshUntil].every(calendarDate)||a.from>a.to||a.freshUntil<a.fetchedOn||a.priceOre!==null&&(!integer(a.priceOre)||a.priceOre>1e11)||!['eligible','unknown','ineligible'].includes(a.entitlement)||a.multibuy!==null&&a.multibuy!=='unknown'&&!isRecord(a.multibuy)||!['køl','frys','skab'].includes(a.zone)||a.useBy!==''&&!calendarDate(a.useBy)||a.litresPerPack!==null&&(!Number.isFinite(a.litresPerPack)||a.litresPerPack<0||a.litresPerPack>1e6)||typeof a.reference!=='string'||!a.reference.startsWith('synthetic:')||a.reference.length>300)fail();
  if(isRecord(a.multibuy)){shape(a.multibuy,['count','priceCents'],['count','priceCents']);if(!Number.isInteger(a.multibuy.count)||a.multibuy.count<2||a.multibuy.count>100||!integer(a.multibuy.priceCents)||a.multibuy.priceCents>1e11)fail();}
  ids.add(a.id);
 }
}
export function applyGoma(state,c,products){
 const next=clone(state),p=c.payload;
 if(c.kind==='goma-setup'){
  shape(p,['grantId','configuration','registry','localEvidence','now'],['grantId','configuration','registry','localEvidence','now']);
  if(next.goma!==undefined)fail(); // Setup cannot reset a quota or erase history.
  const policy=createRefreshPolicy(p.configuration);
  next.goma={version:1,mode:'synthetic-only',enabled:false,grantId:p.grantId,epoch:0,configuration:clone(p.configuration),policy:policy.initial(p.now),registry:clone(p.registry),batches:[],ingestions:[],localEvidence:clone(p.localEvidence)};
 }else{
  if(!next.goma)fail();
  const g=next.goma,policy=createRefreshPolicy(g.configuration);
  if(c.kind==='goma-enable'){
   shape(p,['enabled'],['enabled']);if(typeof p.enabled!=='boolean')fail();
   if(g.enabled!==p.enabled){if(!integer(g.epoch+1))fail();g.epoch++;g.enabled=p.enabled;}
   // Preserve the charged attempt and uncertain lease after disabling.
   if(!p.enabled&&g.policy.pending)g.policy.disabledReason='uncertain-call';
  }else if(c.kind==='goma-reserve'){
   shape(p,['now','trigger','requestId','epoch'],['now','trigger','requestId','epoch']);
   if(!g.enabled||p.epoch!==g.epoch||g.batches.length>=4)fail();
   const decision=policy.reserve(g.policy,{now:p.now,trigger:p.trigger,id:p.requestId});
   if(!decision.allowed)throw Error('Tilbudsprøve afvist: '+decision.reason);
   g.policy=decision.state;
  }else if(c.kind==='goma-finish'){
   shape(p,['now','requestId','sequence','epoch','outcome','retryAfterSeconds','batch'],['now','requestId','sequence','epoch','outcome','retryAfterSeconds','batch']);
   if(p.epoch!==g.epoch||!g.enabled)fail();
   const pending=g.policy.pending;
   const finished=policy.finish(g.policy,{now:p.now,id:p.requestId,sequence:p.sequence,outcome:p.outcome,retryAfterSeconds:p.retryAfterSeconds});
   if(p.outcome==='success'&&finished.lastSuccess===p.now){
    if(!pending||!p.batch||p.batch.fetchedOn!==c.date||g.batches.length>=4)fail();
    g.batches.push(clone(p.batch));
    g.ingestions.push({id:c.id,requestId:p.requestId,sequence:p.sequence,epoch:p.epoch,date:c.date});
   }else if(p.batch!==null)fail();
   g.policy=finished;
  }else fail();
 }
 validateGoma(next.goma,products);
 return next;
}
// Qualified mock physical evidence is separate from the chain observation. No
// inferred store, freshness, volume, entitlement or multibuy, and no manual write.
export function localGomaOffers(state,date,products){
 const g=state.goma;if(!g?.enabled)return [];
 validateGoma(g,products);const view=gomaView(state,date,products),out=[];
 for(const c of view.candidates){
  const att=g.localEvidence.filter(a=>a.productId===c.productId&&a.chain===c.chain&&a.fetchedOn===c.fetchedOn&&a.priceOre===c.priceOre&&a.from===c.from&&a.to===c.to&&a.from<=date&&a.to>=date&&a.freshUntil>=date);
  for(const a of att){
   if(a.entitlement!=='eligible'||a.multibuy==='unknown'||!state.walking?.stores.some(s=>s.id===a.storeId&&s.chain===a.chain)||a.useBy===''||a.litresPerPack===null)continue;
   out.push({sku:c.skuProposal,quantity:c.skuProposal.net.quantity/(['kg','l'].includes(c.skuProposal.unit)?1000:1),observation:{id:'goma:'+a.id,skuId:c.skuProposal.id,store:a.chain,priceCents:c.priceOre,currency:'DKK',observedOn:c.fetchedOn,from:c.from,to:c.to,member:false,reference:a.reference+' | '+c.reference,sourceType:'goma-synthetic',local:{storeId:a.storeId,zone:a.zone,useBy:a.useBy,litresPerPack:a.litresPerPack,...(a.multibuy===null?{}:{multibuy:clone(a.multibuy)})}}});
  }
 }
 // Conflicting physical attestations never become two selectable price options.
 const manualIds=new Set((state.priceBook?.observations??[]).map(o=>o.id));
 return out.filter(o=>!manualIds.has(o.observation.id)&&!out.some(other=>other!==o&&other.sku.id===o.sku.id&&other.observation.local.storeId===o.observation.local.storeId&&JSON.stringify({...other.observation,id:null})!==JSON.stringify({...o.observation,id:null})));
}
