import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {catalog,recipes} from '../src/data.js';
import {dish} from '../src/domain.js';
import {blank,parseBackup,serializeBackup} from '../src/storage.js';
import {applyCommand} from '../src/household.js';
import {materializeInputs,materializeRecipe,enumerateFamilyCandidates,enumerateRecipeVariants,enumerateCuisineCandidates} from '../src/recipe-engine.js';
import {validateRecipeCandidate} from '../src/recipe-validator.js';
const cases=JSON.parse(await readFile(new URL('./fixtures/recipe-cases.json',import.meta.url))).cases;
const family=JSON.parse(await readFile(new URL('./fixtures/recipe-family-candidates.json',import.meta.url)));
const options=t=>({variantId:t.alternatives[0].id,portions:3});
for(const t of cases){
 test('R04 positive graph/steps/basis/identity: '+t.id,()=>{
  const before=JSON.stringify(t),o=options(t),meal=materializeRecipe(t,catalog,o),result=validateRecipeCandidate(t,meal,catalog,o);
  assert.deepEqual(result.errors,[]);assert.equal(result.ok,true);assert.equal(result.certified,false);
  assert.equal(meal.baseIdentity,t.id);assert.equal(meal.classification,'adapted');assert.equal(meal.actionable,false);assert.equal(meal.approval,'preview-only');assert.ok(meal.unresolved.length);assert.equal(meal.components.every(c=>c.output.yield===null),true);
  assert.deepEqual(meal.steps,[]);assert.ok(meal.draftSteps.length);assert.equal(JSON.stringify(t),before);
 });
 test('R04 negative whole-dish fixture: '+t.id,()=>{
  const o=options(t),meal=materializeRecipe(t,catalog,o);
  // Reproduce each reviewed semantic rejection using tampered executable structure.
  switch(t.id){
   case 'rigatoni':case 'linser':meal.draftSteps=t.components.flatMap(c=>c.steps.map((text,index)=>({componentId:c.id,index,text})));break;
   case 'pita':meal.inputs.find(i=>i.item==='boenne').form='tør';break;
   case 'misoris':meal.inputs=meal.inputs.filter(i=>i.item!=='miso');break;
   case 'ris':meal.inputs.find(i=>i.item==='ing-kidneyboenner-draenet').form='tør';break;
   case 'boenner':meal.inputs=meal.inputs.filter(i=>i.item!=='passata');break;
   case 'draft-gochujang-bowl':meal.inputs=meal.inputs.filter(i=>i.componentId!=='chicken');break;
   case 'draft-chickpea-salad':meal.classification='canonical';meal.identity='Autentisk horiatiki';break;
   case 'draft-tofu-curry':meal.inputs=meal.inputs.filter(i=>!i.item.includes('karrypasta'));meal.draftSteps=[];break;
   case 'draft-salmon-potato':meal.actionable=true;meal.certified=true;meal.unresolved=[];break;
  }
  assert.equal(validateRecipeCandidate(t,meal,catalog,o).ok,false,t.alternatives[0].negative.reason);
 });
}
test('one materialized input list preserves every legacy portion/swap and derives exact stock/shopping needs',()=>{
 for(const r of recipes)for(const p of[1,2,3,7,20])for(const swap of['',...Object.keys(r.swap??{})]){
  const expected={...r.need};if(swap){const rule=r.swap[swap];expected[rule.id]=expected[swap]*rule.ratio;delete expected[swap];}
  for(const key in expected)expected[key]=Math.ceil(expected[key]*p/2);
  const meal=dish(r.id,p,swap);assert.deepEqual(meal.need,expected);assert.deepEqual(materializeInputs(meal.inputs,catalog).need,expected);
 }
});
test('optional zero, duplicate ingredients in distinct slots, intervals, DAG and unknown options are guarded',()=>{
 const t=structuredClone(cases.find(t=>t.components.some(c=>c.needs.some(s=>s.optional))));
 const c=t.components.find(c=>c.needs.some(s=>s.optional)),slot=c.id+':'+c.needs.findIndex(s=>s.optional);
 const meal=materializeRecipe(t,catalog,{disabled:[slot]});assert.ok(!meal.inputs.some(i=>i.slotId===slot));assert.equal(validateRecipeCandidate(t,meal,catalog,{disabled:[slot]}).ok,true);
 assert.throws(()=>materializeRecipe(t,catalog,{disabled:[t.components[0].id+':0']}));
 assert.throws(()=>materializeRecipe(t,catalog,{amounts:{'missing:0':1}}));assert.throws(()=>materializeRecipe(t,catalog,{amounts:{[slot]:1e10}}));
 assert.throws(()=>materializeRecipe(t,catalog,{actionable:true}));
 const cyclic=structuredClone(t);cyclic.components[0].dependsOn=[cyclic.components[0].id];assert.throws(()=>materializeRecipe(cyclic,catalog));
 const missing=structuredClone(t);missing.components[0].dependsOn=['missing'];assert.throws(()=>materializeRecipe(missing,catalog));
 const row={slotId:'a:0',componentId:'a',item:'pasta',form:catalog.pasta.form,unit:'g',basis:catalog.pasta.quantityBasis??'declared',quantity:1.123456};
 assert.equal(materializeInputs([row,{...row,slotId:'a:1'}],catalog).need.pasta,2.246912);assert.throws(()=>materializeInputs([row,row],catalog));assert.throws(()=>materializeInputs([{...row,unit:'ml'}],catalog));assert.throws(()=>materializeInputs([{...row,basis:'invented-edible-grams'}],catalog));
});
test('directional component ratio cannot become reverse, generic category swap or unreviewed safety permission',()=>{
 const t=structuredClone(cases[0]);assert.throws(()=>materializeRecipe(t,catalog,{variantId:'passata-to-tomato'}));
 const before=materializeRecipe(t,catalog,options(t));
 t.alternatives[0].ratioRule.factor=1;assert.throws(()=>materializeRecipe(t,catalog,options(t)));
 assert.equal(validateRecipeCandidate(t,before,catalog,options(t)).ok,false);
 const unsafe=materializeRecipe(cases.find(t=>t.id==='draft-salmon-potato'),catalog);assert.equal(unsafe.actionable,false);assert.equal(unsafe.certified,false);assert.ok(unsafe.unresolved.some(s=>s.includes('Safety-gated')));
});
test('overlapping narrow families are a lazy bounded candidate source, not approved substitutions or distinct dishes',()=>{
 const enumerate=(t,o)=>enumerateFamilyCandidates(t,family.families.families,family.profiles,o);
 assert.equal([...enumerate(family.templates.templates[0])].length,36);assert.equal([...enumerate(family.templates.templates[1])].length,6);
 assert.equal([...enumerate(family.templates.templates[0],{limit:5})].length,5);
 const first=enumerate(family.templates.templates[0]).next().value;assert.equal(first.actionable,false);assert.equal(first.requiresReview,true);assert.equal(first.baseIdentity,family.templates.templates[0].id);
 const broad=structuredClone(family.templates.templates[0]);broad.slots[0].family='garlic';assert.equal([...enumerate(broad)].length,0);
 assert.equal([...enumerate(family.templates.templates[0],{excluded:['passata']})].length,0);
 const wrong=structuredClone(family.templates.templates[0]);wrong.slots[0].form='tør';assert.equal([...enumerate(wrong)].length,0);
 const huge={id:'synthetic-many-slots',slots:Array.from({length:50},(_,i)=>({...family.templates.templates[0].slots[0],id:'slot-'+i}))};
 const it=enumerate(huge,{limit:1});assert.equal(it.next().value.inputs.length,50);assert.equal(it.next().done,true);
});
test('lazy directed graph enumeration never counts adaptations as separate base identities',()=>{
 const t=cases[0],it=enumerateRecipeVariants(t,catalog,{limit:1});assert.equal(it.next().value.variantId,'');assert.equal(it.next().done,true);
 const all=[...enumerateRecipeVariants(t,catalog)];assert.equal(all.length,2);assert.equal(new Set(all.map(m=>m.baseIdentity)).size,1);assert.deepEqual(all.map(m=>m.classification),['known','adapted']);
});
test('independent validator preserves equipment, review, allergens, safety and unknown-yield gates',()=>{
 const t=cases[0],meal=materializeRecipe(t,catalog);assert.equal(meal.feasibility.equipment,'blocked');assert.equal(validateRecipeCandidate(t,meal,catalog).feasible,false);
 const equipped=materializeRecipe(t,catalog,{equipment:meal.equipment});assert.equal(equipped.feasibility.equipment,'satisfied');assert.equal(equipped.feasibility.safety,'unverified');assert.equal(equipped.certified,false);
 const forged=structuredClone(meal);forged.unresolved=['approved'];assert.equal(validateRecipeCandidate(t,forged,catalog).ok,false);
});
test('12 cuisine contexts lazily produce46 bounded previews while retaining sauce anchors and original identities',()=>{
 const enumerate=(entry,options)=>enumerateCuisineCandidates(entry,catalog,family.families.families,family.profiles,options);
 let total=0;for(const entry of family.registry.entries){const list=[...enumerate(entry)];assert.equal(list.length,entry.rawCombinationCount,entry.baseIdentity);total+=list.length;
  for(const candidate of list){assert.equal(candidate.baseIdentity,entry.baseIdentity);assert.equal(candidate.cuisine,entry.cuisine);assert.equal(candidate.actionable,false);assert.equal(candidate.requiresReview,true);assert.ok(entry.anchors.every(id=>candidate.inputs.some(i=>i.item===id)));}
  assert.equal([...enumerate(entry,{limit:1})].length,1);assert.equal([...enumerate(entry,{excluded:[entry.anchors[0]]})].length,0);
 }
 assert.equal(total,46);
 const korean=[...enumerate(family.registry.entries.find(e=>e.baseIdentity==='draft-gochujang-bowl'))],thai=[...enumerate(family.registry.entries.find(e=>e.baseIdentity==='ml-green-chicken-curry'))];
 assert.ok(korean.some(m=>m.inputs.some(i=>i.item==='ing-jasminris'))&&thai.some(m=>m.inputs.some(i=>i.item==='ing-jasminris')));
 assert.ok(korean.every(m=>m.inputs.some(i=>i.item==='ing-gochujang')&&!m.inputs.some(i=>i.item==='ing-karrypasta-groen')));assert.ok(thai.every(m=>m.inputs.some(i=>i.item==='ing-karrypasta-groen')&&!m.inputs.some(i=>i.item==='ing-gochujang')));
 const bad=structuredClone(family.registry.entries[0]);bad.anchors=['missing-anchor'];assert.equal([...enumerate(bad)].length,0);
});
test('versioned materialized inputs survive backup; stale/forged metadata rejects without changing source; legacy survives',()=>{
 const state=applyCommand(blank(),{id:'recipe-plan',date:'2026-12-11',kind:'plan-confirm',expectedRevision:0,payload:{slots:[{id:'rigatoni',instanceId:'meal-a',portions:3,variant:'tomat'}]}});
 const backup=serializeBackup(state);assert.deepEqual(parseBackup(backup),state);
 for(const mutate of[m=>m.inputs[0].quantity++,m=>m.need.passata++,m=>delete m.inputs,m=>m.materializationVersion=2,m=>m.sourceVersion='future-unknown',m=>m.classification='canonical']){const changed=structuredClone(state);mutate(changed.plan.meals[0]);assert.throws(()=>parseBackup(JSON.stringify(changed)));}
 assert.deepEqual(parseBackup(backup),state);
 const old=structuredClone(state);for(const k of['inputs','sourceVersion','materializationVersion','baseIdentity','classification'])delete old.plan.meals[0][k];assert.deepEqual(parseBackup(JSON.stringify(old)),old);
});
