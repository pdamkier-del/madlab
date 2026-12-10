import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,parseBackup} from '../src/storage.js';
import {applyCommand,activeMeals} from '../src/household.js';
import {take,eligible} from '../src/domain.js';
import {applyInventoryEvent,simulateInventory,volumeAt,micros} from '../src/inventory.js';
const day='2026-12-09';
const lot=(id,q=1,extra={})=>({id,item:'pasta',quantity:q,zone:'køl',acquired:day,useBy:'',unitPrice:2,litresPerUnit:1,...extra});
const fixture=(lots=[],extra={})=>({...blank(),lots,...extra});
const event=(id,kind,payload,sequence=0)=>({id,date:day,sequence,kind,payload});
const command=(s,id,kind,payload)=>({id,date:day,kind,payload,expectedRevision:s.revision});
test('micro quantities conserve decimal stock and reject negative, excessive precision and duplicate allocation',()=>{
 const original=fixture([lot('a',.3)]);let next=applyInventoryEvent(original,event('one','consume',{allocations:[{id:'a',quantity:.1,unit:'g'}]}));
 next=applyInventoryEvent(next,event('two','consume',{allocations:[{id:'a',quantity:.2,unit:'g'}]}));assert.equal(next.lots.length,0);assert.equal(original.lots[0].quantity,.3);
 assert.throws(()=>micros(.1234567),/seks decimaler/);assert.throws(()=>micros(-1));
 assert.throws(()=>applyInventoryEvent(original,event('bad','consume',{allocations:[{id:'a',quantity:.1},{id:'a',quantity:.1}]})),/dobbelt/);
 assert.throws(()=>applyInventoryEvent(original,event('bad','consume',{allocations:[{id:'a',quantity:.4}]})),/nok tilbage/);
 const use=take([lot('a',.3)],{pasta:.1},day);assert.equal(take(use.lots,{pasta:.2},day).lots.length,0);
});
test('purchase peak is checked before later consumption; failed simulation returns untouched initial state',()=>{
 const initial=fixture([lot('a',2)],{capacity:{køl:3}});
 const result=simulateInventory(initial,[event('buy','add',{lot:lot('b',2)},1),event('eat','consume',{allocations:[{id:'a',quantity:2},{id:'b',quantity:2}]},2)]);
 assert.equal(result.ok,false);assert.match(result.reason,/Kapaciteten/);assert.deepEqual(result.state,initial);assert.equal(initial.events.length,0);assert.equal(result.peaks.køl,4);assert.equal(result.trace.at(-1).rejected,true);
});
test('shared containers count once and remain occupied after input is consumed; production output cannot hide peak',()=>{
 const initial=fixture([lot('a',100,{containerId:'jar'}),lot('b',100,{containerId:'jar'})],{capacity:{køl:3},containers:{jar:{zone:'køl',litres:2,source:'synthetic measured outer volume'}}});
 assert.equal(volumeAt(initial.lots,initial.capacity,initial.containers).known.køl,2);
 const empty=applyInventoryEvent(initial,event('eat','consume',{allocations:[{id:'a',quantity:100},{id:'b',quantity:100}]}));assert.equal(volumeAt(empty.lots,empty.capacity,empty.containers).known.køl,2);
 const removed=applyInventoryEvent(empty,event('empty','container-set',{id:'jar',remove:true}));assert.equal(volumeAt(removed.lots,removed.capacity,removed.containers).known.køl,0);
 assert.throws(()=>applyInventoryEvent(initial,event('remove','container-set',{id:'jar',remove:true})),/indeholder/);
 const production=simulateInventory(initial,[event('produce','produce',{inputs:[{id:'a',quantity:100},{id:'b',quantity:100}],outputs:[lot('out',1,{fixedLitres:2,litresPerUnit:0,volumeSource:'synthetic output container'})]})]);
 assert.equal(production.ok,false);assert.deepEqual(production.state,initial);
});
test('freeze/thaw/open records actual transitions without extending dates or granting unverified eligibility',()=>{
 const initial=fixture([lot('a',10,{useBy:'2026-12-10'})]);
 const frozen=applyInventoryEvent(initial,event('freeze','transfer',{id:'a',zone:'frys'}));const thawed=applyInventoryEvent(frozen,event('thaw','transfer',{id:'a',zone:'køl'}));
 assert.equal(thawed.lots[0].useBy,'2026-12-10');assert.equal(thawed.lots[0].phase,'thawed');assert.equal(eligible(thawed.lots[0],day),false);
 const edited=applyInventoryEvent(thawed,event('edit','correct',{lot:{...thawed.lots[0],quantity:8}}));assert.equal(edited.lots[0].safetyStatus,'unverified');
 assert.throws(()=>applyInventoryEvent(thawed,event('fake','correct',{lot:{...thawed.lots[0],safetyStatus:'eligible'}})),/Godkendelse/);
 const opened=applyInventoryEvent(initial,event('open','open',{id:'a'}));assert.equal(opened.lots[0].opened,day);assert.equal(opened.lots[0].useBy,'2026-12-10');assert.equal(eligible(opened.lots[0],day),false);
 assert.equal(applyInventoryEvent(initial,event('clear-date','correct',{lot:{...initial.lots[0],useBy:''}})).lots[0].safetyStatus,'unverified');
 assert.deepEqual(applyInventoryEvent(opened,event('open','open',{id:'a'})),opened);assert.throws(()=>applyInventoryEvent(opened,event('again','open',{id:'a'})),/allerede/);
 assert.throws(()=>applyInventoryEvent(thawed,event('unsafe','assess',{id:'a',reference:'caller-claims-safe',useBy:'2026-12-10',confirmed:true,procedures:{verified:true}})),/gennemgået/);
 const policy={'synthetic-test':{verified:true,kind:'inventory-eligibility',zones:['køl'],phases:['thawed']}};
 const assessed=applyInventoryEvent(thawed,event('assessed','assess',{id:'a',reference:'synthetic-test',useBy:'2026-12-10',confirmed:true}),{procedures:policy});assert.equal(eligible(assessed.lots[0],day),true);
});
test('best-before quality assessment differs from a hard use-by and FEFO stays deterministic',()=>{
 const quality=lot('quality',1,{bestBefore:'2026-12-08'});assert.equal(eligible(quality,day),false);assert.equal(eligible({...quality,qualityCheckedOn:day},day),true);
 assert.equal(eligible({...quality,useBy:'2026-12-08',qualityCheckedOn:day},day),false);
 const used=take([lot('z',1,{useBy:'2026-12-11'}),lot('a',1,{bestBefore:'2026-12-10'})],{pasta:1},day);assert.equal(used.allocations[0].lot,'a');
});
test('unknown volume and missing limits never certify a peak; known overrun still rejects',()=>{
 const unknown=fixture([lot('unknown',100,{litresPerUnit:null}),lot('known',2)],{capacity:{køl:3}});
 const result=simulateInventory(unknown,[]);assert.equal(result.ok,true);assert.equal(result.certified,false);assert.equal(result.unknownVolume,true);
 assert.equal(simulateInventory(fixture([lot('known',2)]),[]).certified,false);
 assert.equal(simulateInventory({...unknown,capacity:{køl:1}},[]).ok,false);
});
test('production records parents, blocks double use and incompatible units, and leaves output unverified',()=>{
 const initial=fixture([lot('a',10)],{capacity:{køl:20}});const result=applyInventoryEvent(initial,event('batch','produce',{inputs:[{id:'a',quantity:10,unit:'g'}],outputs:[lot('out',8)]}));
 assert.equal(result.lots.length,1);assert.deepEqual(result.lots[0].parents,['a']);assert.equal(result.lots[0].safetyStatus,'unverified');assert.equal(result.events.length,1);
 assert.throws(()=>applyInventoryEvent(initial,event('bad','consume',{allocations:[{id:'a',quantity:1,unit:'ml'}]})),/enhed/);
});
test('actual household corrections preserve metadata, capacity provenance and locks; replay cannot apply twice',()=>{
 let state=fixture([lot('a',1000,{bestBefore:'2026-12-12',fixedLitres:.1,volumeSource:'synthetic packaging',litresPerUnit:.001})]);
 state=applyCommand(state,command(state,'plan','plan-confirm',{slots:[{id:'rigatoni',instanceId:'meal',portions:2}]}));
 state=applyCommand(state,command(state,'lock','plan-lock',{ids:['rigatoni']}));
 const correction=command(state,'correct','lot-set',{lot:{id:'a',item:'pasta',quantity:900,zone:'køl',acquired:day,useBy:'',unitPrice:2,litresPerUnit:.001}});
 const corrected=applyCommand(state,correction);assert.equal(corrected.lots[0].bestBefore,'2026-12-12');assert.deepEqual(corrected.plan.locked,['rigatoni']);assert.ok(corrected.events.at(-1).capacity);assert.equal(corrected.events.at(-1).lotBefore.quantity,1000);
 assert.deepEqual(applyCommand(corrected,correction),corrected);assert.equal(activeMeals(corrected).length,1);
});
test('backup preserves optional lot/container metadata and rejects incompatible zones, units and dates',()=>{
 const state=fixture([lot('a',1,{containerId:'box',unit:'g',bestBefore:'2026-12-10',opened:day})],{containers:{box:{zone:'køl',litres:1,source:'synthetic estimate'}}});assert.deepEqual(parseBackup(JSON.stringify(state)),state);
 assert.throws(()=>parseBackup(JSON.stringify({...state,containers:{box:{zone:'frys',litres:1,source:'synthetic'}}})),/samme zone/);
 assert.throws(()=>parseBackup(JSON.stringify(fixture([lot('a',1,{unit:'ml'})]))),/enhed/);
 assert.throws(()=>parseBackup(JSON.stringify(fixture([lot('a',1,{bestBefore:'2026-02-31'})]))),/datomærkning/);
});
