import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nutritionReference} from '../src/nutrition-reference-data.js';
import {referenceOptions,referenceVariants,nutritionDeclaration,estimateReferenceNutrition,referenceNutrients} from '../src/nutrition-reference.js';
import {selectedNutrition,renderNutrition} from '../src/nutrition-ui.js';
import {dish} from '../src/domain.js';
const fixtures=JSON.parse(readFileSync(new URL('./fixtures/nutrition_edible_calculation_fixtures.json',import.meta.url)));
const row=(item,quantity=100,unit='g',form)=>({slotId:'s',item,quantity,unit,form:form??nutritionReference.rows.find(r=>r.catalogId===item).form,basis:'declared'});
const calc=(inputs,declarations={},portions=1)=>estimateReferenceNutrition({inputs,portions},declarations);
const declare=(i)=>{const p=referenceOptions(i)[0];return nutritionDeclaration(i,p.profileId,referenceVariants[p.profileId]??{},i.unit==='ml'?'olive-oil-FAO-INFOODS-v2-p11':'weighed-edible-g');};

for(const fixture of fixtures.fixtures.filter(f=>!['gross-carrot-measured-fraction','piece-measured-edible'].includes(f.id))){
 test('ported research fixture: '+fixture.id,()=>{
  const inputs=fixture.slots.map(s=>({slotId:s.slotId,item:s.id,quantity:s.q,form:s.form,unit:s.unit,basis:s.basis})), declarations={};
  for(const [j,s] of fixture.slots.entries()){
   const i=inputs[j],p=referenceOptions(i)[0];
   if(fixture.id==='known-subtotal-not-complete' && s.id==='basilikum')continue; // Intentionally undeclared slot from the older pinned fixture index.
   // Port explicit synthetic conditions into typed product/processing facts.
   // No generic conditionConfirmed permission exists in the runtime API.
   if(p && (s.basis==='edible-g'||s.basis==='drained-g'||s.basis==='edible-ml'&&s.conversion?.density===0.918) && (p.referenceDecision==='direct-reference'||s.conditionConfirmed||s.id==='olie'&&s.conversion))declarations[i.slotId]=declare(i);
  }
  const run=()=>calc(inputs,declarations,fixture.portions);
  if(fixture.expected.reject){assert.throws(run);return;}
  const n=run();assert.equal(n.perServing.kcal===null,fixture.expected.kcal===null);
  if(fixture.expected.kcal!==null)assert.ok(Math.abs(n.perServing.kcal-fixture.expected.kcal)<1e-8);
  assert.equal(n.missing.kcal.length,fixture.expected.missing);
  if(fixture.expected.subtotalKcal!==undefined)assert.ok(Math.abs(n.knownSubtotal.kcal-fixture.expected.subtotalKcal)<1e-8);
  for(const k of referenceNutrients)if(fixture.actual.perPortion[k]!==null)assert.ok(Math.abs(n.perServing[k]-fixture.actual.perPortion[k])<1e-8,k);
 });
}
test('exact source coverage and qualifiers retained, no automatic mappings',()=>{
 assert.equal(nutritionReference.rows.length,628);assert.equal(new Set(nutritionReference.rows.map(r=>r.catalogId)).size,628);
 assert.equal(nutritionReference.rows.filter(r=>r.decision==='direct-reference').length,75);
 assert.equal(nutritionReference.rows.filter(r=>r.decision==='conditional-estimate').length,18);
 assert.ok(nutritionReference.rows.every(r=>r.runtimeMapping===null));
 const i=row('linser');assert.equal(calc([i]).total.kcal,null);assert.equal(calc([i],{s:declare(i)}).certified,false);
});
test('stale or different materialized input cannot inherit edible declaration',()=>{
 const i=row('linser'),d={s:declare(i)};
 for(const change of [{quantity:101},{item:'pasta'},{form:'kogt'},{unit:'ml'},{basis:'gross-g'}])assert.equal(calc([{...i,...change}],d).total.kcal,null);
 assert.throws(()=>calc([i],{wrong:declare(i)}));
 assert.equal(calc([i],{s:{...declare(i),profileId:'DTU:24:ing-gulerod'}}).total.kcal,null);
});
test('conditional variants require exact typed facts and cannot be averaged or guessed',()=>{
 const i=row('pasta'),d=declare(i);assert.equal(calc([i],{s:{...d,facts:{conditionConfirmed:true}}}).total.kcal,null);
 const c=row('ing-kokosmaelk-konserves',200),ps=referenceOptions(c);
 const vals=ps.map(p=>calc([c],{s:nutritionDeclaration(c,p.profileId,referenceVariants[p.profileId])},2).perServing.kcal);
 assert.deepEqual(vals,[209,72]);assert.equal(calc([c],{s:{...declare(c),profileId:'both'}}).total.kcal,null);
});
test('no gross fraction, piece mass, generic density or guessed water/oil yield',()=>{
 const gross={...row('ing-gulerod'),basis:'gross-g'};assert.equal(calc([gross],{s:declare(gross)}).total.kcal,null);
 for(const unit of ['stk','ml']){const i=row('ing-aeble',1,unit);assert.equal(calc([i],{s:declare(i)}).total.kcal,null);}
 const i=row('olie',15,'ml');assert.equal(calc([i],{s:{...declare(i),method:'generic-density'}}).total.kcal,null);
 assert.ok(Math.abs(calc([i],{s:declare(i)}).total.kcal-123.93)<1e-8);
});
test('five operator-checked official display samples remain exact in generated release',()=>{
 const samples=[['NOR:05.305:ing-basmatiris',[354,9.2,1.1,76.8,0.5]],['NOR:06.172:ing-timian-toerret',[285,9.1,7.4,26.9,37]],['NOR:06.701:ing-kokosmaelk-konserves',[209,2,21.3,1.5,2]],['NOR:06.780:ing-kokosmaelk-konserves',[72,0.6,7.1,0.8,1]],['NOR:06.702:ing-tahini',[626,18.5,58.9,0.8,9]]];
 for(const [id,values] of samples){const p=nutritionReference.rows.flatMap(r=>r.profiles).find(p=>p.profileId===id);assert.deepEqual(referenceNutrients.map(k=>p.referencePer100g[k]),values);assert.match(p.locator.url,/^https:\/\/www\.matvaretabellen\.no\/en\//);}
 assert.throws(()=>{nutritionReference.rows[0].profiles[0].referencePer100g.kcal=0;});
});
test('same dish snapshot, scaling/variant refresh, partial labels and whole numbers',()=>{
 const meal=dish('rigatoni',2),before=JSON.stringify(meal),n=selectedNutrition(meal);
 assert.equal(n.complete,false);assert.equal(n.total.kcal,null);assert.equal(JSON.stringify(meal),before);
 const html=renderNutrition(meal,{},{});assert.match(html,/ukendt/);assert.match(html,/Lager, indkøb og gemte planer ændres ikke/);
 const i=row('linser',100);assert.equal(calc([i],{s:declare(i)},2).perServing.kcal,161.28);
 const html2=renderNutrition({inputs:[i],portions:2},{s:declare(i).profileId},{});assert.match(html2,/161 kcal/);assert.doesNotMatch(html2,/161\.28/);
});
test('invalid quantity/portions rejected; per-nutrient unknown and zero handling',()=>{
 for(const q of [-1,NaN,Infinity])assert.throws(()=>calc([row('linser',q)]));
 for(const n of [0,1.2,21])assert.throws(()=>calc([],{},n));
 assert.equal(calc([row('linser',0)]).total.kcal,0);
});
