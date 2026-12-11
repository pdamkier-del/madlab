import {isRecord,safeId,safeHref} from './contracts.js';
import {materializeRecipe,enumerateCuisineCandidates} from './recipe-engine.js';
import {validateRecipeCandidate} from './recipe-validator.js';
import {recipeBatchRelease} from './recipe-batch-release.js';
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const fail=message=>{throw Error(message);};
const meaningful=s=>typeof s==='string'&&s.trim().length>0;
const unique=xs=>new Set(xs).size===xs.length;
export function validateBatch(bundle,products){
 if(!isRecord(bundle)||bundle.version!==1||bundle.status!=='editorial-preview-only'||!Array.isArray(bundle.templates)||bundle.templates.length!==40||!unique(bundle.templates.map(t=>t.id))||!Array.isArray(bundle.profiles)||!unique(bundle.profiles.map(p=>p.id))||!isRecord(bundle.sources))fail('Unknown recipe batch.');
 if(canonical(bundle.templates.map(t=>({id:t.id,variants:t.alternatives?.map(a=>a.id)})))!==canonical(recipeBatchRelease.identities)||canonical(bundle.sources)!==canonical(recipeBatchRelease.sources)||canonical(bundle.manifest?.sourceFiles)!==canonical(recipeBatchRelease.sourceFiles))fail('Pinned membership or source provenance changed.');
 if(bundle.manifest?.corpusCommit!=='9a348bea86a8766536cbdc0bd07477aa081cab51'||bundle.manifest?.flavorCommit!=='6e328c863b544d3337a4a077883fe0f16a1d8814')fail('Unknown pinned source version.');
 const ids=new Set(bundle.profiles.map(p=>p.id));
 for(const [id,s]of Object.entries(bundle.sources))if(!safeId(id)||!isRecord(s)||!meaningful(s.locator)||safeHref(s.url)!==s.url||!s.url.startsWith('https://'))fail('Unknown or unsafe source locator.');
 for(const p of bundle.profiles){const item=Object.hasOwn(products,p.id)?products[p.id]:null;if(!safeId(p.id)||!item||item.kind!=='food'||p.form!==item.form||p.unit!==item.unit||p.intensity!==null||!['taste','aroma','texture','roles','methods'].every(k=>Array.isArray(p[k])&&p[k].every(meaningful))||!meaningful(p.context)||!meaningful(p.source))fail('Unknown flavor profile/form evidence.');}
 for(const t of bundle.templates){
  if(t.sourceVersion!=='corpus40@9a348bea86a8766536cbdc0bd07477aa081cab51+adapter-v1'||!safeId(t.id)||!Array.isArray(t.sources)||!t.sources.length||t.sources.some(id=>!Object.hasOwn(bundle.sources,id))||!Array.isArray(t.safety)||!t.safety.length||!t.safety.every(meaningful)||t.review?.status!=='editorial-reviewed-not-cooked'||t.approval!=='research-only; require production and safety review')fail('Missing batch review/source gate.');
  for(const variantId of['',...t.alternatives.map(a=>a.id)]){const c=materializeRecipe(t,products,{variantId});const v=validateRecipeCandidate(t,c,products,{variantId});if(!v.ok)fail('Independent batch validation failed: '+v.errors.join('; '));if(!variantId&&c.inputs.some(i=>!ids.has(i.item)))fail('Missing base ingredient flavor evidence.');}
 }
 if(!Array.isArray(bundle.families)||!unique(bundle.families.map(f=>f.id))||bundle.families.some(f=>!safeId(f.id)||!Array.isArray(f.members)||!unique(f.members)||!f.members.every(id=>ids.has(id))))fail('Invalid family evidence.');
 if(!Array.isArray(bundle.edges)||!unique(bundle.edges.map(e=>e.id))||bundle.edges.some(e=>!safeId(e.id)||!ids.has(e.from)||!ids.has(e.to)||e.review!=='candidate'||e.from===e.to||!Number.isFinite(e.ratio)||e.ratio<=0||!meaningful(e.role)||!meaningful(e.method)))fail('Invalid directional evidence.');
 if(!Array.isArray(bundle.registry)||!unique(bundle.registry.map(e=>e.baseIdentity))||bundle.registry.some(e=>!bundle.templates.some(t=>t.id===e.baseIdentity)))fail('Invalid cuisine registry.');
 for(const entry of bundle.registry){const list=[...enumerateCuisineCandidates(entry,products,bundle.families,bundle.profiles,{limit:100})];if(list.length!==entry.rawCombinationCount)fail('Invalid family combination evidence.');for(const candidate of list)if(!validateFamilyEvidence(entry,candidate,entry.basePortions,products,bundle).ok)fail('Invalid independent family evidence.');}
 return bundle;
}

export function validateFamilyEvidence(entry,candidate,portions,catalog,bundle){
 const errors=[],check=(v,m)=>{if(!v)errors.push(m);};
 try{
  check(Number.isInteger(portions)&&portions>=1&&portions<=20,'Portion contract');
  check(candidate.baseIdentity===entry.baseIdentity&&candidate.sourceVersion===entry.sourceVersion&&candidate.portions===portions,'Identity/version/portions');check(candidate.actionable===false&&candidate.approval==='preview-only'&&candidate.requiresReview===true,'Review gate');
  check(Object.keys(candidate).every(k=>['baseIdentity','cuisine','context','sourceVersion','portions','inputs','need','approval','actionable','requiresReview'].includes(k))&&candidate.cuisine===entry.cuisine&&candidate.context===entry.context,'Context/schema');
  const flexible=new Map(entry.flexible.map(f=>[f.slotId,f])),sum={},seen=new Set();check(candidate.inputs.length===entry.slots.filter(s=>s.amount>0).length,'Input count');
  for(const row of candidate.inputs){const slot=entry.slots.find(s=>s.slotId===row.slotId),f=flexible.get(row.slotId),item=Object.hasOwn(catalog,row.item)?catalog[row.item]:null,profile=bundle.profiles.find(p=>p.id===row.item),family=f&&bundle.families.find(x=>x.id===f.family);if(!slot||!item){errors.push('Unknown slot/item');continue;}check(!seen.has(row.slotId),'Duplicate slot');seen.add(row.slotId);
   check(f?family?.level==='near'&&family.members.includes(row.item)&&f.choices.includes(row.item)&&profile?.roles.includes(f.role)&&profile.methods.includes(f.method):row.item===slot.item,'Fixed anchor/family context');
   check(row.componentId===slot.component&&row.role===slot.role&&row.form===slot.form&&row.unit===slot.unit&&item.form===slot.form&&item.unit===slot.unit&&row.basis===(item.quantityBasis??'declared'),'Input form/role/basis');
   const q=Math.round(slot.amount*portions/entry.basePortions*1e6)/1e6;check(row.quantity===q&&Number.isFinite(q)&&q>0,'Quantity');sum[row.item]=(sum[row.item]??0)+Math.round(q*1e6);
  }
  for(const [id,micros]of Object.entries(sum))sum[id]=micros/1e6;
  check(Object.keys(sum).length===Object.keys(candidate.need).length&&Object.entries(sum).every(([id,q])=>candidate.need[id]===q),'Aggregate needs');check(entry.anchors.every(id=>candidate.inputs.some(i=>i.item===id&&!flexible.has(i.slotId))),'Sauce anchors');
 }catch{errors.push('Invalid preview shape');}return {ok:errors.length===0,errors,certified:false};
}
