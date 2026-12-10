// Run against the pinned RECIPE_CORPUS_40.json; candidate previews only.
import {readFileSync} from 'node:fs';
function previewCandidate(recipe,rule,portions){
 if(recipe.id!==rule.recipeId||recipe.baseIdentity!==undefined||recipe.variantId!==undefined||rule.review!=="editorial-candidate"||!Number.isInteger(portions)||portions<=0)throw Error("wrong base or portions");
 const clone=JSON.parse(JSON.stringify(recipe)),c=clone.components.find(c=>c.id===rule.componentId);if(!c)throw Error("component missing");
 const src=rule.sourceSlot,found=c.needs.filter(n=>n.id===src.item&&n.role===src.role&&n.form===src.form&&n.unit===src.unit&&n.amount===src.amount);
 if(found.length!==1||rule.target.form!==src.form||rule.target.unit!==src.unit||rule.ratio!==1||c.steps[rule.stepPatch.index]!==rule.stepPatch.expected)throw Error("context mismatch");
 if(clone.components.some(c=>c.needs.some(n=>n.id===rule.target.item)))throw Error("target already present; review combined inputs");
 const slot=found[0];slot.id=rule.target.item;slot.name=rule.target.name;c.steps[rule.stepPatch.index]=rule.stepPatch.replacement;
 const scale=portions/recipe.basePortions;const needs={};for(const c of clone.components)for(const n of c.needs){const current=needs[n.id];if(current&&current.unit!==n.unit)throw Error("unit conflict");needs[n.id]={unit:n.unit,amount:(current?.amount??0)+n.amount*scale};}
 return{baseIdentity:recipe.id,variantId:rule.id,portions,needs,components:clone.components,safety:clone.safety,approval:"preview-only",requiresReview:true};
}
function run(corpus,data){
 let count=0;const ck=(ok,msg)=>{if(!ok)throw Error(msg);count++};const rej=(fn,msg)=>{let ok=false;try{fn()}catch{ok=true}ck(ok,msg)};
 ck(data.rules.length===12&&new Set(data.rules.map(r=>r.id)).size===12,"12 unique candidate IDs");
 for(const rule of data.rules){const recipe=corpus.cases.find(r=>r.id===rule.recipeId);const copy=JSON.stringify(recipe),p=previewCandidate(recipe,rule,2),p4=previewCandidate(recipe,rule,4);
 ck(p.baseIdentity===recipe.id&&p.variantId===rule.id&&p.requiresReview&&p.approval==="preview-only","identity and gate "+rule.id);
 ck(JSON.stringify(p.safety)===JSON.stringify(recipe.safety),"safety preserved");
 ck(JSON.stringify(recipe)===copy,"original immutable");
 ck(p4.needs[rule.target.item].amount===2*p.needs[rule.target.item].amount,"scaling");
 ck(p.needs[rule.sourceSlot.item]===undefined&&p.needs[rule.target.item].amount===rule.sourceSlot.amount,"exact replacement");
 ck(p.components.find(c=>c.id===rule.componentId).steps[rule.stepPatch.index]===rule.stepPatch.replacement,"step changed");
 const untouched=recipe.components.flatMap(c=>c.needs).filter(n=>n.id!==rule.sourceSlot.item);
 ck(untouched.every(n=>p.needs[n.id]?.amount===untouched.filter(x=>x.id===n.id).reduce((a,x)=>a+x.amount,0)),"other inputs unchanged");
 rej(()=>previewCandidate({...recipe,variantId:"already-changed"},rule,2),"no chained swap");
 rej(()=>previewCandidate(recipe,{...rule,target:{...rule.target,unit:"ml"}},2),"wrong unit");
 rej(()=>previewCandidate(recipe,{...rule,sourceSlot:{...rule.sourceSlot,amount:0}},2),"wrong amount");
 rej(()=>previewCandidate(recipe,{...rule,stepPatch:{...rule.stepPatch,expected:"different"}},2),"stale step");
 rej(()=>previewCandidate(recipe,rule,0),"zero portions");
 }
 return {checks:count,rules:data.rules.length,recipes:new Set(data.rules.map(r=>r.recipeId)).size,scope:"Synthetic materialization of pinned editorial candidates only; no actual stock, sensory, food safety or production validation"};
}
const corpus=JSON.parse(readFileSync(process.argv[2]??new URL('./RECIPE_CORPUS_40.json',import.meta.url),'utf8'));
const data=JSON.parse(readFileSync(new URL('./RECIPE_STOCK_SWAP_CANDIDATES.json',import.meta.url),'utf8'));
console.log(JSON.stringify(run(corpus,data),null,2));
