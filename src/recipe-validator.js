// Independent check: does not call the generator, graph selector or input materializer.
export function validateRecipeCandidate(template,candidate,catalog,options={}){
  const errors=[],check=(ok,message)=>{if(!ok)errors.push(message);};
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  try{
    check(Object.keys(candidate).every(k=>['baseIdentity','sourceVersion','variantId','classification','name','identity','portions','inputs','need','components','draftSteps','steps','processWater','equipment','missingEquipment','feasibility','structuralValid','actionable','approval','certified','unresolved'].includes(k)),'Ukendte kandidatfelter.');
    const variantId=options.variantId??'',portions=options.portions??template.basePortions;
    const alt=variantId?template.alternatives.find(a=>a.id===variantId):null;
    check(!variantId||!!alt,'Ukendt retningsbestemt alternativ.');
    if(variantId&&!alt)return {ok:false,errors,certified:false};
    if(alt){
      check(alt.replace.length===1&&alt.replace[0]===alt.component.id&&template.components.some(c=>c.id===alt.component.id)&&alt.identity==='adapted','Ugyldig komponentretning.');
      if(alt.ratioRule){const r=alt.ratioRule,from=template.components.find(c=>c.id===alt.component.id)?.needs.find(n=>n.id===r.from),to=alt.component.needs.find(n=>n.id===r.to);check(!!from&&!!to&&from.unit===to.unit&&Number.isFinite(r.factor)&&r.factor>0&&Math.abs(from.amount*r.factor-to.amount)<=1e-6&&typeof r.basis==='string'&&r.basis.length>0,'Ugyldig uafhængig ratiokontrol.');}
    }
    const selected=template.components.map(c=>alt?.replace.includes(c.id)?alt.component:c),ids=selected.map(c=>c.id);
    check(new Set(ids).size===ids.length,'Gentagen komponent.');
    const remaining=[...selected],ordered=[];
    while(remaining.length){const i=remaining.findIndex(c=>c.dependsOn.every(id=>ordered.some(p=>p.id===id)));if(i<0){errors.push('Cyklus eller manglende komponent.');break;}ordered.push(remaining.splice(i,1)[0]);}
    const expected=new Map(),totals=new Map(),known=new Set();
    for(const c of ordered)for(const [i,s]of c.needs.entries()){
      const slot=c.id+':'+i,item=catalog[s.id],off=options.disabled?.includes(slot),base=options.amounts?.[slot]??s.amount;known.add(slot);
      check(!!item&&item.kind!=='nonfood'&&item.food!==false&&item.form===s.form&&item.unit===s.unit,'Form/enhed/katalog stemmer ikke.');
      check(Number.isFinite(base)&&base>=s.min&&base<=s.max&&(base>0||s.optional)&&(!off||s.optional),'Påkrævet rolle eller interval brudt.');
      const quantity=off?0:Math.round(base*portions/template.basePortions*1e6)/1e6;if(quantity===0)continue;
      expected.set(slot,{slotId:slot,componentId:c.id,role:s.role,item:s.id,form:s.form,unit:s.unit,basis:item?.quantityBasis??'declared',quantity});
      totals.set(s.id,(totals.get(s.id)??0)+Math.round(quantity*1e6));
    }
    check([...Object.keys(options.amounts??{}),...(options.disabled??[])].every(id=>known.has(id)),'Ukendt valgmulighed.');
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
