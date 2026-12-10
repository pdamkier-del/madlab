import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
export async function inventoryApi({edge,a,b,c,check}){
 const created=await edge(a,{action:'create',name:'Synthetic inventory capacity'});assert.equal(created.status,200);const householdId=created.data.id;
 const invite=await edge(a,{action:'invite',householdId,email:b.email});assert.equal((await edge(b,{action:'join',token:invite.data.token})).status,200);
 const read=async user=>{const r=await edge(user,{action:'read',householdId});assert.equal(r.status,200);return r.data.state;};
 let state=await read(a);
 const cmd=(kind,payload)=>({id:randomUUID(),date:'2026-12-09',kind,payload,expectedRevision:state.revision});
 async function send(user,command){const r=await edge(user,{action:'command',householdId,command});assert.equal(r.status,200,'inventory command failed: '+command.kind);state=r.data.state;return r;}
 await send(a,cmd('settings-set',{fields:{capacity:{køl:1.5,frys:5,skab:10}}}));
 await send(a,cmd('container-set',{id:'shared-box',label:'Synthetic box',zone:'køl',litres:1,source:'synthetic measured outer volume'}));
 const raw={id:'known-lot',item:'pasta',quantity:1000,zone:'køl',acquired:'2026-12-09',useBy:'2026-12-12',bestBefore:'2026-12-11',unitPrice:null,litresPerUnit:null,containerId:'shared-box'};
 const addition=cmd('lot-set',{lot:raw});await send(a,addition);
 const observed=await read(b);check('second authenticated member sees shared container and exact lot/date metadata',()=>{assert.equal(observed.containers['shared-box'].litres,1);assert.deepEqual(observed.lots[0],state.lots[0]);});
 const repeated=await send(b,addition);check('inventory command receipt retries without a duplicate lot',()=>{assert.equal(repeated.data.replayed,true);assert.equal(state.lots.length,1);});
 const before=structuredClone(state);const tooMuch=await edge(a,{action:'command',householdId,command:cmd('lot-set',{lot:{...raw,id:'too-large',containerId:null,quantity:1,litresPerUnit:1}})});
 check('actual server rejects transient capacity excess atomically',()=>assert.equal(tooMuch.status,400));assert.deepEqual(await read(a),before);
 const units=await edge(b,{action:'command',householdId,command:cmd('lot-set',{lot:{...raw,unit:'ml'}})});check('server rejects incompatible lot units without state mutation',()=>assert.equal(units.status,400));assert.deepEqual(await read(a),before);
 await send(b,cmd('container-set',{id:'shared-box',label:'Synthetic box',zone:'frys',litres:1,source:'synthetic measured outer volume'}));
 await send(a,cmd('container-set',{id:'shared-box',label:'Synthetic box',zone:'køl',litres:1,source:'synthetic measured outer volume'}));
 const thawed=await read(b);check('bulk freeze/thaw conserves stock and label date but leaves allocation unverified',()=>{assert.equal(thawed.lots[0].quantity,1000);assert.equal(thawed.lots[0].useBy,'2026-12-12');assert.equal(thawed.lots[0].phase,'thawed');assert.equal(thawed.lots[0].safetyStatus,'unverified');assert.ok(thawed.shopping.unconfirmedLots.includes('known-lot'));});
 const forged=await edge(b,{action:'command',householdId,command:cmd('lot-set',{lot:{...state.lots[0],safetyStatus:'eligible'}})});check('client cannot promote transitioned stock through ordinary correction',()=>assert.equal(forged.status,400));
 await send(b,cmd('lot-set',{lot:{...state.lots[0],quantity:900}}));check('correction preserves prior phase, provenance and unresolved eligibility',()=>{assert.equal(state.lots[0].quantity,900);assert.equal(state.lots[0].safetyStatus,'unverified');assert.equal(state.lots[0].bestBefore,'2026-12-11');assert.equal(state.events.at(-1).lotBefore.quantity,1000);});
 const backup=await edge(a,{action:'export',householdId});check('owner backup contains new inventory metadata and capacity history exactly',()=>{assert.equal(backup.status,200);assert.deepEqual(backup.data.household.state,state);});
 const foreign=await edge(c,{action:'command',householdId,command:cmd('lot-discard',{id:'known-lot'})});check('foreign household cannot invoke new inventory commands',()=>assert.equal(foreign.status,403));
 await send(a,cmd('lot-discard',{id:'known-lot'}));check('empty physical container remains in shared capacity state after stock is gone',()=>{assert.equal(state.lots.length,0);assert.equal(state.containers['shared-box'].litres,1);});
 await send(b,cmd('container-set',{id:'shared-box',remove:true}));assert.deepEqual(state.containers,{});
 await send(a,cmd('lot-set',{lot:{...raw,id:'cleared-date',containerId:null,zone:'skab',litresPerUnit:0}}));await send(b,cmd('lot-set',{lot:{...state.lots[0],useBy:''}}));check('removing a previously known label date requires reconciliation',()=>assert.equal(state.lots[0].safetyStatus,'unverified'));await send(a,cmd('lot-discard',{id:'cleared-date'}));
 const legacy={...raw,id:'legacy-frozen',containerId:null,zone:'frys',litresPerUnit:0};await send(a,cmd('lot-set',{lot:legacy}));
 await send(b,cmd('lot-set',{lot:{...legacy,zone:'køl'}}));check('R02 ordinary API form correction cannot release frozen stock',()=>{const l=state.lots.find(l=>l.id===legacy.id);assert.equal(l.phase,'thawed');assert.equal(l.safetyStatus,'unverified');assert.equal(l.useBy,legacy.useBy);});await send(a,cmd('lot-discard',{id:legacy.id}));
 await send(a,cmd('lot-set',{lot:{...raw,id:'open-lot',containerId:null,zone:'skab',litresPerUnit:0}}));await send(b,cmd('lot-open',{id:'open-lot'}));
 check('actual opening is shared without a fabricated new use-by date',()=>{assert.equal(state.lots[0].opened,'2026-12-09');assert.equal(state.lots[0].useBy,'2026-12-12');assert.equal(state.lots[0].safetyStatus,'unverified');});
}
