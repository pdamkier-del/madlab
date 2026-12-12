import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,parseBackup,serializeBackup} from '../src/storage.js';
import {applyCommand,householdDish} from '../src/household.js';
import {catalog} from '../src/data.js';
import {dish} from '../src/domain.js';
import {householdApprovals,privateRecipes} from '../src/private-recipes.js';
const item=Object.keys(dish('rigatoni').need)[0],date='2026-12-12';
const input=(name='Synthetic private dinner',amount=100)=>JSON.stringify({version:1,recipes:[{name,basePortions:2,ingredients:[{item,amount,unit:catalog[item].unit,form:catalog[item].form}],steps:['Synthetic ordinary preparation.'],equipment:[]}]});
const cmd=(state,id,kind,payload)=>({id,kind,date,expectedRevision:state.revision,payload});
function saved(){let s=blank();s=applyCommand(s,cmd(s,'save1','recipe-save',{input:input(),expectedVersion:0}));return s;}
test('055 recipe save is strict, read-only toward stock/plan/history, versioned and idempotent',()=>{
 const original=blank(),c=cmd(original,'save1','recipe-save',{input:input(),expectedVersion:0}),s=applyCommand(original,c);assert.equal(original.recipeBook,undefined);assert.equal(s.revision,1);assert.deepEqual(s.lots,original.lots);assert.deepEqual(s.plan,original.plan);assert.deepEqual(s.history,original.history);assert.equal(s.recipeBook.recipes['private-save1-0'].version,1);assert.equal(householdApprovals(s)['private-save1-0'],'pending');assert.equal(privateRecipes(s)[0].technicalEligible,false);assert.deepEqual(applyCommand(s,c),s);assert.deepEqual(parseBackup(serializeBackup(s)),s);
 assert.throws(()=>applyCommand(s,{...c,payload:{...c.payload,input:input('Changed')}}));assert.throws(()=>applyCommand(s,cmd(s,'foreign','recipe-save',{input:input(),expectedVersion:0,technicalEligible:true})));
});
test('055 private inputs must be matched, known quantities and units; unknown field/duplicate import is atomic',()=>{
 const s=saved(),before=JSON.stringify(s);for(const raw of [input(),input('Other',null),JSON.stringify({version:1,recipes:[{name:'Unknown',basePortions:2,ingredients:[{item:null,name:'Unknown',amount:1,unit:'g'}],steps:['Synthetic']}]}),JSON.stringify({version:1,recipes:[{name:'Bad',basePortions:2,ingredients:[{item,amount:1,unit:'stk'}],steps:['Synthetic'],technicalEligible:true}]})])assert.throws(()=>applyCommand(s,cmd(s,'bad','recipe-save',{input:raw,expectedVersion:0})));
 assert.equal(JSON.stringify(s),before);
});
test('055 public/held recipe approval never changes technical eligibility or auto-selects a meal',()=>{
 let s=saved();s=applyCommand(s,cmd(s,'approve','recipe-approval',{id:'rigatoni',status:'approved'}));assert.equal(householdApprovals(s).rigatoni,'approved');assert.equal(s.plan,null);assert.throws(()=>applyCommand(s,cmd(s,'unknown','recipe-approval',{id:'not-a-recipe',status:'approved'})));
 assert.throws(()=>applyCommand(s,cmd(s,'inject','recipe-save',{id:'rigatoni',expectedVersion:1,input:input()})));
});
test('055 manually selected own recipe requires current version, shared approval and acknowledgement',()=>{
 let s=saved();const slot={id:'private-save1-0',instanceId:'meal1',portions:3,recipeVersion:1};for(const payload of [{slots:[slot]},{slots:[slot],manualRecipeAcknowledged:true}])assert.throws(()=>applyCommand(s,cmd(s,'plan','plan-confirm',payload)));
 s=applyCommand(s,cmd(s,'approval','recipe-approval',{id:slot.id,status:'approved'}));assert.throws(()=>applyCommand(s,cmd(s,'badVersion','plan-confirm',{slots:[{...slot,recipeVersion:2}],manualRecipeAcknowledged:true})));
 s=applyCommand(s,cmd(s,'plan','plan-confirm',{slots:[slot],manualRecipeAcknowledged:true}));assert.equal(s.plan.meals[0].need[item],150);assert.equal(s.plan.meals[0].classification,'private-unreviewed');assert.deepEqual(parseBackup(serializeBackup(s)),s);
});
test('055 edits/archive preserve pinned meal and historical versions through refresh, cook and undo',()=>{
 let s=saved();const id='private-save1-0';s=applyCommand(s,cmd(s,'approval','recipe-approval',{id,status:'approved'}));s=applyCommand(s,cmd(s,'plan','plan-confirm',{slots:[{id,instanceId:'meal1',portions:2,recipeVersion:1}],manualRecipeAcknowledged:true}));const pinned=structuredClone(s.plan.meals[0]);
 s=applyCommand(s,cmd(s,'edit','recipe-save',{id,expectedVersion:1,input:input('Changed recipe',200)}));assert.deepEqual(s.plan.meals[0],pinned);assert.equal(householdApprovals(s)[id],'pending');assert.equal(householdDish(s,id,2).need[item],200);assert.equal(householdDish(s,id,2,'','private-recipes-v1:1').need[item],100);
 s=applyCommand(s,cmd(s,'archive','recipe-archive',{id,expectedVersion:2,archived:true}));assert.deepEqual(s.plan.meals[0],pinned);
 s=applyCommand(s,cmd(s,'lot','lot-set',{lot:{id:'lot1',item,quantity:100,zone:'skab',acquired:date,useBy:'',unitPrice:null,litresPerUnit:null}}));assert.deepEqual(s.plan.meals[0],pinned);
 assert.throws(()=>applyCommand(s,cmd(s,'badcook','cook',{instanceId:'meal1',portions:2,actual:{[item]:100},leftover:null})));
 const c=cmd(s,'cook','cook',{instanceId:'meal1',portions:2,actual:{[item]:100},leftover:null,basisConfirmed:true});s=applyCommand(s,c);assert.equal(s.lots.length,0);assert.deepEqual(s.history[0].meal,pinned);assert.deepEqual(applyCommand(s,c),s);s=applyCommand(s,cmd(s,'undo','undo-cook',{eventId:'cook'}));assert.equal(s.lots[0].quantity,100);assert.deepEqual(s.plan.meals[0],pinned);assert.deepEqual(parseBackup(serializeBackup(s)),s);
});
test('055 concurrent version/revision conflicts and tampered backups fail without mutation',()=>{
 let s=saved(),other=cmd(s,'edit2','recipe-save',{id:'private-save1-0',expectedVersion:1,input:input('Other')}),first=cmd(s,'edit1','recipe-save',{id:'private-save1-0',expectedVersion:1,input:input('First')});s=applyCommand(s,first);const before=JSON.stringify(s);assert.throws(()=>applyCommand(s,other));assert.throws(()=>applyCommand(s,{...other,expectedRevision:s.revision}));assert.equal(JSON.stringify(s),before);
 for(const mutate of [s=>s.recipeBook.recipes['private-save1-0'].versions[0].draft.technicalEligible=true,s=>s.recipeBook.recipes['private-save1-0'].version++,s=>s.recipeBook.approvals['private-save1-0'].revision=999]){const bad=structuredClone(s);mutate(bad);assert.throws(()=>parseBackup(JSON.stringify(bad)));}
});
