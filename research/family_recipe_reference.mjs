import {readFileSync} from 'node:fs';
function slotCandidates(slot,families,profiles){
 const p=new Map(profiles.map(x=>[x.id,x]));
 const f=slot.family?families.find(x=>x.id===slot.family):null;
 if(slot.family&&(!f||f.level!=="near"))return [];
 const ids=slot.fixed?[slot.fixed]:(f?.members??[]);
 return ids.filter(id=>{const x=p.get(id);return x&&x.roles.includes(slot.role)&&x.methods.includes(slot.method)&&x.form===slot.form&&x.unit===slot.unit});
}
function enumeratePreview(t,families,profiles,{max=100,excluded=[]}={}){
 if(!Number.isInteger(max)||max<1)throw Error("bad bound");
 const blocked=new Set(excluded),lists=t.slots.map(s=>slotCandidates(s,families,profiles).filter(id=>!blocked.has(id)));
 let out=[[]];for(let i=0;i<lists.length;i++){const next=[];for(const prefix of out)for(const id of lists[i]){if(next.length>=max)break;next.push([...prefix,{slotId:t.slots[i].id,item:id,unit:t.slots[i].unit,amount:t.slots[i].amount}]);}out=next;if(!out.length)break}
 return {templateId:t.id,possibleCombinations:lists.reduce((n,x)=>n*x.length,1),candidates:out.map(inputs=>({baseIdentity:t.id,inputs,approval:"preview-only",requiresReview:true})),truncated:out.length<lists.reduce((n,x)=>n*x.length,1)};
}
function run(fam,profiles,templates){
 let n=0;const ck=(ok,name)=>{if(!ok)throw Error(name);n++};const ids=new Set(profiles.map(x=>x.id));
 ck(ids.size===103,"103 profiles");ck(fam.families.length===43,"43 families");ck(new Set(fam.families.map(x=>x.id)).size===43,"unique families");ck(fam.families.every(f=>f.members.every(i=>ids.has(i))&&f.review==="editorial-candidate"),"valid endpoints");ck(new Set(fam.families.flatMap(f=>f.members)).size===103,"coverage");
 const t=templates[0],r=enumeratePreview(t,fam.families,profiles),m=enumeratePreview(templates[1],fam.families,profiles);
 ck(r.possibleCombinations===36&&r.candidates.length===36,"36 tomato combinations");
 ck(m.possibleCombinations===6&&m.candidates.length===6,"six mushroom combinations");
 ck(r.candidates.every(x=>x.baseIdentity===t.id&&x.requiresReview&&x.approval==="preview-only"),"not distinct base dishes or approved");
 ck(r.candidates.every(x=>x.inputs.length===7&&x.inputs.some(s=>s.item==="passata")&&x.inputs.some(s=>s.item==="spidskommen")),"anchors preserved");
 ck(enumeratePreview(t,fam.families,profiles,{excluded:["ing-roedloeg"]}).possibleCombinations===24,"exclusion");
 ck(enumeratePreview(t,fam.families,profiles,{max:5}).candidates.length===5&&enumeratePreview(t,fam.families,profiles,{max:5}).truncated,"bounded");
 ck(slotCandidates({...t.slots[0],family:"garlic"},fam.families,profiles).length===0,"adapt family not automatic");
 ck(slotCandidates({...t.slots[0],family:"umami"},fam.families,profiles).length===0,"role group not automatic");
 ck(slotCandidates({...t.slots[0],form:"tør"},fam.families,profiles).length===0,"form guard");
 ck(slotCandidates({...t.slots[0],unit:"ml"},fam.families,profiles).length===0,"unit guard");
 ck(!slotCandidates(t.slots[0],fam.families,profiles).includes("hvidloeg"),"no transitive relation");
 ck(!slotCandidates(t.slots[1],fam.families,profiles).includes("linser"),"dry vs drained");
 ck(enumeratePreview(t,fam.families,profiles,{excluded:["passata"]}).candidates.length===0,"fixed anchor unavailable");
 return{checks:n,templates:templates.length,rawPreviewCounts:[r.possibleCombinations,m.possibleCombinations],scope:"candidate enumeration only; no price, safety, nutrition, stock or sensory validation"};
}
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const profiles=['FLAVOR_PROFILE_PILOT.json','FLAVOR_PROFILE_BATCH_B.json','FLAVOR_PROFILE_BATCH_C.json'].flatMap(n=>read(n).profiles);
console.log(JSON.stringify(run(read('INGREDIENT_FAMILIES.json'),profiles,read('FAMILY_RECIPE_TEMPLATES.json').templates),null,2));
