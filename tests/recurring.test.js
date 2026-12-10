import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,parseBackup} from '../src/storage.js';
import {applyCommand} from '../src/household.js';
import {dailyDemands,additionalNeeds,reserveRoutines,nutritionDemandCoverage,emptyRoutines} from '../src/recurring.js';
import {today} from '../src/domain.js';
import {shoppingRows} from '../src/shopping.js';
const day='2026-12-09';
const command=(s,kind,payload,id=crypto.randomUUID())=>({id,date:day,kind,payload,expectedRevision:s.revision});
const send=(s,kind,payload,id)=>applyCommand(s,command(s,kind,payload,id));
function fixture(){const s=blank();s.custom={'custom-milk':{id:'custom-milk',name:'Syntetisk mælk',unit:'ml',food:true}};return s;}
function person(s,id='a'){return send(s,'person-set',{id,name:'Syntetisk '+id});}
function habit(s,id='milk',quantity=100,person='a',extra={}){return send(s,'habit-set',{id,habit:{person,item:'custom-milk',quantity,weekdays:[0,1,2,3,4,5,6],slot:'morgen',from:day,until:'',...extra}});}
const lot=(id,q,extra={})=>({id,item:'custom-milk',quantity:q,zone:'køl',acquired:day,useBy:'',unitPrice:null,litresPerUnit:null,...extra});
test('no personal defaults; independent daily habits, away days and quantity exceptions materialize without consuming',()=>{
 assert.deepEqual(emptyRoutines().people,{});let state=person(person(fixture(),'a'),'b');state=habit(habit(state,'a-milk',100,'a'),'b-milk',200,'b');
 assert.equal(dailyDemands(state,day).reduce((n,d)=>n+d.remaining,0),2100);
 state=send(state,'exception-set',{date:'2026-12-10',person:'b',away:true,quantities:{}});state=send(state,'exception-set',{date:'2026-12-11',person:'b',away:true,quantities:{}});
 state=send(state,'exception-set',{date:day,person:'a',away:false,quantities:{'a-milk':50}});
 assert.equal(dailyDemands(state,day).reduce((n,d)=>n+d.remaining,0),1650);assert.equal(state.lots.length,0);assert.deepEqual(state.routines.consumed,{});
 assert.equal(additionalNeeds(state,[],day).missing['custom-milk'],1650);
});
test('dated FEFO uses near-expiry stock on its actual day and retains long-term goods without seven-day waste',()=>{
 let state=habit(person(fixture()),'milk',100,'a',{weekdays:[2,3]});state.lots=[lot('early',100,{useBy:day}),lot('later',100,{useBy:'2035-12-31'})];
 const result=reserveRoutines(state,day);assert.deepEqual(result.missing,{});assert.equal(result.demands[0].reservation.allocations[0].lot,'early');assert.equal(result.demands[1].reservation.allocations[0].lot,'later');assert.equal(state.lots[0].quantity,100);
 state.lots=[lot('long',1000,{useBy:'2035-12-31'})];const kept=reserveRoutines(state,day);assert.equal(kept.lots[0].quantity,800);assert.deepEqual(kept.missing,{});
});
test('future daily reservation protects stock before an earlier dinner without double allocation',()=>{
 let state=person(fixture());state=send(state,'habit-set',{id:'later',habit:{person:'a',item:'pasta',quantity:100,weekdays:[3],slot:'morgen',from:'2026-12-10',until:'2026-12-10'}});
 state.lots=[{...lot('early',100,{useBy:day}),item:'pasta'},{...lot('later',100,{useBy:'2035-12-31'}),item:'pasta'}];
 const result=additionalNeeds(state,[{date:day,need:{pasta:100}}],day);assert.deepEqual(result.missing,{});assert.equal(result.lots.reduce((n,l)=>n+l.quantity,0),0);assert.equal(state.lots[0].quantity,100);
});
test('minimum/target is terminal buffer, not consumed demand or a second duplicate reservation',()=>{
 let state=habit(person(fixture()),'milk',100,'a',{weekdays:[2]});state.lots=[lot('milk',150)];state=send(state,'target-set',{item:'custom-milk',min:200,target:500});
 assert.equal(additionalNeeds(state,[],day).missing['custom-milk'],450);assert.equal(shoppingRows(state)[0].quantity,450);
 state=send(state,'purchase',{lines:[{item:'custom-milk',quantity:200,zone:'køl',price:null}]});assert.equal(shoppingRows(state)[0].quantity,250);state=send(state,'purchase',{lines:[{item:'custom-milk',quantity:250,zone:'køl',price:null}]});assert.equal(shoppingRows(state).length,0);
 state=send(state,'habit-consume',{demandId:'milk@'+day,quantity:100});assert.equal(state.lots.reduce((n,l)=>n+l.quantity,0),500);assert.equal(shoppingRows(state).length,0);
});
test('partial purchases and actual consumption keep outstanding need stable; replay and compensating undo conserve stock',()=>{
 let state=habit(person(fixture()),'milk',1000,'a',{weekdays:[2]});assert.equal(shoppingRows(state)[0].quantity,1000);
 const buy=command(state,'purchase',{lines:[{item:'custom-milk',quantity:200,zone:'køl',price:null}]},'buy');state=applyCommand(state,buy);assert.equal(shoppingRows(state)[0].quantity,800);assert.deepEqual(applyCommand(state,buy),state);
 const consume=command(state,'habit-consume',{demandId:'milk@'+day,quantity:100},'drink');state=applyCommand(state,consume);assert.equal(shoppingRows(state)[0].quantity,800);assert.equal(state.lots[0].quantity,100);assert.deepEqual(applyCommand(state,consume),state);
 const original=structuredClone(state.events.find(e=>e.id==='drink'));state=send(state,'habit-undo',{eventId:'drink'});assert.equal(state.lots[0].quantity,200);assert.equal(state.routines.consumed['milk@'+day].quantity,0);assert.deepEqual(state.events.find(e=>e.id==='drink'),original);assert.equal(shoppingRows(state)[0].quantity,800);
 assert.throws(()=>send(state,'habit-undo',{eventId:'drink'}),/kan ikke fortrydes/);
});
test('simultaneous competing actual needs cannot consume negative stock and later lot edits block unsafe undo',()=>{
 let state=habit(habit(person(person(fixture(),'a'),'b'),'a-milk',100,'a'),'b-milk',100,'b');state.lots=[lot('milk',150)];state=send(state,'habit-consume',{demandId:'a-milk@'+day,quantity:100},'drink-a');
 assert.throws(()=>send(state,'habit-consume',{demandId:'b-milk@'+day,quantity:100}),/mangler/);assert.equal(state.lots[0].quantity,50);assert.equal(state.routines.consumed['b-milk@'+day],undefined);
 state=send(state,'lot-set',{lot:{...state.lots[0],quantity:40}});assert.throws(()=>send(state,'habit-undo',{eventId:'drink-a'}),/ændret/);
});
test('non-food stays on household shopping but outside food nutrition; unclassified is unknown, never zero nutrition',()=>{
 let state=person(fixture());state=send(state,'custom-add',{id:'custom-soap',name:'Syntetisk sæbe',unit:'stk',food:false});state=send(state,'custom-add',{id:'custom-unknown',name:'Ukendt type',unit:'stk',food:null});
 state=send(state,'habit-set',{id:'soap',habit:{person:'a',item:'custom-soap',quantity:1,weekdays:[2],slot:'morgen',from:day,until:''}});state=send(state,'habit-set',{id:'unknown',habit:{person:'a',item:'custom-unknown',quantity:1,weekdays:[2],slot:'morgen',from:day,until:''}});
 assert.equal(shoppingRows(state).length,2);const coverage=nutritionDemandCoverage(dailyDemands(state,day));assert.equal(coverage.food.length,0);assert.equal(coverage.nonFood.length,1);assert.equal(coverage.unknown.length,1);
});
test('backup preserves historical consumption and profiles; rule reassignment cannot rewrite consumed identity',()=>{
 let state=habit(person(person(fixture(),'a'),'b'),'milk',100,'a',{weekdays:[2]});state.lots=[lot('milk',100)];state=send(state,'habit-consume',{demandId:'milk@'+day,quantity:100});assert.deepEqual(parseBackup(JSON.stringify(state)),state);
 assert.throws(()=>habit(state,'milk',100,'b',{weekdays:[2]}),/ny vane/);assert.throws(()=>send(state,'person-set',{id:'a',remove:true}),/vaner først/);
 state=send(state,'habit-set',{id:'milk',remove:true});state=send(state,'person-set',{id:'a',remove:true});assert.equal(state.routines.consumed['milk@'+day].quantity,100);assert.deepEqual(parseBackup(JSON.stringify(state)),state);
 assert.throws(()=>send(state,'target-set',{item:'__proto__',min:1,target:2}),/Ugyldig|Ukendt/);
});

test('household dates follow Europe/Copenhagen across midnight and DST rather than backend UTC',()=>{assert.equal(today(new Date('2026-03-28T23:30:00Z')),'2026-03-29');assert.equal(today(new Date('2026-10-24T22:30:00Z')),'2026-10-25');});

test('rolling the calendar only changes reservations and retains actual stock and consumption history',()=>{let state=habit(person(fixture()));state.lots=[lot('long',1000,{useBy:'2035-12-31'})];state=send(state,'habit-consume',{demandId:'milk@'+day,quantity:100});const before=structuredClone(state.lots),history=structuredClone(state.routines.consumed);state=send(state,'period-roll',{start:'2026-12-10'});assert.deepEqual(state.lots,before);assert.deepEqual(state.routines.consumed,history);assert.equal(dailyDemands(state,'2026-12-10').reduce((n,d)=>n+d.remaining,0),700);});

test('review: strict routine envelopes reject injected fields atomically and preserve imported originals',()=>{
 let state=habit(person(fixture()),'milk',100,'a',{weekdays:[2]});const before=structuredClone(state);
 for(const c of[
  command(state,'person-set',{id:'a',name:'A',actor:'injected'}),
  command(state,'habit-set',{id:'milk',habit:{...state.routines.habits.milk,state:{}}}),
  command(state,'exception-set',{date:day,person:'a',away:false,quantities:{milk:10},actor:'injected'}),
  command(state,'target-set',{item:'custom-milk',min:1,target:2,active:true}),
  command(state,'period-roll',{start:day,state:{}}),
  command(state,'habit-consume',{demandId:'milk@2026-12-10',quantity:1})
 ]){assert.throws(()=>applyCommand(state,c));assert.deepEqual(state,before);}
 const malformed=structuredClone(state);malformed.routines.exceptions.bad={date:day,person:'a',away:true,quantities:{}};const raw=JSON.stringify(malformed);assert.throws(()=>parseBackup(raw));assert.equal(JSON.stringify(malformed),raw);
 assert.throws(()=>parseBackup(JSON.stringify({...state,routines:{...state.routines,version:99}})));
});
test('review: activated household catalog items and private shadows cannot become food demand',()=>{
 let state=person(fixture());state=send(state,'habit-set',{id:'household',habit:{person:'a',item:'ing-opvaskemiddel',quantity:1,weekdays:[2],slot:'morgen',from:day,until:''}});
 assert.equal(dailyDemands(state,day).find(d=>d.habit==='household').food,false);
 state.custom.pasta={name:'Privat husholdningsvare',unit:'g',food:false};state=send(state,'habit-set',{id:'shadow',habit:{person:'a',item:'pasta',quantity:1,weekdays:[2],slot:'morgen',from:day,until:''}});assert.equal(dailyDemands(state,day).find(d=>d.habit==='shadow').food,false);
});
test('review: tampered consumption snapshots cannot pass backup validation or alter the saved state',()=>{
 let state=habit(person(fixture()),'milk',100,'a',{weekdays:[2]});state.lots=[lot('milk',100)];state=send(state,'habit-consume',{demandId:'milk@'+day,quantity:40});
 const bad=structuredClone(state);bad.events.find(e=>e.type==='routine-consumed').allocations[0].quantity=50;assert.throws(()=>parseBackup(JSON.stringify(bad)));assert.equal(state.lots[0].quantity,60);
});

test('review: consumption counters must match immutable events and compensating undo',()=>{
 let state=habit(person(fixture()),'milk',100,'a',{weekdays:[2]});state.lots=[lot('milk',100)];state=send(state,'habit-consume',{demandId:'milk@'+day,quantity:40});const bad=structuredClone(state);bad.routines.consumed['milk@'+day].quantity=10;assert.throws(()=>parseBackup(JSON.stringify(bad)));assert.equal(state.routines.consumed['milk@'+day].quantity,40);
 state=send(state,'habit-undo',{eventId:state.events.find(e=>e.type==='routine-consumed').id});assert.equal(state.routines.consumed['milk@'+day].quantity,0);assert.deepEqual(parseBackup(JSON.stringify(state)),state);
});
