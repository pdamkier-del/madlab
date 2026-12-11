import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {dish} from '../src/domain.js';
import {eligibleBatchIds,eligibleBatchDish,isEligibleBatch,requiredEquipment,equipmentNames,activationReview} from '../src/recipe-eligibility.js';
import {blank,serializeBackup,parseBackup} from '../src/storage.js';
import {applyCommand,activeMeals} from '../src/household.js';
import {shoppingRows} from '../src/shopping.js';
import {recipeNutritionSelections} from '../src/recipe-nutrition-presets.js';
import {selectedNutrition} from '../src/nutrition-ui.js';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
const date='2026-12-11';
test('reviewed edible reference presets regenerate on scaled exact inputs and never fill unknown full total',()=>{
 for(const id of eligibleBatchIds){const two=dish(id,2),four=dish(id,4),a=selectedNutrition(two,recipeNutritionSelections(two)),b=selectedNutrition(four,recipeNutritionSelections(four));assert.equal(a.total.kcal,null);assert.equal(b.total.kcal,null);assert.ok(a.knownSubtotal.kcal>0);assert.ok(Math.abs(a.knownSubtotal.kcal*2-b.knownSubtotal.kcal)<1e-8);assert.ok(Math.abs(a.knownPerServing.kcal-b.knownPerServing.kcal)<1e-8);}
 assert.deepEqual(recipeNutritionSelections({...dish('ml-beef-patties'),sourceVersion:'unknown'}),{});
 const altered=dish('ml-beef-patties');altered.inputs.find(i=>i.item==='olie').form='different';assert.equal(Object.keys(recipeNutritionSelections(altered)).length,1);
});
test('bounded eligibility binds reviewed identities and original quantities; all new variants held',()=>{
 const review=JSON.parse(execFileSync('git',['show',activationReview+':research/RECIPE_BASE_ACTIVATION_REVIEW.json']));
 assert.deepEqual(eligibleBatchIds,['ml-beef-patties','ml-beef-chili','ml-ratatouille-beans']);
 for(const id of eligibleBatchIds){const row=review.rows.find(r=>r.id===id),meal=dish(id,2);assert.ok(row);assert.equal(meal.certified,false);assert.equal(meal.actionable,true);assert.equal(meal.activationReview,activationReview);
  assert.deepEqual(meal.inputs.map(i=>[i.slotId,i.item,i.form,i.unit,i.quantity]),row.inputs.map(i=>[i.slotId,i.item,i.form,i.unit,i.amount]));
  assert.equal(dish(id,3).need[meal.inputs[0].item],meal.need[meal.inputs[0].item]*1.5);
  for(const variant of row.variantIdsHeld){assert.equal(isEligibleBatch(id,variant),false);assert.throws(()=>dish(id,2,variant));}
  assert.throws(()=>eligibleBatchDish(id,2,'','future'));assert.equal(meal.time,null);
 }
 assert.throws(()=>dish('draft-gochujang-bowl'));assert.throws(()=>dish('ml-potato-leek'));
 assert.match(dish('ml-beef-chili').steps.join(' '),/Gennemsteg den rå oksefars/);
 assert.match(dish('ml-beef-patties').steps.join(' '),/efter det valgte portionsantal/);
});
test('new reviewed base plan → purchase → cook → replay → undo → backup preserves one snapshot and lots',()=>{
 let state=blank();const id='ml-beef-patties';
 const command=(kind,payload,key=kind+'-'+state.revision)=>({id:key,kind,payload,date,expectedRevision:state.revision});
 const send=(kind,payload)=>{state=applyCommand(state,command(kind,payload));return state;};
 const slots=[{id,instanceId:'new-meal',portions:3}];
 assert.throws(()=>send('plan-confirm',{slots}),/udstyr/);assert.equal(state.plan,null);
 state.equipment=requiredEquipment(id).map(k=>equipmentNames[k]);send('plan-confirm',{slots});
 const planned=structuredClone(state.plan.meals[0]);assert.equal(state.lots.length,0);assert.equal(planned.portions,3);
 const lines=shoppingRows(state).map(r=>({item:r.item,quantity:r.quantity,zone:'køl',price:null}));
 send('purchase',{lines});const before=structuredClone(state.lots);assert.deepEqual(state.plan.meals[0].inputs,planned.inputs);
 const payload={instanceId:'new-meal',actual:planned.need,portions:3,leftover:null};
 assert.throws(()=>send('cook',payload),/grundlag/);
 const c=command('cook',{...payload,basisConfirmed:true},'cook-reviewed');state=applyCommand(state,c);
 assert.equal(activeMeals(state).length,0);assert.deepEqual(state.history.at(-1).meal,planned);
 const cooked=serializeBackup(state);state=applyCommand(state,c);assert.equal(serializeBackup(state),cooked);
 const copy=parseBackup(cooked);assert.deepEqual(copy.history.at(-1).meal,planned);
 send('undo-cook',{eventId:c.id});assert.deepEqual(state.lots,before);assert.equal(activeMeals(state).length,1);
 assert.deepEqual(parseBackup(serializeBackup(state)),state);
 const forged=parseBackup(serializeBackup(state));forged.plan.meals[0].steps=['forged unsafe procedure'];assert.throws(()=>parseBackup(JSON.stringify(forged)));
 const stale=structuredClone(state);stale.equipment=[];assert.throws(()=>applyCommand(stale,{...command('cook',{...payload,basisConfirmed:true}),expectedRevision:stale.revision}),/udstyr/);
});
test('pinned deployed decoder fails closed on new recipe state, retains original export and still reads legacy',async()=>{
 const root=resolve(tmpdir()),temp=mkdtempSync(join(root,'madlab-legacy-decoder-')),ref='d637343a9bccb20043d65f83f628e2fff760c3fb';
 try{
  writeFileSync(join(temp,'package.json'),'{"type":"module"}');
  const files=execFileSync('git',['ls-tree','-r','--name-only',ref,'src'],{encoding:'utf8'}).trim().split('\n');
  for(const name of files){if(!/^src\/[A-Za-z0-9._-]+\.js$/.test(name))throw Error('Unexpected legacy path');const target=join(temp,name);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,execFileSync('git',['show',ref+':'+name]));}
  const legacy=await import(pathToFileURL(join(temp,'src/storage.js')).href);assert.ok(legacy.parseBackup(serializeBackup(blank())));
  const state=blank();state.equipment=['Ovn','Pande','Komfur','Stegetermometer'];const next=applyCommand(state,{id:'new-plan',kind:'plan-confirm',date,expectedRevision:0,payload:{slots:[{id:'ml-beef-patties',instanceId:'new-meal',portions:2}]}}),text=serializeBackup(next);
  assert.throws(()=>legacy.parseBackup(text));assert.equal(serializeBackup(next),text);assert.equal(parseBackup(text).plan.meals[0].id,'ml-beef-patties');
 }finally{if(!resolve(temp).startsWith(root+sep)||!dirname(temp).toLowerCase().startsWith(root.toLowerCase()))throw Error('Unsafe test cleanup');rmSync(temp,{recursive:true,force:true});}
});
