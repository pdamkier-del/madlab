import {readFileSync} from 'node:fs';
function previews(entry,{exclude=[],limit=100}={}){
 if(!Number.isInteger(limit)||limit<1)throw Error("bad limit");
 const blocked=new Set(exclude),flex=new Map(entry.flexible.map(f=>[f.slotId,f]));
 let variants=[[]];
 for(const slot of entry.slots){
 const list=(flex.get(slot.slotId)?.choices??[slot.item]).filter(id=>!blocked.has(id));
 const next=[];for(const prefix of variants)for(const item of list){if(next.length>=limit)break;next.push([...prefix,{...slot,item}]);}variants=next;
 }
 return variants.map(inputs=>({baseIdentity:entry.baseIdentity,cuisine:entry.cuisine,inputs,approval:"preview-only",requiresReview:true}));
}
function run(data,corpus){
 let checks=0;const ck=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
 ck(data.entries.length===12&&new Set(data.entries.map(e=>e.baseIdentity)).size===12,"12 existing bases");
 ck(new Set(data.entries.map(e=>e.cuisine)).size===10,"10 planning groups");
 let total=0;for(const e of data.entries){
 const r=corpus.cases.find(r=>r.id===e.baseIdentity);ck(r&&e.basePortions===r.basePortions&&e.context===r.context,"base identity");
 const expected=r.components.flatMap(c=>c.needs.map((n,i)=>({slotId:c.id+":"+i,component:c.id,index:i,item:n.id,role:n.role,form:n.form,unit:n.unit,amount:n.amount,optional:n.optional===true})));
 ck(JSON.stringify(expected)===JSON.stringify(e.slots),"all source slots retained");
 ck(JSON.stringify(e.safety)===JSON.stringify(r.safety),"safety unchanged");
 ck(JSON.stringify(e.componentSteps)===JSON.stringify(r.components.map(c=>({id:c.id,steps:c.steps}))),"source steps retained");
 const v=previews(e);total+=v.length;ck(v.length===e.rawCombinationCount,"exact count");
 ck(v.every(x=>x.baseIdentity===e.baseIdentity&&x.cuisine===e.cuisine&&x.requiresReview&&x.approval==="preview-only"),"identity and approval");
 ck(v.every(x=>x.inputs.every((s,i)=>s.amount===e.slots[i].amount&&s.unit===e.slots[i].unit&&s.form===e.slots[i].form&&s.optional===e.slots[i].optional)),"no hidden quantity edits");
 ck(v.every(x=>e.anchors.every(a=>x.inputs.some(s=>s.item===a))),"anchors");
 ck(v.every(x=>x.inputs.every((s,i)=>e.flexible.some(f=>f.slotId===s.slotId)?e.flexible.find(f=>f.slotId===s.slotId).choices.includes(s.item):s.item===e.slots[i].item)),"only explicit family slots");
 ck(previews(e,{exclude:[e.anchors[0]]}).length===0,"no missing fixed anchor");
 ck(previews(e,{limit:1}).length===1,"bound");
 }ck(total===46,"46 raw previews");
 const k=data.entries.find(e=>e.baseIdentity==="draft-gochujang-bowl"),t=data.entries.find(e=>e.baseIdentity==="ml-green-chicken-curry");
 ck(previews(k).every(p=>p.inputs.some(n=>n.item==="ing-gochujang")&&!p.inputs.some(n=>n.item==="ing-karrypasta-groen")),"no sauce crossover");
 ck(previews(t).every(p=>p.inputs.some(n=>n.item==="ing-karrypasta-groen")&&!p.inputs.some(n=>n.item==="ing-gochujang")),"no reverse sauce crossover");
 ck(previews(k).some(p=>p.inputs.some(n=>n.item==="ing-jasminris"))&&previews(t).some(p=>p.inputs.some(n=>n.item==="ing-jasminris")),"shared rice across cuisines");
 return{checks,total,baseRecipes:data.entries.length,scope:"structural preview only; not food safety, sensory, nutrition, stock feasibility, or production"};
}
const d=JSON.parse(readFileSync(new URL('./CUISINE_FAMILY_RECIPE_REGISTRY.json',import.meta.url),'utf8'));
const c=JSON.parse(readFileSync(process.argv[2]??new URL('./RECIPE_CORPUS_40.json',import.meta.url),'utf8'));
console.log(JSON.stringify(run(d,c),null,2));
