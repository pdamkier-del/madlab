import {safeId,isRecord} from './contracts.js';
// Independent check: does not call the generator, graph selector, schema or input materializer.
export function validateRecipeCandidate(template,candidate,catalog,options={}){
  const errors=[],check=(ok,message)=>{if(!ok)errors.push(message);};
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const validNumber=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1000000000&&(n===0||n>=0.000001)&&Math.abs(Math.round(n*1000000)-n*1000000)<0.001;
  const meaningful=v=>typeof v==='string'&&v.trim().length>0;
  const graphValid=components=>{
    if(!Array.isArray(components)||components.length===0||components.length>100||components.some(c=>!isRecord(c)))return false;
    const ids=components.map(c=>c.id);if(new Set(ids).size!==ids.length)return false;
    for(const c of components){
      if(!safeId(c.id)||!meaningful(c.role)||!Array.isArray(c.equipment)||!c.equipment.every(meaningful)||!Array.isArray(c.dependsOn)||new Set(c.dependsOn).size!==c.dependsOn.length||!c.dependsOn.every(id=>safeId(id)&&ids.includes(id))||!Array.isArray(c.steps)||!c.steps.every(meaningful)||!Array.isArray(c.needs)||c.needs.length>1000||!isRecord(c.output)||c.output.kind!=='immediate-serving-component'||c.output.yield!==null&&!validNumber(c.output.yield))return false;
      for(const [index,s]of c.needs.entries()){
        if(!isRecord(s)||!safeId(s.id)||!safeId(c.id+':'+index)||!Object.hasOwn(catalog,s.id)||!meaningful(s.role)||![s.amount,s.min,s.max].every(validNumber)||s.min>s.amount||s.amount>s.max||typeof s.optional!=='boolean'||!s.optional&&s.amount===0)return false;
        const item=catalog[s.id];if(!item||item.kind==='nonfood'||item.food===false||!(item.kind==='food'||item.food===true)||!meaningful(item.form)||item.form!==s.form||item.unit!==s.unit)return false;
      }
    }
    const pending=new Map(components.map(c=>[c.id,c.dependsOn]));
    while(pending.size){const removable=[...pending].filter(([,deps])=>deps.every(id=>!pending.has(id))).map(([id])=>id);if(!removable.length)return false;for(const id of removable)pending.delete(id);}
    return true;
  };
  try{
    if(!isRecord(candidate)||!Array.isArray(candidate.inputs)||candidate.inputs.length>1000||!isRecord(candidate.need))throw Error('Ugyldigt kandidatschema.');
    if(!isRecord(options)||Object.keys(options).some(k=>!['variantId','portions','disabled','amounts','equipment'].includes(k)))throw Error('Ugyldige valg.');
    if(!isRecord(template)||!safeId(template.id)||!meaningful(template.name)||!meaningful(template.origin)||!meaningful(template.identity)||!meaningful(template.sourceVersion)||!Number.isInteger(template.basePortions)||template.basePortions<1||template.basePortions>20||['approval','safetyGate'].some(k=>Object.hasOwn(template,k)&&!meaningful(template[k]))||!graphValid(template.components)||!Array.isArray(template.alternatives)||template.alternatives.some(a=>!isRecord(a)||!safeId(a.id))||new Set(template.alternatives.map(a=>a.id)).size!==template.alternatives.length)throw Error('Ugyldig skabelon.');
    if(Object.hasOwn(template,'processWater')&&(!Array.isArray(template.processWater)||!template.processWater.every(w=>isRecord(w)&&template.components.some(c=>c.id===w.component)&&meaningful(w.purpose)&&w.unit==='ml'&&(w.amount===null||validNumber(w.amount)))))throw Error('Ugyldigt procesvand.');
    check(Object.keys(candidate).every(k=>['baseIdentity','sourceVersion','variantId','classification','name','identity','portions','inputs','need','components','draftSteps','steps','processWater','equipment','missingEquipment','feasibility','structuralValid','actionable','approval','certified','unresolved'].includes(k)),'Ukendte kandidatfelter.');
    const variantId=Object.hasOwn(options,'variantId')?options.variantId:'',portions=Object.hasOwn(options,'portions')?options.portions:template.basePortions,disabled=Object.hasOwn(options,'disabled')?options.disabled:[],amounts=Object.hasOwn(options,'amounts')?options.amounts:{},equipment=Object.hasOwn(options,'equipment')?options.equipment:[];
    if(typeof variantId!=='string'||variantId!==''&&!safeId(variantId)||!Number.isInteger(portions)||portions<1||portions>20||!Array.isArray(disabled)||new Set(disabled).size!==disabled.length||!disabled.every(id=>safeId(id))||!isRecord(amounts)||!Object.entries(amounts).every(([id,n])=>safeId(id)&&validNumber(n))||!Array.isArray(equipment)||!equipment.every(meaningful))throw Error('Ugyldigt valgschema.');
    const alt=variantId?template.alternatives.find(a=>a.id===variantId):null;
    check(!variantId||!!alt,'Ukendt retningsbestemt alternativ.');
    if(variantId&&!alt)return {ok:false,errors,feasible:false,certified:false};
    if(alt){
      if(!Array.isArray(alt.replace)||alt.replace.length!==1||!isRecord(alt.component)||alt.replace[0]!==alt.component.id||!template.components.some(c=>c.id===alt.component.id)||alt.identity!=='adapted'||!meaningful(alt.reason)||!meaningful(alt.label)||Object.hasOwn(alt,'guards')&&(!Array.isArray(alt.guards)||!alt.guards.every(meaningful))||Object.hasOwn(alt,'approval')&&!meaningful(alt.approval)||Object.hasOwn(alt,'ratioRule')&&alt.ratioRule!==null&&!isRecord(alt.ratioRule))throw Error('Ugyldig komponentretning.');
      if(alt.ratioRule){const r=alt.ratioRule,from=template.components.find(c=>c.id===alt.component.id)?.needs.find(n=>n.id===r.from),to=alt.component.needs.find(n=>n.id===r.to);check(!!from&&!!to&&from.unit===to.unit&&Number.isFinite(r.factor)&&r.factor>0&&Math.abs(from.amount*r.factor-to.amount)<=1e-6&&meaningful(r.basis),'Ugyldig uafhængig ratiokontrol.');}
    }
    const selected=template.components.map(c=>alt?.replace.includes(c.id)?alt.component:c),ids=selected.map(c=>c.id);
    if(!graphValid(selected)||selected.reduce((n,c)=>n+c.needs.length,0)>1000)throw Error('Ugyldig valgt graf.');
    check(new Set(ids).size===ids.length,'Gentagen komponent.');
    const remaining=[...selected],ordered=[];
    while(remaining.length){const ready=remaining.filter(c=>c.dependsOn.every(id=>ordered.some(p=>p.id===id))).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);if(!ready.length){errors.push('Cyklus eller manglende komponent.');break;}const next=ready[0];ordered.push(next);remaining.splice(remaining.indexOf(next),1);}
    const expected=new Map(),totals=new Map(),known=new Set();
    for(const c of ordered)for(const [i,s]of c.needs.entries()){
      const slot=c.id+':'+i,item=catalog[s.id],off=disabled.includes(slot),base=Object.hasOwn(amounts,slot)?amounts[slot]:s.amount;known.add(slot);
      check(!!item&&item.kind!=='nonfood'&&item.food!==false&&(item.kind==='food'||item.food===true)&&meaningful(item.form)&&item.form===s.form&&item.unit===s.unit,'Form/enhed/katalog stemmer ikke.');
      check(validNumber(base)&&base>=s.min&&base<=s.max&&(base>0||s.optional)&&(!off||s.optional),'Påkrævet rolle eller interval brudt.');
      const quantity=off?0:Math.round(base*portions/template.basePortions*1e6)/1e6;
      check(validNumber(quantity)&&!(base>0&&!off&&quantity===0),'Ugyldig skaleret mængde.');if(quantity===0)continue;
      expected.set(slot,{slotId:slot,componentId:c.id,role:s.role,item:s.id,form:s.form,unit:s.unit,basis:item?.quantityBasis??'declared',quantity});
      totals.set(s.id,(totals.get(s.id)??0)+Math.round(quantity*1e6));
      check(Number.isSafeInteger(totals.get(s.id))&&totals.get(s.id)<=1e15,'For stort samlet behov.');
    }
    check([...Object.keys(amounts),...disabled].every(id=>known.has(id)),'Ukendt valgmulighed.');
    check(Number.isInteger(portions)&&portions>=1&&portions<=20&&candidate.portions===portions,'Forkert portionstal.');
    check(candidate.inputs.length===expected.size&&new Set(candidate.inputs.map(i=>i.slotId)).size===expected.size,'Manglende/gentagne ingredienser.');
    for(const row of candidate.inputs){const e=expected.get(row.slotId);check(!!e&&Object.keys(row).length===Object.keys(e).length&&Object.keys(e).every(k=>e[k]===row[k]),'Materialiseret ingrediens er ændret: '+row.slotId);}
    check(Object.keys(candidate.need).length===totals.size&&[...totals].every(([id,n])=>candidate.need[id]===n/1e6),'Indkøbs-/lagerlisten følger ikke ingredienserne.');
    check(candidate.baseIdentity===template.id&&candidate.sourceVersion===template.sourceVersion&&candidate.variantId===variantId,'Identitet/version ændret.');
    check(candidate.name===(alt?.label??template.name)&&candidate.identity===template.identity&&candidate.classification===(alt?'adapted':template.origin==='editorial:new'?'experimental':'known'),'Kulinarisk label eller titel ændret.');
    const stepRows=ordered.flatMap(c=>c.steps.map((text,index)=>({componentId:c.id,index,text})));
    check(equal(candidate.draftSteps,stepRows)&&equal(candidate.steps,[]),'Trin stemmer ikke med den valgte komponentgraf.');
    check(equal(candidate.components,ordered.map(c=>({id:c.id,role:c.role,dependsOn:c.dependsOn,output:c.output}))),'Komponentroller/udbytte ændret.');
    const required=[...new Set(ordered.flatMap(c=>c.equipment))];
    check(equal(candidate.equipment,required)&&equal(candidate.missingEquipment,required.filter(e=>!(options.equipment??[]).includes(e))),'Udstyrskrav ændret.');
    check(equal(candidate.processWater,template.processWater??[]),'Procesvand er ændret eller talt som lager.');
    const missing=required.filter(e=>!(options.equipment??[]).includes(e));
    check(equal(candidate.feasibility,{equipment:missing.length?'blocked':'satisfied',review:'unverified',safety:'unverified',allergens:'unverified',stock:'not-checked',yield:'unknown',certified:false}),'Feasibility eller ukendte forhold er ændret.');
    check(equal(candidate.unresolved,[template.approval??'Review af opskriften mangler',template.safetyGate??'Sikkerhedsgrundlag ukendt',...(alt?.guards??[]),...(alt?[alt.approval??'Variantreview mangler']:[])]),'Review-/sikkerhedsforbehold ændret.');
    check(candidate.actionable===false&&candidate.certified===false&&candidate.approval==='preview-only'&&candidate.structuralValid===true,'Review-/sikkerhedsgate omgået.');
  }catch{errors.push('Ufuldstændig eller ugyldig kandidat.');}
  return {ok:errors.length===0,errors,feasible:false,certified:false};
}
