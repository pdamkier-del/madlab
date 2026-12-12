import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {blank,serializeBackup,parseBackup} from '../src/storage.js';
import {dish,dateOffset} from '../src/domain.js';
import {applyCommand} from '../src/household.js';
import {runtimePlanningContext} from '../src/week-planning-adapter.js';
import {planWeek,constructWeekPlan,validateWeekPlan,readyWeekSlots,commonWeekBasket} from '../src/week-planner.js';
const start='2026-12-11';
function tradeoff(){
 const state=blank(),products=Object.fromEntries(['a','b','c'].map(id=>[id,{id,name:id,form:'synthetic',unit:'g',food:true,kind:'food',edibleGrams:true}]));state.custom=products;
 state.lots=[{id:'early',item:'a',quantity:100,zone:'skab',acquired:start,useBy:start,litresPerUnit:0},{id:'durable',item:'b',quantity:150,zone:'skab',acquired:start,useBy:dateOffset(start,90),litresPerUnit:0}];
 const needs={A:{a:100,c:1},B:{b:100},C:{b:50,c:1}};
 const context={version:'synthetic-pareto',products,pack:id=>id==='c'?{item:id,pack:1,unit:'g',priceOre:1000,priceVerified:true,zone:'skab',useBy:dateOffset(start,90),litresPerUnit:0}:null,entries:Object.entries(needs).map(([id,need])=>({id,baseId:id,technicalEligible:true,metadata:{cuisines:[id],equipment:[],techniques:[],activeMinutes:id==='A'?100:1,elapsedMinutes:100,leadMinutes:0,mealTypes:['dinner']},materialize:portions=>({id,baseIdentity:id,portions,variant:'',inputs:Object.entries(need).map(([item,q])=>({slotId:item,componentId:'main',item,form:'synthetic',unit:'g',basis:'synthetic',quantity:q*portions})),need:Object.fromEntries(Object.entries(need).map(([k,q])=>[k,q*portions])),meatG:0,nutrition:{kcal:0,protein:0,fat:0,availableCarbs:0,fiber:0}})}))};
 const request={version:1,start,revision:0,eligibleRecipeIds:['A','B','C'],approvals:{A:'approved',B:'approved',C:'approved'},slots:[{id:'one',portions:1}]};return {state,request,context};
}
test('true tiny Pareto tradeoff preserves cheap/high-waste and expensive/no-waste without time score',()=>{
 const {state,request,context}=tradeoff(),r=planWeek(state,request,context);assert.deepEqual(r.pareto.map(x=>[x.rows[0].meal.id,x.wasteG,x.cashOre]),[['A',0,1000],['B',100,0]]);assert.ok(r.alternatives.some(p=>p.rows[0].meal.id==='C'));
 const limited={...request,slots:[{id:'one',portions:1,hard:{maxActiveMinutes:10}}]};assert.deepEqual(planWeek(state,limited,context).pareto.map(p=>p.rows[0].meal.id),['B']);
});
test('40-candidate bounded benchmark measures real runtime, respects node/evaluation caps and no optimum claim',{timeout:30000},()=>{
 const {state,request,context}=tradeoff(),base=context.entries[1];const entries=Array.from({length:40},(_,i)=>{const id='R'+String(i).padStart(2,'0');return {...base,id,baseId:id,materialize:p=>({...base.materialize(p),id,baseIdentity:id})};});
 const q={...request,eligibleRecipeIds:entries.map(e=>e.id),approvals:Object.fromEntries(entries.map(e=>[e.id,'approved'])),slots:Array.from({length:4},(_,i)=>({id:'s'+i,portions:i+1})),maxEvaluations:1000};
 const before=JSON.stringify(state),t=performance.now(),r=planWeek(state,q,{...context,entries}),ms=performance.now()-t;
 assert.equal(r.evaluated,1000);assert.ok(r.search.counts.visitedNodes<=20000);assert.equal(r.exhaustive,false);assert.equal(r.globalOptimalityClaim,false);assert.equal(JSON.stringify(state),before);console.log(JSON.stringify({benchmark:'40synthetic-candidates-4slots',evaluated:r.evaluated,visitedNodes:r.search.counts.visitedNodes,elapsedMs:Math.round(ms)}));
});
test('runtime adapter excludes held corpus, uses stable base approval for variants and remains read-only',()=>{
 const state=blank(),context=runtimePlanningContext(state),ids=context.entries.map(e=>e.id);assert.equal(new Set(context.entries.map(e=>e.baseId)).size,9);assert.ok(!ids.includes('draft-gochujang-bowl'));
 const q={version:1,start,revision:0,eligibleRecipeIds:['rigatoni--tomat'],approvals:{rigatoni:'approved'},slots:[{id:'s',portions:2}]};assert.equal(planWeek(state,q).evaluated,1);
 const held={...q,eligibleRecipeIds:['draft-gochujang-bowl'],approvals:{'draft-gochujang-bowl':'approved'}};const r=planWeek(state,held);assert.equal(r.evaluated,0);assert.equal(r.excluded[0].reason,'not-in-trusted-recipe-context');
});
test('accepted runtime candidate converts to existing atomic plan command with identical materialized inputs',()=>{
 let state=blank();state.equipment=['Ovn','Pande','Komfur','Stegetermometer'];const id='ml-beef-patties',meal=dish(id,3);
 state.lots=Object.entries(meal.need).map(([item,quantity],i)=>({id:'l'+i,item,quantity,zone:'køl',acquired:start,useBy:dateOffset(start,6),litresPerUnit:0,unitPrice:null}));const before=serializeBackup(state);
 const q={version:1,start,revision:0,eligibleRecipeIds:[id],approvals:{[id]:'approved'},slots:[{id:'reviewed-meal',portions:3}]},c=runtimePlanningContext(state),p=constructWeekPlan(state,q,[id],c),v=validateWeekPlan(state,q,p,c);assert.equal(v.status,'feasible');assert.equal(v.nutritionPerServing.kcal,null);assert.equal(serializeBackup(state),before);
 const slots=readyWeekSlots(state,q,p,c);state=applyCommand(state,{id:'confirmed-week',kind:'plan-confirm',date:start,expectedRevision:0,payload:{slots}});assert.deepEqual(state.plan.meals[0].inputs,p.rows[0].meal.inputs);assert.deepEqual(state.lots,parseBackup(before).lots);assert.deepEqual(parseBackup(serializeBackup(state)),state);
 assert.throws(()=>readyWeekSlots(state,q,p,c));
});
test('individually affordable alternatives cannot certify an over-budget common basket',()=>{
 const {state,request,context}=tradeoff();state.lots=[];context.products.d={...context.products.c,id:'d',name:'d'};state.custom=context.products;
 const entries=context.entries.slice(0,2).map((e,i)=>({...e,materialize:p=>({id:e.id,baseIdentity:e.id,portions:p,variant:'',inputs:[{slotId:'x',componentId:'main',item:i?'d':'c',form:'synthetic',unit:'g',basis:'synthetic',quantity:p}],need:{[i?'d':'c']:p},meatG:0,nutrition:{kcal:0,protein:0,fat:0,availableCarbs:0,fiber:0}})}));
 const c={...context,entries,pack:id=>['c','d'].includes(id)?{item:id,pack:1,unit:'g',priceOre:1000,priceVerified:true,zone:'skab',useBy:dateOffset(start,90),litresPerUnit:0}:null},q={...request,eligibleRecipeIds:['A','B'],budgetOre:1000};
 const plans=['A','B'].map(id=>constructWeekPlan(state,q,[id],c));assert.ok(plans.every(p=>validateWeekPlan(state,q,p,c).status==='feasible'));const shared=commonWeekBasket(state,q,plans,c);assert.equal(shared.status,'infeasible');assert.ok(shared.validations.every(v=>v.errors.some(e=>e.key==='budget')));
});
test('legacy prices with fractional cents are not rounded into verified hard-budget facts',()=>{
 const state=blank();state.offers=[{item:'pasta',price:12.345,pack:500,store:'synthetic',from:start,to:dateOffset(start,2),member:false}];const p=runtimePlanningContext(state).pack('pasta',start);assert.equal(p.priceOre,null);assert.equal(p.priceVerified,false);
});
