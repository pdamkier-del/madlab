import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {catalog} from '../src/data.js';
import {materializeRecipe,enumerateCuisineCandidates} from '../src/recipe-engine.js';
import {validateRecipeCandidate} from '../src/recipe-validator.js';
const source=JSON.parse(await readFile(new URL('./fixtures/recipe-cases.json',import.meta.url))).cases[0];
const clone=structuredClone;
function reordered(){const t=clone(source),[side,sauce,finish]=t.components;side.id='side';finish.dependsOn=['sauce'];t.components=[finish,side,sauce];t.processWater[0].component='side';return t;}
test('review: forward dependency and independent ready nodes use deterministic ordering across source permutations',()=>{
 const t=reordered(),meal=materializeRecipe(t,catalog);
 assert.equal(validateRecipeCandidate(t,meal,catalog).ok,true);
 const changed=clone(t);changed.components=[t.components[1],t.components[0],t.components[2]];
 assert.deepEqual(materializeRecipe(changed,catalog),meal);
 for(const indices of[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]){const shuffled=clone(t);shuffled.components=indices.map(i=>t.components[i]);const generated=materializeRecipe(shuffled,catalog);assert.deepEqual(generated,meal);assert.equal(validateRecipeCandidate(shuffled,generated,catalog).ok,true);}
 const bad=clone(meal);bad.components=[bad.components[1],bad.components[0],bad.components[2]];
 assert.equal(validateRecipeCandidate(t,bad,catalog).ok,false);
 for(const dependency of['finish','missing']){const broken=clone(t);broken.components[0].dependsOn=[dependency];assert.throws(()=>materializeRecipe(broken,catalog));assert.equal(validateRecipeCandidate(broken,meal,catalog).ok,false);}
});
test('review: validator rejects unknown options, duplicate disabled, null and nonfinite explicit amounts independently',()=>{
 const meal=materializeRecipe(source,catalog),slot=meal.inputs[0].slotId;
 const optional=source.components.flatMap(c=>c.needs.map((n,i)=>n.optional?c.id+':'+i:null)).find(Boolean);
 for(const options of[{actionable:true},{disabled:[optional,optional]},{amounts:{[slot]:null}},{amounts:{[slot]:NaN}},{amounts:{[slot]:Infinity}},{amounts:{[slot]:1e10}},{amounts:{[slot]:0.0000001}},{variantId:null},{variantId:undefined},{equipment:[null]},{equipment:undefined},{disabled:['unknown:0']},{amounts:{'unknown:0':1}}]){
  assert.throws(()=>materializeRecipe(source,catalog,options),JSON.stringify(options));
  assert.equal(validateRecipeCandidate(source,meal,catalog,options).ok,false,JSON.stringify(options));
 }
});
test('review: cuisine previews also reject positive inputs rounded below the quantity quantum',async()=>{
 const f=JSON.parse(await readFile(new URL('./fixtures/recipe-family-candidates.json',import.meta.url))),entry=clone(f.registry.entries[0]);entry.basePortions=20;entry.slots[0].amount=0.000001;
 assert.throws(()=>[...enumerateCuisineCandidates(entry,catalog,f.families.families,f.profiles,{portions:1})]);
});
test('review: required positive quantity cannot disappear when scaling below the six-decimal quantum',()=>{
 const t=clone(source);t.basePortions=20;const n=t.components[0].needs[0];n.amount=n.min=n.max=0.000001;
 const meal=materializeRecipe(t,catalog,{portions:20});
 assert.throws(()=>materializeRecipe(t,catalog,{portions:1}));
 const forged=clone(meal);forged.portions=1;forged.inputs=forged.inputs.filter(i=>i.item!==n.id);delete forged.need[n.id];
 assert.equal(validateRecipeCandidate(t,forged,catalog,{portions:1}).ok,false);
});
test('review: malformed template role and food kind cannot be made valid by a matching forged candidate',()=>{
 const valid=materializeRecipe(source,catalog),t=clone(source),slot=t.components[0].id+':0';t.components[0].needs[0].role='';
 const forged=clone(valid);forged.inputs.find(i=>i.slotId===slot).role='';
 assert.throws(()=>materializeRecipe(t,catalog));assert.equal(validateRecipeCandidate(t,forged,catalog).ok,false);
 const unknown={...catalog,pasta:{...catalog.pasta,kind:'unknown',food:null}};
 assert.throws(()=>materializeRecipe(source,unknown));assert.equal(validateRecipeCandidate(source,valid,unknown).ok,false);
 for(const flags of[{kind:'nonfood',food:true},{kind:'food',food:false}]){const contradictory={...catalog,pasta:{...catalog.pasta,...flags}};assert.throws(()=>materializeRecipe(source,contradictory));assert.equal(validateRecipeCandidate(source,valid,contradictory).ok,false);}
});
test('review: independent source guards reject forged oversized/overprecision quantities and aggregate/slot overflow',()=>{
 for(const amount of[Infinity,NaN,1e9+1,1.0000001]){
  const t=clone(source),meal=materializeRecipe(source,catalog),s=t.components[0].needs[0];s.amount=s.min=s.max=amount;
  const row=meal.inputs.find(i=>i.slotId===t.components[0].id+':0');row.quantity=amount;meal.need[row.item]=amount;
  assert.throws(()=>materializeRecipe(t,catalog));assert.equal(validateRecipeCandidate(t,meal,catalog).ok,false);
 }
 const large=clone(source);large.alternatives=[];large.components=[large.components[0]];large.processWater=[];
 large.components[0].needs=Array.from({length:1000},()=>({...large.components[0].needs[0],amount:1,min:1,max:1}));
 const candidate=materializeRecipe(large,catalog);large.components[0].needs.push(clone(large.components[0].needs[0]));
 candidate.inputs.push({...candidate.inputs[0],slotId:large.components[0].id+':1000'});candidate.need.pasta++;
 assert.throws(()=>materializeRecipe(large,catalog));assert.equal(validateRecipeCandidate(large,candidate,catalog).ok,false);
 const aggregate=clone(source);aggregate.alternatives=[];aggregate.components=[aggregate.components[0]];aggregate.processWater=[];
 aggregate.components[0].needs=Array.from({length:2},()=>({...aggregate.components[0].needs[0],amount:1,min:1,max:1}));
 const forged=materializeRecipe(aggregate,catalog);for(const s of aggregate.components[0].needs)s.amount=s.min=s.max=1e9;
 for(const r of forged.inputs)r.quantity=1e9;forged.need.pasta=2e9;
 assert.throws(()=>materializeRecipe(aggregate,catalog));assert.equal(validateRecipeCandidate(aggregate,forged,catalog).ok,false);
});
