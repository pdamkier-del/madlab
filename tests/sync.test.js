import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSync} from '../src/sync.js';
import {applyCommand} from '../src/household.js';
import {blank,parseBackup} from '../src/storage.js';
import {shoppingRows} from '../src/shopping.js';
const clone=structuredClone;
const cmd=(state,kind,payload,id=crypto.randomUUID())=>({id,kind,payload,date:'2026-12-09',expectedRevision:state.revision});
function fixture(){
 let state=blank(),connected=true,deny=false,lose=false,chain=Promise.resolve();const rows=new Map();
 const storage={read:async k=>clone(rows.get(k)??null),write:async(k,v)=>{rows.set(k,clone(v));}};
 const lock=fn=>{const result=chain.then(fn);chain=result.catch(()=>{});return result;};
 const client={async call(body){if(deny)throw Object.assign(Error('revoked'),{status:403});if(!connected)throw TypeError('offline');
  if(body.action==='read')return{state:clone(state)};
  try{state=parseBackup(JSON.stringify(applyCommand(state,body.command)));}catch(e){throw Object.assign(e,{status:e.message.includes('anden fane')?409:400});}
  if(lose){lose=false;throw TypeError('response lost after commit');}return{state:clone(state)};
 }};
 return{storage,client,lock,online:()=>connected,engine:(scope='a')=>createSync({storage,client,lock,online:()=>connected,scope,householdId:'synthetic'}),
  get state(){return state;},offline(v=true){connected=!v;},revoke(){deny=true;},lose(){lose=true;},remote(kind,payload){state=applyCommand(state,cmd(state,kind,payload));}};
}
test('durable offline queue survives restart, scopes identities, and does not claim sync',async()=>{
 const f=fixture(),a=f.engine();await a.start();f.offline();const change=cmd(a.snapshot.state,'stock-status',{item:'pasta',status:'Løbet tør'});await a.submit(change);await a.submit(change);
 assert.equal(a.snapshot.status,'offline');assert.equal(a.snapshot.pending,1);assert.equal(f.state.revision,0);a.stop();
 const b=f.engine();await b.start();assert.equal(b.snapshot.pending,1);assert.equal(shoppingRows(b.snapshot.state)[0].item,'pasta');
 f.offline(false);await b.refresh();assert.equal(b.snapshot.status,'synced');assert.equal(f.state.revision,1);
 const separate=f.engine('another-identity');await separate.start();assert.equal(separate.snapshot.pending,0);
});
test('lost response is retried with same ID after restart without double purchase',async()=>{
 const f=fixture(),a=f.engine();await a.start();await a.submit(cmd(a.snapshot.state,'manual-set',{item:'pasta',quantity:500,note:'',store:''}));
 const purchase=cmd(a.snapshot.state,'purchase',{lines:[{item:'pasta',quantity:250,zone:'skab',price:null}]});f.lose();await a.submit(purchase);
 assert.equal(a.snapshot.pending,1);assert.equal(f.state.lots[0].quantity,250);a.stop();
 const b=f.engine();await b.start();assert.equal(b.snapshot.pending,0);assert.equal(f.state.lots.length,1);assert.equal(f.state.lots[0].quantity,250);assert.equal(shoppingRows(f.state)[0].quantity,250);
});
test('concurrent delete/edit becomes explicit durable conflict, never silent overwrite',async()=>{
 const f=fixture(),a=f.engine();await a.start();await a.submit(cmd(a.snapshot.state,'manual-set',{item:'pasta',quantity:500,note:'original',store:''}));
 f.offline();await a.submit(cmd(a.snapshot.state,'manual-set',{item:'pasta',quantity:100,note:'offline edit',store:''}));
 f.remote('shopping-remove',{item:'pasta'});f.offline(false);await a.refresh();assert.equal(a.snapshot.status,'conflict');assert.equal(a.snapshot.pending,1);assert.equal(f.state.shopping.manual.pasta,undefined);
 a.stop();const b=f.engine();await b.start();assert.equal(b.snapshot.status,'conflict');assert.equal(b.snapshot.commands[0].payload.note,'offline edit');
 await b.discardPending();assert.equal(b.snapshot.status,'synced');assert.equal(b.snapshot.pending,0);assert.deepEqual(b.snapshot.state,f.state);
});
test('revocation hides cached view and retains blocked queue without leaking it to another scope',async()=>{
 const f=fixture(),a=f.engine();await a.start();f.offline();await a.submit(cmd(a.snapshot.state,'manual-set',{item:'pasta',quantity:null,note:'synthetic',store:''}));
 f.offline(false);f.revoke();await a.refresh();assert.equal(a.snapshot.status,'locked');assert.equal(a.snapshot.state,null);assert.equal(a.snapshot.pending,1);
});
test('two local contexts serialize one durable record and stale UI cannot replace queued edits',async()=>{
 const f=fixture(),a=f.engine(),b=f.engine();await a.start();await b.start();f.offline();
 const stale=b.snapshot.state;await a.submit(cmd(a.snapshot.state,'manual-set',{item:'pasta',quantity:100,note:'a',store:''}));
 await assert.rejects(b.submit(cmd(stale,'manual-set',{item:'pasta',quantity:200,note:'b',store:''})),/anden fane/);
 await b.refresh();assert.equal(b.snapshot.pending,1);assert.equal(b.snapshot.state.shopping.manual.pasta.note,'a');
});
test('shopping undo is a scoped compensating command and rejects intervening edits',()=>{
 let state=blank();const change=cmd(state,'stock-status',{item:'pasta',status:'Løbet tør'});state=applyCommand(state,change);
 const restored=applyCommand(state,cmd(state,'shopping-undo',{eventId:change.id}));assert.deepEqual(restored.shopping,blank().shopping);
 state=applyCommand(state,cmd(state,'manual-set',{item:'pasta',quantity:100,note:'later',store:''}));
 assert.throws(()=>applyCommand(state,cmd(state,'shopping-undo',{eventId:change.id})),/ændret siden/);
});
