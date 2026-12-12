import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {expand,fixture,evaluate,run} from './fixtures/family-benchmark/reference.mjs';
import {blank} from '../src/storage.js';
import {dateOffset} from '../src/domain.js';
import {planWeek,constructWeekPlan,validateWeekPlan} from '../src/week-planner.js';
const read=n=>JSON.parse(readFileSync(new URL('./fixtures/family-benchmark/'+n,import.meta.url)));
const families=read('INGREDIENT_FAMILIES.json'),templates=read('FAMILY_RECIPE_TEMPLATES.json').templates,profiles=['FLAVOR_PROFILE_PILOT.json','FLAVOR_PROFILE_BATCH_B.json','FLAVOR_PROFILE_BATCH_C.json'].flatMap(n=>read(n).profiles);
test('pinned original30 family reference checks and all source blobs actually execute',()=>{
 const manifest=read('manifest.json');for(const [file,sha]of Object.entries(manifest.files)){const bytes=Buffer.from(readFileSync(new URL('./fixtures/family-benchmark/'+file,import.meta.url),'utf8').replace(/\r\n/g,'\n'));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha);}
 const result=run(families,templates,profiles);assert.equal(result.tests,30);assert.equal(result.enumerated,216);assert.equal(result.best.wasteGrams,0);assert.equal(result.best.cashCents,0);assert.equal(result.fixedFirstBaseline.wasteGrams,590);assert.equal(result.fixedFirstBaseline.cashCents,3100);
});
test('actual planner/independent validator matches all216 synthetic reference combinations without promoting held families',()=>{
 const fx=fixture(),variants=templates.map(t=>expand(t,families.families,profiles)),state=blank(),start='2026-12-11';
 const products={};for(const l of fx.stock)products[l.item]={id:l.item,name:l.item,unit:l.unit,form:'synthetic-compatible',food:true,kind:'food',edibleGrams:l.unit==='g'};for(const [id,p]of Object.entries(fx.packs))products[id]={id,name:id,unit:p.unit,form:'synthetic-compatible',food:true,kind:'food',edibleGrams:p.unit==='g'};state.custom=structuredClone(products);
 state.lots=fx.stock.map(l=>({id:l.id,item:l.item,quantity:l.quantity,zone:'skab',acquired:start,useBy:dateOffset(start,l.lastDay),litresPerUnit:0,unitPrice:null}));
 const entries=variants.flatMap((list,group)=>list.map((v,index)=>({id:'fixture'+group+'-'+String(index).padStart(2,'0'),baseId:'fixture'+group,technicalEligible:true,metadata:{cuisines:['fixture'+group],equipment:[],techniques:[],activeMinutes:0,elapsedMinutes:0,leadMinutes:0,mealTypes:['dinner']},materialize:portions=>{
  const inputs=v.inputs.map(i=>({slotId:i.slot,componentId:'main',item:i.item,form:'synthetic-compatible',unit:i.unit,basis:'synthetic-only',quantity:i.amount*portions/2})),need={};inputs.forEach(i=>need[i.item]=(need[i.item]??0)+i.quantity);return {id:'fixture'+group+'-'+index,baseIdentity:'fixture'+group,portions,inputs,need,meatG:0,nutrition:{kcal:null,protein:null,fat:null,availableCarbs:null,fiber:null}};
 }})));
 const context={version:'synthetic-family-216-v1',products,entries,pack:id=>fx.packs[id]?{item:id,unit:fx.packs[id].unit,pack:fx.packs[id].quantity,priceOre:fx.packs[id].cents,priceVerified:true,zone:'skab',useBy:dateOffset(start,fx.packs[id].lastDay),litresPerUnit:0}:null};
 const request={version:1,start,revision:0,eligibleRecipeIds:entries.map(e=>e.id),approvals:{fixture0:'approved',fixture1:'approved'},slots:fx.days.map((d,i)=>({id:'s'+i,portions:2,date:dateOffset(start,d),hard:{cuisines:['fixture'+i]}}))};
 const result=planWeek(state,request,context);assert.equal(result.evaluated,216);assert.equal(result.exhaustive,true);assert.equal(result.pareto[0].wasteG,0);assert.equal(result.pareto[0].cashOre,0);
 for(let a=0;a<36;a++)for(let b=0;b<6;b++){const expected=evaluate([variants[0][a],variants[1][b]],fx),actual=validateWeekPlan(state,request,constructWeekPlan(state,request,['fixture0-'+String(a).padStart(2,'0'),'fixture1-'+String(b).padStart(2,'0')],context),context);assert.equal(actual.status,'feasible');assert.equal(actual.cashOre,expected.cash);assert.equal(actual.wasteG,expected.waste.g??0);}
 // Best remaining grams and volume are reported separately, never all counted as waste.
 const best=result.pareto[0],terminal={g:0,ml:0};best.terminal.forEach(l=>terminal[l.unit]+=l.quantity);assert.deepEqual(terminal,{g:15,ml:20});
});
