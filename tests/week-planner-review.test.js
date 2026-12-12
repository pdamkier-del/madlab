import test from 'node:test';
import assert from 'node:assert/strict';
import {blank} from '../src/storage.js';
import {dateOffset} from '../src/domain.js';
import {planningRequest} from '../src/week-planning-contract.js';
import {searchWeekCandidates} from '../src/week-candidate-search.js';
import {planWeek,suggestWeekSlot} from '../src/week-planner.js';

const start='2026-12-12';
function fixture(){
 const state=blank(),products=Object.fromEntries(['alpha','beta'].map(id=>[id,{id,name:id,form:'synthetic',unit:'g',food:true,kind:'food',edibleGrams:true}]));state.custom=structuredClone(products);
 const context={version:'053-review-synthetic',products,pack:item=>({item,pack:100,unit:'g',priceOre:1000,priceVerified:true,zone:'skab',useBy:dateOffset(start,30),litresPerUnit:0}),entries:['A','B'].map((id,i)=>({id,baseId:id,technicalEligible:true,metadata:{equipment:[],cuisines:[],techniques:[]},materialize:portions=>({id,baseIdentity:id,portions,variant:'',inputs:[{slotId:'main',componentId:'main',item:i?'beta':'alpha',form:'synthetic',unit:'g',basis:'synthetic',quantity:100*portions}],need:{[i?'beta':'alpha']:100*portions},meatG:0,nutrition:{kcal:0,protein:0,fat:0,availableCarbs:0,fiber:0}})}))};
 const request={version:1,start,revision:0,eligibleRecipeIds:['A','B'],approvals:{A:'approved',B:'approved'},slots:[{id:'one',portions:1}]};
 return {state,request,context};
}

test('review053: actual planWeek preserves fractional edible expiry through validation, search and Pareto',()=>{
 for(const rest of [0.5,12.345678,0.000001]){
  const {state,request,context}=fixture();state.lots=[{id:'expiring',item:'alpha',quantity:100+rest,zone:'skab',acquired:start,useBy:start,litresPerUnit:0}];
  const before=JSON.stringify({state,request}),r=planWeek(state,request,context),best=r.pareto[0];
  assert.equal(best.plan.rows[0].candidateId,'A');assert.equal(best.wasteG,rest);assert.equal(best.projectedExpiry[0].quantity,rest);
  assert.equal(r.search.ranked[0].wasteG,rest);assert.equal(r.search.ranked[0].cashOre,0);assert.equal(JSON.stringify({state,request}),before);
 }
 const {state,request,context}=fixture();state.lots=[100.1,0.2].map((quantity,i)=>({id:'fraction'+i,item:'alpha',quantity,zone:'skab',acquired:start,useBy:start,litresPerUnit:0}));
 assert.equal(planWeek(state,request,context).pareto[0].wasteG,0.3);
});

test('review053: decimal waste never relaxes integer ore or quantity precision guards',()=>{
 const slots=[{id:'s',portions:1,options:[{id:'A',baseId:'A',technicalEligible:true,householdApproved:true}]}];
 assert.equal(searchWeekCandidates(slots,()=>({status:'feasible',cashOre:100,wasteG:12.345678})).ranked[0].wasteG,12.345678);
 for(const wasteG of [-1,NaN,Infinity,0.0000001,Number.MAX_SAFE_INTEGER])assert.throws(()=>searchWeekCandidates(slots,()=>({status:'feasible',cashOre:100,wasteG})));
 assert.throws(()=>searchWeekCandidates(slots,()=>({status:'feasible',cashOre:0.5,wasteG:0.5})));
});

test('review053: one microgram difference remains meaningful to search and Pareto ordering',()=>{
 const {state,request,context}=fixture();state.lots=[{id:'early',item:'alpha',quantity:100.5,zone:'skab',acquired:start,useBy:start,litresPerUnit:0}];
 context.entries=context.entries.map((e,i)=>({...e,materialize:portions=>({id:e.id,baseIdentity:e.id,portions,variant:'',inputs:[{slotId:'main',componentId:'main',item:'alpha',form:'synthetic',unit:'g',basis:'synthetic',quantity:i?100.000001:100}],need:{alpha:i?100.000001:100},meatG:0,nutrition:{kcal:0,protein:0,fat:0,availableCarbs:0,fiber:0}})}));
 const r=planWeek(state,request,context);assert.deepEqual(r.search.ranked.map(s=>[s.plan[0].id,s.wasteG]),[['B',0.499999],['A',0.5]]);assert.deepEqual(r.pareto.map(s=>s.plan.rows[0].candidateId),['B']);
});

test('review053: omitted selected map still includes other locks in baseline, portions, dates, budget and distinct bases',()=>{
 const {state,request,context}=fixture();request.budgetOre=2500;request.slots=[{id:'locked',portions:2,date:dateOffset(start,2),lockedId:'A'},{id:'target',portions:1,date:start}];
 const before=JSON.stringify({state,request}),r=suggestWeekSlot(state,request,'target',{},context),b=r.suggestions.find(s=>s.id==='B');
 assert.deepEqual(b.plan.rows.map(row=>[row.slotId,row.candidateId,row.meal.portions,row.date]),[['locked','A',2,dateOffset(start,2)],['target','B',1,start]]);
 assert.equal(b.baselineCashOre,2000);assert.equal(b.marginalCashOre,1000);assert.equal(b.validation.cashOre,3000);assert.equal(b.validation.status,'infeasible');assert.ok(b.validation.errors.some(e=>e.key==='budget'));
 assert.ok(r.suggestions.find(s=>s.id==='A').validation.errors.some(e=>e.key==='distinct-base'));
 assert.deepEqual(suggestWeekSlot(state,request,'target',{locked:'A'},context),r);
 assert.throws(()=>suggestWeekSlot(state,request,'target',{locked:'B'},context),/låst/);
 assert.equal(JSON.stringify({state,request}),before);
});

test('review053: locked baseline must remain approved and feasible before quoting marginal cash',()=>{
 const {state,request,context}=fixture();request.slots=[{id:'locked',portions:1,lockedId:'A'},{id:'target',portions:1}];request.approvals.A='pending';
 const r=suggestWeekSlot(state,request,'target',{},context);assert.ok(r.suggestions.length);
 for(const s of r.suggestions){assert.equal(s.validation.status,'infeasible');assert.equal(s.baselineCashOre,null);assert.equal(s.marginalCashOre,null);}
});

test('review053: automatic non-target locks reserve original stock before another recipe shares it',()=>{
 const {state,request,context}=fixture();state.lots=[{id:'original',item:'alpha',quantity:200,zone:'skab',acquired:start,useBy:dateOffset(start,6),litresPerUnit:0}];
 context.entries[1]={...context.entries[1],materialize:portions=>({...context.entries[0].materialize(portions),id:'B',baseIdentity:'B'})};
 request.slots=[{id:'locked',portions:2,lockedId:'A'},{id:'next',portions:1}];request.budgetOre=500;
 const b=suggestWeekSlot(state,request,'next',{},context).suggestions.find(s=>s.id==='B');
 assert.equal(b.baselineCashOre,0);assert.equal(b.marginalCashOre,1000);assert.equal(b.validation.status,'infeasible');assert.ok(b.validation.errors.some(e=>e.key==='budget'));
 assert.equal(b.validation.allocations.filter(a=>a.lotId==='original').reduce((n,a)=>n+a.quantity,0),200);assert.equal(b.plan.basket[0].count,1);
});

test('review053: explicit dates are reserved before flexible slots, in either order and around away days',()=>{
 const {state,request,context}=fixture(),fixed={id:'fixed',portions:2,date:dateOffset(start,1),lockedId:'A'},flex={id:'flex',portions:1,lockedId:'B'};
 for(const slots of [[fixed,flex],[flex,fixed]])for(const away of [[],[start]]){
  const q={...request,slots,away},before=JSON.stringify(q),r=planWeek(state,q,context);assert.equal(r.pareto.length,1);
  const dates=Object.fromEntries(r.pareto[0].plan.rows.map(row=>[row.slotId,row.date]));assert.deepEqual(dates,{fixed:dateOffset(start,1),flex:away.length?dateOffset(start,2):start});assert.equal(JSON.stringify(q),before);
 }
 for(const q of [{...request,slots:[fixed,{...flex,date:fixed.date}]},{...request,slots:[fixed,flex],away:[fixed.date]},{...request,slots:[{...fixed,date:dateOffset(start,7)},flex]}])assert.throws(()=>planningRequest(state,q));
 const q={...request,slots:[fixed,flex],away:[0,2,3,4,5,6].map(n=>dateOffset(start,n))};assert.throws(()=>planningRequest(state,q));
});

test('review053: empty dinner baseline uses the same unknown/depleted and capacity validation',()=>{
 const {state,request,context}=fixture();state.shopping.statuses.alpha='Løbet tør';
 const r=suggestWeekSlot(state,request,'one',{},context);assert.ok(r.suggestions.length);for(const s of r.suggestions){assert.equal(s.baselineCashOre,null);assert.equal(s.marginalCashOre,null);}
 delete state.shopping.statuses.alpha;state.capacity={skab:0};state.lots=[{id:'bulky',item:'alpha',quantity:1,zone:'skab',acquired:start,useBy:dateOffset(start,30),litresPerUnit:1}];
 for(const s of suggestWeekSlot(state,request,'one',{},context).suggestions){assert.equal(s.baselineCashOre,null);assert.equal(s.marginalCashOre,null);}
});
