import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {shoppingRows} from '../../src/shopping.js';
import {dailyDemands,nutritionDemandCoverage} from '../../src/recurring.js';
export async function recurringApi({edge,a,b,c,check}){
 const created=await edge(a,{action:'create',name:'Synthetic daily household'});assert.equal(created.status,200);const householdId=created.data.id;
 const invite=await edge(a,{action:'invite',householdId,email:b.email});assert.equal((await edge(b,{action:'join',token:invite.data.token})).status,200);
 const read=async user=>{const r=await edge(user,{action:'read',householdId});assert.equal(r.status,200);return r.data.state;};let state=await read(a);
 check('new household has no assumed people or consumption quantities',()=>assert.equal(state.routines,undefined));
 const cmd=(kind,payload)=>({id:randomUUID(),date:'2026-12-09',kind,payload,expectedRevision:state.revision});
 async function send(user,command){const r=await edge(user,{action:'command',householdId,command});assert.equal(r.status,200,'routine command failed: '+command.kind);state=r.data.state;return r;}
 await send(a,cmd('custom-add',{id:'custom-milk',name:'Syntetisk mælk',unit:'ml',food:true}));
 for(const[id,name]of[['a','Syntetisk A'],['b','Syntetisk B']])await send(a,cmd('person-set',{id,name}));
 for(const[person,quantity]of[['a',100],['b',200]])await send(b,cmd('habit-set',{id:'milk-'+person,habit:{person,item:'custom-milk',quantity,weekdays:[2],slot:'morgen',from:'2026-12-09',until:'2026-12-09'}}));
 const observed=await read(b);check('second member sees independent daily people and quantities without physical stock mutation',()=>{assert.equal(dailyDemands(observed,'2026-12-09').reduce((n,d)=>n+d.remaining,0),300);assert.equal(observed.lots.length,0);});
 await send(a,cmd('target-set',{item:'custom-milk',min:100,target:500}));check('routine and target demand merge into one additional need',()=>{const rows=shoppingRows(state);assert.equal(rows.length,1);assert.equal(rows[0].quantity,800);});
 await send(b,cmd('purchase',{lines:[{item:'custom-milk',quantity:400,zone:'køl',price:null}]}));check('partial purchase keeps a triggered target request until desired level',()=>assert.equal(shoppingRows(state)[0].quantity,400));
 const drink=cmd('habit-consume',{demandId:'milk-a@2026-12-09',quantity:40});await send(a,drink);const repeated=await send(b,drink);
 check('actual recurring consumption is idempotent and does not create a second shopping requirement',()=>{assert.equal(repeated.data.replayed,true);assert.equal(state.lots[0].quantity,360);assert.equal(shoppingRows(state)[0].quantity,400);assert.equal(state.routines.consumed['milk-a@2026-12-09'].quantity,40);});
 const tooMuch=await edge(b,{action:'command',householdId,command:cmd('habit-consume',{demandId:'milk-a@2026-12-09',quantity:100})});check('server rejects consumption above remaining individual demand without partial mutation',()=>assert.equal(tooMuch.status,400));assert.deepEqual(await read(a),state);
 await send(a,cmd('habit-consume',{demandId:'milk-a@2026-12-09',quantity:60}));
 const raceCommands=[cmd('habit-consume',{demandId:'milk-b@2026-12-09',quantity:200}),cmd('habit-consume',{demandId:'milk-b@2026-12-09',quantity:200})];
 const race=await Promise.all(raceCommands.map((command,i)=>edge(i?b:a,{action:'command',householdId,command})));check('two real authenticated sessions cannot consume the same daily need twice',()=>{assert.equal(race.filter(r=>r.status===200).length,1);assert.ok(race.some(r=>[400,409].includes(r.status)));});state=await read(a);assert.equal(state.lots[0].quantity,100);
 const consumed=state.events.find(e=>e.type==='routine-consumed'&&e.demand.person==='b');await send(b,cmd('habit-undo',{eventId:consumed.id}));check('linked daily undo restores physical stock and remaining need without editing original event',()=>{assert.equal(state.lots[0].quantity,300);assert.deepEqual(state.events.find(e=>e.id===consumed.id),consumed);assert.equal(state.routines.consumed['milk-b@2026-12-09'].quantity,0);});
 const foreign=await edge(c,{action:'command',householdId,command:cmd('person-set',{id:'foreign',name:'Should never exist'})});check('foreign household cannot edit daily profiles',()=>assert.equal(foreign.status,403));
 await send(b,cmd('exception-set',{date:'2026-12-09',person:'b',away:true,quantities:{}}));check('away day removes only planned demand and retains prior actual consumption',()=>{assert.equal(state.lots[0].quantity,300);assert.equal(dailyDemands(state,'2026-12-09').some(d=>d.person==='b'),false);assert.equal(state.routines.consumed['milk-a@2026-12-09'].quantity,100);assert.equal(shoppingRows(state)[0].quantity,200);});
 await send(a,cmd('custom-add',{id:'custom-soap',name:'Syntetisk sæbe',unit:'stk',food:false}));await send(b,cmd('habit-set',{id:'soap',habit:{person:'a',item:'custom-soap',quantity:1,weekdays:[2],slot:'morgen',from:'2026-12-09',until:''}}));
 check('shared non-food need appears in shopping and is excluded from food nutrition classification',()=>{assert.ok(shoppingRows(state).some(r=>r.item==='custom-soap'));assert.equal(nutritionDemandCoverage(dailyDemands(state,'2026-12-09')).nonFood.length,1);});
 await send(a,cmd('lot-set',{lot:{id:'long-life',item:'pasta',quantity:1000,zone:'skab',acquired:'2026-12-09',useBy:'2035-12-31',unitPrice:null,litresPerUnit:null}}));
 check('long-term stock is retained rather than forced into seven-day consumption or shopping',()=>{assert.equal(state.lots.find(l=>l.id==='long-life').quantity,1000);assert.ok(!shoppingRows(state).some(r=>r.item==='pasta'));});
 const backup=await edge(a,{action:'export',householdId});check('private owner export preserves daily rules, exceptions, fulfilment and history',()=>{assert.equal(backup.status,200);assert.deepEqual(backup.data.household.state,state);});
 // Keep the conservative three-households-per-owner quota; this fixture is no longer used.
 const deleted=await edge(a,{action:'delete',householdId,confirmName:'Synthetic daily household'});assert.equal(deleted.status,200,'synthetic daily fixture cleanup failed');

}
