import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {blank,serializeBackup} from '../src/storage.js';
import {emptyRoutines} from '../src/recurring.js';
import {dateOffset} from '../src/domain.js';
import {planWeek,constructWeekPlan,validateWeekPlan,suggestWeekSlot,commonWeekBasket} from '../src/week-planner.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/everyday-week-acceptance.json',import.meta.url)));
const start='2026-12-11';
export function syntheticFixture(){
 const state=blank();state.routines={...emptyRoutines(),anchor:start,people:{p:{name:'Synthetic'}},habits:{rice:{person:'p',item:'rice',quantity:100,weekdays:[4],slot:'morgen',from:start,until:start}}};
 const products=Object.fromEntries(Object.entries(fixture.products).map(([id,p])=>[id,{id,name:id,form:'synthetic',kind:'food',food:true,unit:'g',edibleGrams:true,quantityBasis:'synthetic-compatible-g'}]));state.custom=structuredClone(products);
 // Fixture eligibility is abstract; explicit synthetic chilled/usable storage, not real frozen chicken thawing.
 state.lots=fixture.lots.map(l=>({id:l.id,item:l.item,quantity:l.q,zone:'køl',acquired:dateOffset(start,l.availableDay),useBy:dateOffset(start,l.lastDay),unitPrice:null,litresPerUnit:0}));
 const context={version:'synthetic-oracle-v1',products,pack:item=>fixture.products[item]?{item,unit:'g',pack:fixture.products[item].pack,priceOre:fixture.products[item].priceOre,priceVerified:true,zone:'køl',useBy:dateOffset(start,90),litresPerUnit:0}:null,entries:Object.entries(fixture.recipes).map(([id,r])=>({id,baseId:id,technicalEligible:r.technical,metadata:{cuisines:[['D','E','F','G','H'].includes(id)?'last':id],equipment:[],techniques:['synthetic'],activeMinutes:5,elapsedMinutes:15,leadMinutes:0,mealTypes:['dinner'],ambitions:['simple']},materialize:portions=>({id,baseIdentity:id,portions,variant:'',sourceVersion:'synthetic-only',inputs:Object.entries(r.perServing).map(([item,q])=>({slotId:id+':'+item,componentId:'main',item,form:'synthetic',unit:'g',basis:'synthetic-compatible-g',quantity:q*portions})),need:Object.fromEntries(Object.entries(r.perServing).map(([item,q])=>[item,q*portions])),meatG:(r.perServing.chicken??0)*portions,nutrition:{kcal:null,protein:null,fat:null,availableCarbs:null,fiber:null}})}))};
 const request={version:1,start,revision:0,eligibleRecipeIds:context.entries.map(e=>e.id),approvals:Object.fromEntries(Object.entries(fixture.recipes).map(([id,r])=>[id,r.approved?'approved':'rejected'])),budgetOre:6000,meatG:{max:500},slots:fixture.slots.map((s,i)=>({id:s.id,portions:s.portions,date:dateOffset(start,s.day),...(i<3?{lockedId:s.recipe}:{hard:{cuisines:['last']}})}))};
 return {state,request,context};
}
test('joined four-slot/11-portion oracle: exact packs cash meat expiry terminal and fixed reservation once',()=>{
 const {state,request,context}=syntheticFixture(),before=JSON.stringify(state),result=planWeek(state,request,context);
 assert.equal(result.evaluated,3);assert.equal(result.exhaustive,true);assert.equal(result.pareto.length,1);
 const best=result.pareto[0];assert.deepEqual(best.plan.rows.map(r=>r.meal.id),['A','B','C','D']);assert.equal(best.portions,11);assert.equal(best.cashOre,6000);assert.equal(best.meatG,500);assert.equal(best.wasteG,100);
 assert.deepEqual(Object.fromEntries(best.basket.map(l=>[l.item,l.count])),{carrot:1,chicken:1,rice:1});
 const terminal={};best.terminal.forEach(l=>terminal[l.item]=(terminal[l.item]??0)+l.quantity);assert.deepEqual(terminal,{rice:200,chicken:200,carrot:140});assert.equal(best.allocations.filter(a=>a.demandId==='rice@'+start).reduce((n,a)=>n+a.quantity,0),100);
 assert.equal(result.rejections.filter(r=>r.errors.some(e=>e.key==='meat')).length,1);assert.equal(result.rejections.filter(r=>r.errors.some(e=>e.key==='budget')).length,1);assert.equal(JSON.stringify(state),before);assert.equal(result.globalOptimalityClaim,false);
});
test('independent validator rejects altered slots/input/packages, stale revision, held/unapproved and equipment',()=>{
 const {state,request,context}=syntheticFixture(),plan=constructWeekPlan(state,request,['A','B','C','D'],context);
 for(const mutate of[p=>p.rows[0].meal.inputs[0].quantity++,p=>p.rows[0].date=start,p=>p.rows[0].candidateId='H',p=>p.basket[0].count=0,p=>p.basket[0].pack++,p=>p.basket[0].priceOre=0,p=>p.revision++]){const changed=structuredClone(plan);mutate(changed);assert.equal(validateWeekPlan(state,request,changed,context).status,'infeasible');}
 assert.throws(()=>planWeek({...state,revision:1},request,context));
 const clone={...context,entries:context.entries.map(e=>({...e,metadata:{...e.metadata,equipment:['Missing stove']}}))};assert.equal(planWeek(state,request,clone).pareto.length,0);
});
test('unknown price, nutrition, time, storage and capacity never certify active hard requirements',()=>{
 const {state,request,context}=syntheticFixture();
 const unknownPrice={...context,pack:(item,d)=>({...context.pack(item,d),priceOre:null})};const a=planWeek(state,request,unknownPrice);assert.equal(a.pareto.length,0);assert.ok(a.unverified.some(r=>r.unknown.some(u=>u.key==='budget-price')));
 const n=planWeek(state,{...request,nutritionPerServing:{kcal:{min:1}}},context);assert.equal(n.pareto.length,0);assert.ok(n.unverified.some(r=>r.unknown.some(u=>u.key==='nutrition:kcal')));
 const t={...context,entries:context.entries.map(e=>({...e,metadata:{...e.metadata,activeMinutes:null}}))};const timeReq={...request,slots:request.slots.map(s=>({...s,hard:{...(s.hard??{}),maxActiveMinutes:10}}))};assert.ok(planWeek(state,timeReq,t).unverified.some(r=>r.unknown.some(u=>u.key==='preference:maxActiveMinutes')));
 const c={...context,pack:(item,d)=>({...context.pack(item,d),litresPerUnit:null})};assert.ok(planWeek({...state,capacity:{køl:100}},request,c).unverified.some(r=>r.unknown.some(u=>u.key==='capacity-unknown')));
});
test('manual nonfood and fixed purchases share max requirement, not additive duplicate; unknown stays unknown',()=>{
 const {state,request,context}=syntheticFixture();state.shopping.manual.rice={quantity:500,note:'synthetic',store:'',fulfilledBaseline:0};const plan=constructWeekPlan(state,request,['A','B','C','D'],context);assert.equal(plan.basket.find(l=>l.item==='rice').count,1);
 state.shopping.manual.rice.quantity=null;const v=validateWeekPlan(state,request,plan,context);assert.equal(v.status,'unverified');assert.ok(v.unknown.some(u=>u.key==='manual-quantity'));
});
test('hard constraints, away dates, no approval fallback, bounded search and deterministic results',()=>{
 const {state,request,context}=syntheticFixture();assert.throws(()=>planWeek(state,{...request,away:[request.slots[0].date]},context));
 const no={...request,approvals:{}};assert.equal(planWeek(state,no,context).evaluated,0);
 assert.equal(planWeek(state,{...request,maxEvaluations:1},context).exhaustive,false);
 assert.deepEqual(planWeek(state,request,context),planWeek(state,request,{...context,entries:[...context.entries].reverse()}));
 assert.throws(()=>planWeek(state,{...request,monTime:1},context));
});
test('marginal shared package cash is recalculated from selected slots, not ingredient sum',()=>{
 const {state,request,context}=syntheticFixture(),r=suggestWeekSlot(state,request,'slot4',{slot1:'A',slot2:'B',slot3:'C'},context);
 assert.equal(r.suggestions.find(s=>s.id==='D').marginalCashOre,0);assert.equal(r.suggestions.find(s=>s.id==='F').marginalCashOre,800);
 assert.equal(r.suggestions.find(s=>s.id==='F').validation.status,'infeasible');assert.ok(!r.suggestions.some(s=>['G','H'].includes(s.id)));
 const first=suggestWeekSlot(state,{...request,slots:[request.slots[0]]},'slot1',{},context);assert.equal(first.suggestions.find(s=>s.id==='A').baselineCashOre,0);
});
test('common basket is independently revalidated for distinct menus, costs, stock and budget',()=>{
 const {state,request,context}=syntheticFixture(),loose={...request,budgetOre:9000,meatG:{max:900}},plans=['D','F'].map(id=>constructWeekPlan(state,loose,['A','B','C',id],context));
 const shared=commonWeekBasket(state,loose,plans,context);assert.equal(shared.status,'feasible');assert.deepEqual(shared.validations.map(v=>v.cashOre),[6800,6800]);assert.equal(shared.distinctPlanKeys.length,2);
 assert.equal(commonWeekBasket(state,{...loose,budgetOre:6000},['D','E'].map(id=>constructWeekPlan(state,loose,['A','B','C',id],context)),context).status,'feasible');
 assert.throws(()=>commonWeekBasket(state,loose,[plans[0],plans[0]],context));
});
test('capacity includes arrival peak, future arrivals, fixed packaging and unknown densities',()=>{
 const {state,request,context}=syntheticFixture();state.capacity={køl:0.5};const bulky={...context,pack:(id,d)=>({...context.pack(id,d),litresPerUnit:0.01})};assert.equal(planWeek(state,request,bulky).pareto.length,0);
 state.capacity={køl:1};state.lots=state.lots.map(l=>({...l,litresPerUnit:0,fixedLitres:l.id==='v1'?1:0,volumeSource:'synthetic packaging'}));const unknown={...context,pack:(id,d)=>({...context.pack(id,d),litresPerUnit:null})};assert.ok(planWeek(state,request,unknown).unverified.length);
 const malformed={...context,pack:(id,d)=>({...context.pack(id,d),litresPerUnit:NaN})};assert.ok(planWeek(state,request,malformed).rejections.length);
});
test('unknown conversion is not verified waste or price, no silent use of expired/frozen/unconfirmed lots',()=>{
 const {state,request,context}=syntheticFixture(),withoutEdible={...context,products:Object.fromEntries(Object.entries(context.products).map(([id,p])=>[id,{...p,edibleGrams:false}]))};
 const result=planWeek(state,request,withoutEdible);assert.equal(result.pareto.length,0);assert.ok(result.alternatives.some(r=>r.status==='feasible'&&r.wasteG===null));
 const refPrices={...context,pack:(id,d)=>({...context.pack(id,d),priceVerified:false,priceOre:999999})};assert.ok(planWeek(state,request,refPrices).unverified.some(v=>v.unknown.some(u=>u.key==='budget-price')));
 state.shopping.unconfirmedLots=['r1'];const plan=constructWeekPlan(state,request,['A','B','C','D'],context),v=validateWeekPlan(state,request,plan,context);assert.ok(!v.allocations.some(a=>a.lotId==='r1'));assert.equal(v.wasteG,null);
 const frozen={...state,lots:state.lots.map(l=>({...l,zone:'frys'}))};const f=validateWeekPlan(frozen,request,constructWeekPlan(frozen,request,['A','B','C','D'],context),context);assert.ok(!f.allocations.some(a=>!a.lotId.startsWith('planned-buy:')));
});
test('soft preferences never relax or become time scores; unsafe numeric metadata is rejected',()=>{
 const {state,request,context}=syntheticFixture(),soft={...request,slots:request.slots.map(s=>({...s,soft:{maxActiveMinutes:0}}))};assert.deepEqual(planWeek(state,soft,context).pareto.map(r=>r.key),planWeek(state,request,context).pareto.map(r=>r.key));
 const bad={...context,entries:context.entries.map(e=>({...e,materialize:p=>({...e.materialize(p),meatG:NaN})}))};assert.equal(planWeek(state,request,bad).pareto.length,0);
 const unit={...context,pack:(id,d)=>({...context.pack(id,d),unit:'ml'})};assert.throws(()=>planWeek(state,request,unit));
});
test('a desired stock ingredient must survive fixed reservations, not merely exist before allocation',()=>{
 const {state,request,context}=syntheticFixture();state.routines.habits.rice.quantity=350;
 const q={...request,budgetOre:12000,meatG:{max:900},slots:request.slots.map((s,i)=>i===0?{...s,hard:{stockItems:['rice']}}:s)};
 assert.ok(planWeek(state,q,context).rejections.some(r=>r.errors.some(e=>e.key==='preference:reserved-stock-item')));
 const soft={...q,slots:q.slots.map((s,i)=>i===0?{...s,hard:{},soft:{stockItems:['rice']}}:s)},r=planWeek(state,soft,context);assert.ok(r.pareto[0].soft[0].blocked.includes('stockItems'));assert.ok(!r.pareto[0].soft[0].matched.includes('stockItems'));
});
test('unknown packages and target replenishment keep the full cash unknown, not a cheap incomplete basket',()=>{
 const {state,request,context}=syntheticFixture();state.routines.targets.rice={min:100,target:500,active:true};const unknown={...context,pack:(id,d)=>id==='rice'?null:context.pack(id,d)};
 const plan=constructWeekPlan(state,request,['A','B','C','D'],unknown),v=validateWeekPlan(state,request,plan,unknown);assert.equal(v.status,'unverified');assert.equal(v.cashOre,null);assert.ok(v.unknown.some(u=>u.key==='target-package-unknown'));assert.ok(v.unknown.some(u=>u.key==='budget-price'));
});
test('slot suggestions preserve original locks instead of quietly replacing them',()=>{
 const {state,request,context}=syntheticFixture();assert.deepEqual(suggestWeekSlot(state,request,'slot1',{},context).suggestions.map(s=>s.id),['A']);
 assert.throws(()=>suggestWeekSlot(state,request,'slot4',{slot1:'B'},context),/låst/);
});
test('per-slot nutrient and portion-specific metadata constraints are independent of weighted weekly average',()=>{
 const {state,request,context}=syntheticFixture();const q={...request,slots:request.slots.map((s,i)=>i===0?{...s,hard:{nutritionPerServing:{kcal:{min:1}}}}:s)};assert.ok(planWeek(state,q,context).unverified.some(r=>r.unknown.some(u=>u.key==='preference:nutritionPerServing')));
 const bounded={...context,entries:context.entries.map(e=>({...e,metadataFor:p=>({...e.metadata,activeMinutes:p*10})}))};const time={...request,slots:request.slots.map((s,i)=>i===0?{...s,hard:{maxActiveMinutes:15}}:s)};assert.equal(planWeek(state,time,bounded).evaluated,0);
 const changed={...request,slots:request.slots.map((s,i)=>i===3?{...s,portions:5}:s)},a=constructWeekPlan(state,request,['A','B','C','D'],context),b=constructWeekPlan(state,changed,['A','B','C','D'],context);assert.deepEqual(a.rows.slice(0,3),b.rows.slice(0,3));assert.equal(b.rows[3].meal.portions,5);
});
