import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog,recipes} from '../src/data.js';
import {dish} from '../src/domain.js';
import {estimateNutrition,fridaIndex,nutritionIndex} from '../src/nutrition.js';
import {datasets,rules,evidence,sources,techniques} from '../src/research.js';

test('provenance distinguishes evidence, hypotheses and educational techniques',()=>{
  for (const [id,rule] of Object.entries(rules)) {
    assert.ok(rule.scope && rule.limits && Object.hasOwn(evidence,rule.evidence),id);
    assert.ok(rule.sources.every(source=>Object.hasOwn(sources,source)),id);
    if (rule.kind==='documented') assert.ok(rule.sources.length,id);
    if (rule.kind==='hypothesis') assert.equal(rule.evidence,'hypothesis',id);
  }
  for (const [id,item] of Object.entries(catalog)) {
    assert.ok(item.form&&item.provenance,id);
    if(item.roleReview==='not-reviewed'){assert.deepEqual(item.roles,[]);assert.deepEqual(item.methods,[]);}else assert.ok(item.roles.length&&item.methods.length,id);
    assert.ok(item.researchRules.every(rule=>Object.hasOwn(rules,rule)),id);
  }
  for (const recipe of recipes) {
    for (const key of Object.keys(recipe.swap??{})) assert.equal(rules[dish(recipe.id,2,key).researchRule].kind,'hypothesis');
  }
  assert.equal(techniques.sousVide.mode,'undervisning');
  assert.equal(techniques.fermentation.mode,'undervisning');
  assert.equal(datasets.flavorgraph.license,null);
  assert.deepEqual(nutritionIndex,{});
});

test('Frida normalization requires matched form, unit, release, IDs and explicit missing values',()=>{
  // Synthetic numbers test the arithmetic only. They are never published as nutrient data.
  const row = {item:'pasta',form:'tør',basis:'edible-100g',foodId:'1',release:'5.5',
    per100g:{kcal:100,protein:10,fat:null,carbs:20}};
  const index = fridaIndex([row],catalog);
  const two = estimateNutrition({need:{pasta:150},portions:2},index);
  assert.deepEqual(two.perServing,{kcal:75,protein:7.5,fat:null,carbs:15});
  assert.equal(estimateNutrition({need:{pasta:150,olie:10},portions:2},index).perServing.kcal,null);
  assert.throws(()=>fridaIndex([row,row],catalog));
  assert.throws(()=>fridaIndex([{...row,form:'kogt'}],catalog));
  assert.throws(()=>fridaIndex([{...row,item:'olie',form:'flydende'}],catalog));
  assert.throws(()=>fridaIndex([{...row,release:'4.0'}],catalog));
  assert.throws(()=>fridaIndex([{...row,per100g:{kcal:100}}],catalog));
});
