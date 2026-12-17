import {safeId,isRecord} from './contracts.js';
const fail=message=>{throw Error(message);};
const quantity=n=>Number.isFinite(n)&&n>=0&&n<=1e9&&(n===0||n>=1e-6)&&Math.abs(n*1e6-Math.round(n*1e6))<0.001;
const unique=xs=>new Set(xs).size===xs.length;
const text=v=>typeof v==='string'&&v.trim().length>0;
const own=(o,k)=>Object.hasOwn(o,k);

// Explicit form/unit/basis, no edible-mass, yield or nutrition conversion inferred.
export function materializeInputs(rows,catalog) {
  if(!Array.isArray(rows)||rows.length>1000||rows.some(r=>!isRecord(r))||!unique(rows.map(r=>r.slotId)))fail('Ugyldige eller gentagne ingrediensslots.');
  const inputs=[],totals=new Map();
  for(const row of rows){
    if(!isRecord(row)||Object.keys(row).some(k=>!['slotId','componentId','role','item','form','unit','basis','quantity'].includes(k))||!safeId(row.item)||own(row,'role')&&!text(row.role))fail('Ukendte ingrediensfelter eller identitet.');
    const item=own(catalog,row.item)?catalog[row.item]:null;
    if(!safeId(row.slotId)||!safeId(row.componentId)||!item||item.kind==='nonfood'||item.food===false||!(item.kind==='food'||item.food===true)||!text(item.form)||row.form!==item.form||row.unit!==item.unit||row.basis!==(item.quantityBasis??'declared')||!quantity(row.quantity))fail('Ingrediensens form, enhed, basis eller mængde passer ikke.');
    if(row.quantity===0)continue;
    inputs.push({...row});const n=(totals.get(row.item)??0)+Math.round(row.quantity*1e6);if(!Number.isSafeInteger(n)||n>1e15)fail('For stort samlet ingrediensbehov.');totals.set(row.item,n);
  }
  return {inputs,need:Object.fromEntries([...totals].map(([id,n])=>[id,n/1e6]))};
}

function ordered(components,catalog){
  if(!Array.isArray(components)||!components.length||components.length>100||components.some(c=>!isRecord(c))||!unique(components.map(c=>c.id)))fail('Ugyldig komponentgraf.');
  const by=new Map(components.map(c=>[c.id,c])),degrees=new Map(),children=new Map(),out=[];
  for(const c of components){
    if(!safeId(c.id)||!text(c.role)||!Array.isArray(c.equipment)||!c.equipment.every(text)||!Array.isArray(c.dependsOn)||!unique(c.dependsOn)||!c.dependsOn.every(id=>safeId(id))||!Array.isArray(c.steps)||!c.steps.every(text)||!Array.isArray(c.needs)||c.needs.length>1000||!isRecord(c.output)||c.output.kind!=='immediate-serving-component'||c.output.yield!==null&&!quantity(c.output.yield))fail('Ufuldstændig komponent.');
    degrees.set(c.id,c.dependsOn.length);
    for(const id of c.dependsOn){if(!by.has(id))fail('Ukendt komponentreference.');children.set(id,[...(children.get(id)??[]),c.id]);}
    c.needs.forEach((s,i)=>{const item=isRecord(s)&&own(catalog,s.id)?catalog[s.id]:null;if(!item||!safeId(s.id)||!text(s.role)||!quantity(s.amount)||!quantity(s.min)||!quantity(s.max)||s.min>s.amount||s.amount>s.max||typeof s.optional!=='boolean'||(!s.optional&&s.amount===0))fail('Ugyldigt ingrediensinterval eller rolle.');materializeInputs([{slotId:c.id+':'+i,componentId:c.id,item:s.id,form:s.form,unit:s.unit,basis:item.quantityBasis??'declared',quantity:s.amount}],catalog);});
  }
  // Canonical tie-break: smallest ready ASCII/code-unit component ID, never locale.
  const ready=components.filter(c=>degrees.get(c.id)===0).map(c=>c.id).sort();
  while(ready.length){const id=ready.shift();out.push(by.get(id));for(const child of children.get(id)??[]){degrees.set(child,degrees.get(child)-1);if(degrees.get(child)===0){ready.push(child);ready.sort();}}}
  if(out.length!==components.length)fail('Komponentgrafen har en cyklus.');return out;
}
function select(template,variantId,catalog){
  if(!isRecord(template)||!safeId(template.id)||!text(template.name)||!text(template.origin)||!text(template.identity)||!text(template.sourceVersion)||!Number.isInteger(template.basePortions)||template.basePortions<1||template.basePortions>20||['approval','safetyGate'].some(k=>own(template,k)&&!text(template[k])))fail('Ugyldig opskriftsidentitet eller version.');
  ordered(template.components,catalog);
  if(own(template,'processWater')&&(!Array.isArray(template.processWater)||!template.processWater.every(w=>isRecord(w)&&template.components.some(c=>c.id===w.component)&&text(w.purpose)&&w.unit==='ml'&&(w.amount===null||quantity(w.amount)))))fail('Ugyldigt procesvand.');
  if(!Array.isArray(template.alternatives)||template.alternatives.some(a=>!isRecord(a)||!safeId(a.id))||!unique(template.alternatives.map(a=>a.id)))fail('Ugyldige alternativer.');
  if(!variantId)return {components:template.components,alternative:null};
  const alternative=template.alternatives.find(a=>a.id===variantId);
  if(!alternative||!Array.isArray(alternative.replace)||alternative.replace.length!==1||!isRecord(alternative.component)||alternative.replace[0]!==alternative.component.id||!template.components.some(c=>c.id===alternative.component.id)||alternative.identity!=='adapted'||!text(alternative.reason)||!text(alternative.label)||own(alternative,'guards')&&(!Array.isArray(alternative.guards)||!alternative.guards.every(text)))fail('Udskiftningen er ikke rettet mod denne opskrift og komponent.');
  if(own(alternative,'approval')&&!text(alternative.approval)||own(alternative,'ratioRule')&&alternative.ratioRule!==null&&!isRecord(alternative.ratioRule))fail('Ugyldig variantstatus eller ratio.');
  if(alternative.ratioRule){const r=alternative.ratioRule,old=template.components.find(c=>c.id===alternative.component.id).needs.find(n=>n.id===r.from),next=alternative.component.needs.find(n=>n.id===r.to);if(!old||!next||!Number.isFinite(r.factor)||r.factor<=0||old.unit!==next.unit||Math.abs(old.amount*r.factor-next.amount)>1e-6||!text(r.basis))fail('Retningsbestemt ratio eller basis passer ikke.');}
  return {alternative,components:template.components.map(c=>c.id===alternative.component.id?alternative.component:c)};
}

// Research graphs stay previews. Technical integrity does not grant culinary/safety approval.
export function materializeRecipe(template,catalog,options={}){
  if(!isRecord(options)||Object.keys(options).some(k=>!['variantId','portions','disabled','amounts','equipment'].includes(k)))fail('Ukendt opskriftsvalg.');
  const variantId=own(options,'variantId')?options.variantId:'',portions=own(options,'portions')?options.portions:template.basePortions,disabled=own(options,'disabled')?options.disabled:[],amounts=own(options,'amounts')?options.amounts:{},equipment=own(options,'equipment')?options.equipment:[];
  if(typeof variantId!=='string'||variantId!==''&&!safeId(variantId)||!Number.isInteger(portions)||portions<1||portions>20||!Array.isArray(disabled)||!unique(disabled)||!disabled.every(id=>safeId(id))||!isRecord(amounts)||!Object.entries(amounts).every(([id,n])=>safeId(id)&&quantity(n))||!Array.isArray(equipment)||!equipment.every(text))fail('Kontrollér portioner og ingrediensvalg.');
  const {components,alternative}=select(template,variantId,catalog),graph=ordered(components,catalog),known=new Set(),rows=[];
  for(const c of graph)c.needs.forEach((s,i)=>{
    const slotId=c.id+':'+i;known.add(slotId);
    if(disabled.includes(slotId)&&!s.optional)fail('En krævet rolle kan ikke slås fra.');
    const amount=own(amounts,slotId)?amounts[slotId]:s.amount;
    if(!quantity(amount)||amount<s.min||amount>s.max||amount===0&&!s.optional)fail('Mængden er uden for det dokumenterede interval.');
    const scaled=disabled.includes(slotId)?0:Math.round(amount*portions/template.basePortions*1e6)/1e6;
    if(!quantity(scaled)||!disabled.includes(slotId)&&amount>0&&scaled===0)fail('Den skalerede mængde kan ikke repræsenteres med seks decimaler.');
    rows.push({slotId,componentId:c.id,role:s.role,item:s.id,form:s.form,unit:s.unit,basis:catalog[s.id].quantityBasis??'declared',quantity:scaled});
  });
  if([...disabled,...Object.keys(amounts)].some(id=>!known.has(id)))fail('Ukendt ingrediensslot.');
  const requirements=[...new Set(graph.flatMap(c=>c.equipment))],missingEquipment=requirements.filter(e=>!equipment.includes(e));
  return {baseIdentity:template.id,sourceVersion:template.sourceVersion,variantId,classification:alternative?'adapted':template.origin==='editorial:new'?'experimental':'known',name:alternative?.label??template.name,identity:template.identity,portions,...materializeInputs(rows,catalog),components:graph.map(c=>({id:c.id,role:c.role,dependsOn:[...c.dependsOn],output:structuredClone(c.output)})),draftSteps:graph.flatMap(c=>c.steps.map((text,index)=>({componentId:c.id,index,text}))),steps:[],processWater:structuredClone(template.processWater??[]),equipment:requirements,missingEquipment,feasibility:{equipment:missingEquipment.length?'blocked':'satisfied',review:'unverified',safety:'unverified',allergens:'unverified',stock:'not-checked',yield:'unknown',certified:false},structuralValid:true,actionable:false,approval:'preview-only',certified:false,unresolved:[template.approval??'Review af opskriften mangler',template.safetyGate??'Sikkerhedsgrundlag ukendt',...(alternative?.guards??[]),...(alternative?[alternative.approval??'Variantreview mangler']:[])]};
}

// Narrow overlapping families retrieve candidates, never permission to substitute.
export function* enumerateFamilyCandidates(template,families,profiles,{limit=50,excluded=[]}={}){
  if(!Number.isInteger(limit)||limit<1||limit>100||!Array.isArray(excluded)||!Array.isArray(template.slots)||template.slots.length>50||!safeId(template.id))fail('Ugyldig kandidatgrænse eller skabelon.');
  const by=new Map(profiles.map(p=>[p.id,p])),familyMap=new Map(families.map(f=>[f.id,f]));
  if(by.size!==profiles.length||familyMap.size!==families.length||!unique(template.slots.map(s=>s.id)))fail('Gentagne profiler, familier eller slots.');
  const blocked=new Set(excluded),lists=template.slots.map(s=>{
    const f=s.family?familyMap.get(s.family):null;
    if(!safeId(s.id)||!quantity(s.amount)||s.amount===0||!text(s.role)||!text(s.method))fail('Ugyldigt familieslot.');
    if(s.family&&(!f||f.level!=='near'))return [];
    const ids=s.fixed?[s.fixed]:f?.members??[];
    return [...new Set(ids)].filter(id=>{const p=by.get(id);return safeId(id)&&!blocked.has(id)&&p&&p.form===s.form&&p.unit===s.unit&&p.roles.includes(s.role)&&p.methods.includes(s.method);});
  });
  if(lists.some(xs=>!xs.length))return;
  let emitted=0;
  function* walk(index,inputs){
    if(emitted>=limit)return;
    if(index===lists.length){emitted++;yield {baseIdentity:template.id,inputs,approval:'preview-only',actionable:false,requiresReview:true};return;}
    const s=template.slots[index];for(const item of lists[index]){if(emitted>=limit)return;yield* walk(index+1,[...inputs,{slotId:s.id,item,role:s.role,form:s.form,unit:s.unit,quantity:s.amount}]);}
  }
  yield* walk(0,[]);
}

export function* enumerateRecipeVariants(template,catalog,options={}){
  const {limit=50,...selection}=options;
  if(!Number.isInteger(limit)||limit<1||limit>100)fail('Ugyldig kandidatgrænse.');
  const ids=selection.variantId?[selection.variantId]:['',...template.alternatives.map(a=>a.id)];
  let count=0;for(const variantId of ids){if(count++>=limit)return;yield materializeRecipe(template,catalog,{...selection,variantId});}
}

// Existing base identities and fixed cuisine anchors are retained. Profile similarity
// is retrieval evidence only; even every matching family choice remains unapproved.
export function* enumerateCuisineCandidates(entry,catalog,families,profiles,{limit=50,excluded=[],portions=entry.basePortions}={}){
  if(!safeId(entry.baseIdentity)||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(portions)||portions<1||portions>20||!Number.isInteger(entry.basePortions)||entry.basePortions<1||entry.basePortions>20||!Array.isArray(excluded)||!Array.isArray(entry.slots)||!entry.slots.length||entry.slots.length>100||!unique(entry.slots.map(s=>s.slotId))||!Array.isArray(entry.anchors)||!entry.anchors.every(id=>safeId(id)))fail('Ugyldigt opskriftsregister eller valg.');
  const flexible=new Map(entry.flexible.map(f=>[f.slotId,f])),by=new Map(profiles.map(p=>[p.id,p])),fs=new Map(families.map(f=>[f.id,f]));
  if(flexible.size!==entry.flexible.length||[...flexible.keys()].some(id=>!entry.slots.some(s=>s.slotId===id)))fail('Ugyldig familiekontekst.');
  const lists=entry.slots.map(s=>{
    const f=flexible.get(s.slotId),family=f&&fs.get(f.family);
    if(f&&family?.level!=='near')return [];
    const ids=f?family.members.filter(id=>f.choices.includes(id)):[s.item];
    return [...new Set(ids)].filter(id=>{const p=by.get(id),item=catalog[id];return !excluded.includes(id)&&item&&item.kind!=='nonfood'&&item.form===s.form&&item.unit===s.unit&&(!f||p&&p.form===s.form&&p.unit===s.unit&&p.roles.includes(f.role)&&p.methods.includes(f.method));});
  });
  if(lists.some(xs=>!xs.length))return;
  // Anchors must occupy a fixed slot; reject before any Cartesian search.
  if(!entry.anchors.every(id=>entry.slots.some((s,i)=>s.item===id&&!flexible.has(s.slotId)&&lists[i].includes(id))))return;
  let emitted=0;
  function* walk(index,rows){
    if(emitted>=limit)return;
    if(index===lists.length){
      if(!entry.anchors.every(id=>rows.some(r=>r.item===id)))return;
      emitted++;yield {baseIdentity:entry.baseIdentity,cuisine:entry.cuisine,context:entry.context,sourceVersion:entry.sourceVersion,portions,...materializeInputs(rows,catalog),approval:'preview-only',actionable:false,requiresReview:true};return;
    }
    const s=entry.slots[index],scaled=Math.round(s.amount*portions/entry.basePortions*1e6)/1e6;
    if(!quantity(s.amount)||!quantity(scaled)||s.amount>0&&scaled===0)fail('Den skalerede mængde kan ikke repræsenteres med seks decimaler.');
    for(const item of lists[index]){if(emitted>=limit)return;yield* walk(index+1,[...rows,{slotId:s.slotId,componentId:s.component,item,role:s.role,form:s.form,unit:s.unit,basis:catalog[item].quantityBasis??'declared',quantity:scaled}]);}
  }
  yield* walk(0,[]);
}
