import test from 'node:test';
import assert from 'node:assert/strict';
import {searchWeekCandidates} from '../src/week-candidate-search.js';
import {parseRecipeDrafts,prepareRecipeImport,eligibleRecipeIds,setRecipeApproval,seasonPreference} from '../src/recipe-household-helpers.js';

test('independent cartesian oracle: 200 bounded candidate sets, gates, locks, metrics and stable top7',()=>{
 let seed=20261211;const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 for(let c=0;c<200;c++){
  const distinctBase=!!rnd(2),slots=Array.from({length:1+rnd(4)},(_,s)=>({id:'s'+s,portions:1+rnd(5),options:Array.from({length:1+rnd(4)},(_,j)=>({id:'r'+j,baseId:'base'+Math.floor(j/2),technicalEligible:[true,false,null][rnd(3)],householdApproved:[true,false,null][rnd(3)]}))}));
  if(c%3===0)slots[0].lockedId=slots[0].options[rnd(slots[0].options.length)].id;
  const evaluator=p=>{const sum=p.reduce((n,r,i)=>n+(Number(r.id.slice(1))+1)*(i+1),0);return {status:sum%7===0?'infeasible':sum%5===0?'unverified':'feasible',cashOre:sum%4===0?null:sum*101,wasteG:sum%6===0?null:sum%3};};
  const all=slots.reduce((plans,s)=>plans.flatMap(p=>s.options.map(o=>[...p,{slotId:s.id,portions:s.portions,...o}])),[[]]);
  const valid=all.filter(p=>p.every((r,i)=>r.technicalEligible===true&&r.householdApproved===true&&(!slots[i].lockedId||r.id===slots[i].lockedId))&&(!distinctBase||new Set(p.map(r=>r.baseId)).size===p.length));
  const results=valid.map(p=>({p,...evaluator(p),key:JSON.stringify(p.map(r=>r.id))}));
  const ranked=results.filter(r=>r.status==='feasible'&&r.cashOre!==null&&r.wasteG!==null).sort((a,b)=>a.wasteG-b.wasteG||a.cashOre-b.cashOre||(a.key<b.key?-1:a.key>b.key?1:0)).slice(0,7);
  const actual=searchWeekCandidates(slots,evaluator,{distinctBase,limit:7,maxEvaluations:2000});
  assert.equal(actual.counts.evaluated,valid.length);assert.equal(actual.exhaustive,true);assert.deepEqual(actual.ranked.map(r=>r.key),ranked.map(r=>r.key));
  for(const status of ['feasible','infeasible','unverified'])assert.equal(actual.counts[status],results.filter(r=>r.status===status).length);
  assert.equal(actual.counts.unranked,results.filter(r=>r.status==='feasible'&&(r.cashOre===null||r.wasteG===null)).length);
 }
});

test('independent household helper adversarial inputs and no side effects',()=>{
 const catalog={rice:{name:'Ris',kind:'food',form:'tør',unit:'g',quantityBasis:'mass_basis_unverified'},soap:{name:'Sæbe',kind:'nonfood',form:'fast',unit:'g'}},recipe={name:'Ａ',basePortions:2,ingredients:[{item:'rice',amount:150,unit:'g'}],steps:['Kog efter pakken.']};
 const wrap=rs=>JSON.stringify({version:1,recipes:rs}),before=JSON.stringify(catalog);
 const duplicate=parseRecipeDrafts(wrap([recipe,{...recipe,name:'a'}]),catalog);assert.equal(duplicate.canSave,false);assert.ok(duplicate.drafts.every(d=>d.issues.includes('duplicate-name')));
 const parsed=parseRecipeDrafts(wrap([recipe]),catalog);assert.equal(parsed.drafts[0].ingredients[0].basis,'mass_basis_unverified');assert.equal(parsed.drafts[0].technicalEligible,false);assert.equal(parsed.drafts[0].approval,'pending');
 assert.throws(()=>prepareRecipeImport(wrap([recipe]),catalog,[{name:'a'}],true));
 for(const ingredient of [{item:'soap',amount:1,unit:'g'},{item:'rice',amount:150,unit:'ml'},{item:'rice',amount:150,unit:'g',basis:'edible-g'},{item:'__proto__',amount:1,unit:'g'}])assert.throws(()=>parseRecipeDrafts(wrap([{...recipe,ingredients:[ingredient]}]),catalog));
 for(const fields of [{technicalEligible:true},{approval:'approved'},{id:'r1'},{unknown:'x'}])assert.throws(()=>parseRecipeDrafts(wrap([{...recipe,...fields}]),catalog));
 const unknown=parseRecipeDrafts(wrap([{...recipe,ingredients:[{item:null,name:'Ukendt',amount:null,unit:'g'}]}]),catalog);assert.equal(unknown.canSave,false);assert.throws(()=>prepareRecipeImport(wrap([{...recipe,ingredients:[{item:null,name:'Ukendt',amount:null,unit:'g'}]}]),catalog,[],true));
 assert.equal(JSON.stringify(catalog),before);assert.deepEqual(eligibleRecipeIds(['safe'],{unsafe:'approved',safe:'pending'}),[]);assert.throws(()=>setRecipeApproval({},'__proto__','approved',['__proto__']));
 assert.equal(seasonPreference(['vinter'],'2027-01-01',true).eligible,true);assert.equal(seasonPreference(['helaar'],'2026-06-01',true).eligible,true);assert.equal(seasonPreference([],'2026-06-01',false).eligible,true);assert.equal(seasonPreference([],'2026-06-01',true).eligible,false);
});
