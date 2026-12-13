import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decryptBackup} from '../src/backup.js';
import {createSync} from '../src/sync.js';
import {applyCommand} from '../src/household.js';
import {blank,parseBackup} from '../src/storage.js';
import {shoppingRows} from '../src/shopping.js';
const clone=structuredClone;
const cmd=(state,kind,payload,id=crypto.randomUUID())=>({id,kind,payload,date:'2026-12-09',expectedRevision:state.revision});
function fixture(initial=blank()){
 let state=structuredClone(initial),connected=true,deny=false,expired=false,lose=false,chain=Promise.resolve();const rows=new Map(),calls=[];
 const storage={read:async k=>clone(rows.get(k)??null),write:async(k,v)=>{rows.set(k,clone(v));}};
 const lock=fn=>{const result=chain.then(fn);chain=result.catch(()=>{});return result;};
 const client={async call(body){calls.push(body.action);if(expired)throw Object.assign(Error('expired'),{status:401});if(deny)throw Object.assign(Error('revoked'),{status:403});if(!connected)throw TypeError('offline');
  if(body.action==='revision')return{revision:state.revision};
  if(body.action==='read')return{state:clone(state)};
  try{state=parseBackup(JSON.stringify(applyCommand(state,body.command)));}catch(e){throw Object.assign(e,{status:e.message.includes('anden fane')?409:400});}
  if(lose){lose=false;throw TypeError('response lost after commit');}return{state:clone(state)};
 }};
 return{storage,client,lock,calls,online:()=>connected,engine:(scope='a')=>createSync({storage,client,lock,online:()=>connected,scope,householdId:'synthetic'}),
  get state(){return state;},offline(v=true){connected=!v;},revoke(){deny=true;},expire(v=true){expired=v;},lose(){lose=true;},remote(kind,payload){state=applyCommand(state,cmd(state,kind,payload));}};
}
test('durable offline queue survives restart, scopes identities, and does not claim sync',async()=>{
 const f=fixture(),a=f.engine();await a.start();f.offline();const change=cmd(a.snapshot.state,'stock-status',{item:'pasta',status:'Løbet tør'});await a.submit(change);await a.submit(change);
 assert.equal(a.snapshot.status,'offline');assert.equal(a.snapshot.pending,1);assert.equal(f.state.revision,0);a.stop();
 const b=f.engine();await assert.rejects(b.start(),/online adgangskontrol/);assert.equal((await f.storage.read('a')).queue.length,1);
 f.offline(false);await b.start();assert.equal(b.snapshot.status,'synced');assert.equal(f.state.revision,1);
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
 a.stop();const b=f.engine();await b.start();assert.equal(b.snapshot.status,'conflict');assert.equal((await decryptBackup(await b.exportPending('synthetic passphrase 123'),'synthetic passphrase 123')).commands[0].payload.note,'offline edit');
 await b.discardPending();assert.equal(b.snapshot.status,'synced');assert.equal(b.snapshot.pending,0);assert.deepEqual(b.snapshot.state,f.state);
});
test('revocation hides cached view and retains blocked queue without leaking it to another scope',async()=>{
 const f=fixture(),a=f.engine();await a.start();f.offline();await a.submit(cmd(a.snapshot.state,'manual-set',{item:'pasta',quantity:null,note:'synthetic',store:''}));
 f.offline(false);f.revoke();await a.refresh();assert.equal(a.snapshot.status,'locked');assert.equal(a.snapshot.state,null);assert.equal(a.snapshot.pending,0);assert.equal(a.snapshot.commands,undefined);assert.equal((await f.storage.read('a')).queue.length,1);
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

test('R03: expired queued session can relogin after foreign revision and reach durable conflict/discard',async()=>{
 const f=fixture(),a=f.engine();await a.start();f.offline();const pending=cmd(a.snapshot.state,'manual-set',{item:'pasta',quantity:100,note:'kept',store:''});await a.submit(pending);
 f.offline(false);f.expire();await a.refresh();assert.equal(a.snapshot.status,'locked');assert.equal(a.snapshot.state,null);a.stop();
 f.remote('manual-set',{item:'tomat',quantity:200,note:'foreign change',store:''});f.expire(false);const afterLogin=f.engine();await afterLogin.start();
 assert.equal(afterLogin.snapshot.status,'conflict');assert.deepEqual((await decryptBackup(await afterLogin.exportPending('synthetic passphrase 123'),'synthetic passphrase 123')).commands,[pending]);assert.equal(afterLogin.snapshot.state.shopping.manual.tomat.quantity,200);assert.equal(f.state.shopping.manual.pasta,undefined);
 await afterLogin.discardPending();assert.equal(afterLogin.snapshot.status,'synced');assert.equal(afterLogin.snapshot.pending,0);assert.equal(afterLogin.snapshot.state.shopping.manual.tomat.quantity,200);
});
test('R03: membership is freshly checked even for an already conflicted cached record',async()=>{
 const f=fixture(),a=f.engine();await a.start();f.offline();await a.submit(cmd(a.snapshot.state,'manual-set',{item:'pasta',quantity:100,note:'kept',store:''}));f.remote('manual-set',{item:'tomat',quantity:200,note:'other',store:''});f.offline(false);await a.refresh();assert.equal(a.snapshot.status,'conflict');a.stop();
 f.revoke();const revoked=f.engine();await assert.rejects(revoked.start(),e=>e.status===403);assert.equal(revoked.snapshot.state,null);assert.equal((await f.storage.read('a')).queue.length,1);assert.equal(f.state.shopping.manual.pasta,undefined);
});
test('R03: lost committed response followed by401 and another edit retries without duplicate purchase',async()=>{
 const f=fixture(),a=f.engine();await a.start();await a.submit(cmd(a.snapshot.state,'manual-set',{item:'pasta',quantity:100,note:'',store:''}));f.lose();await a.submit(cmd(a.snapshot.state,'purchase',{lines:[{item:'pasta',quantity:100,zone:'skab',price:null}]}));f.expire();await a.refresh();a.stop();
 f.remote('manual-set',{item:'tomat',quantity:1,note:'other',store:''});f.expire(false);const again=f.engine();await again.start();assert.equal(again.snapshot.status,'synced');assert.equal(again.snapshot.pending,0);assert.equal(f.state.lots.length,1);assert.equal(f.state.lots[0].quantity,100);assert.equal(again.snapshot.state.shopping.manual.tomat.quantity,1);
});

async function conflict(f){const a=f.engine();await a.start();f.offline();await a.submit(cmd(a.snapshot.state,'manual-set',{item:'pasta',quantity:100,note:'synthetic private note',store:''}));f.remote('manual-set',{item:'tomat',quantity:200,note:'remote',store:''});f.offline(false);await a.refresh();assert.equal(a.snapshot.status,'conflict');return a;}
test('R03a: active conflict refresh revocation locks and masks payload without sending queue',async()=>{
 const f=fixture(),a=await conflict(f),before=await f.storage.read('a');f.calls.length=0;f.revoke();await a.refresh();
 assert.deepEqual(f.calls,['read']);assert.equal(a.snapshot.status,'locked');assert.equal(a.snapshot.state,null);assert.equal(a.snapshot.pending,0);assert.equal(a.snapshot.commands,undefined);assert.equal(a.snapshot.canExport,false);assert.equal(a.snapshot.canDiscard,false);
 const after=await f.storage.read('a');assert.deepEqual(after.queue,before.queue);assert.deepEqual(after.base,before.base);assert.equal(after.remote,null);
 await assert.rejects(a.exportPending('synthetic passphrase 123'));await assert.rejects(a.discardPending());assert.deepEqual(f.calls,['read']);
});
test('R03a: authorized conflict refresh is read-only and encrypted export preserves unchanged queue',async()=>{
 const f=fixture(),a=await conflict(f),before=await f.storage.read('a');f.calls.length=0;await a.refresh();assert.deepEqual(f.calls,['read']);assert.equal(a.snapshot.status,'conflict');
 const envelope=await a.exportPending('synthetic passphrase 123');assert.equal(envelope.format,'madlab-private-backup');assert.ok(!JSON.stringify(envelope).includes('synthetic private note'));
 assert.deepEqual((await decryptBackup(envelope,'synthetic passphrase 123')).commands,before.queue);assert.deepEqual((await f.storage.read('a')).queue,before.queue);assert.ok(!f.calls.includes('command'));await assert.rejects(decryptBackup(envelope,'wrong synthetic passphrase'));
});
test('R03b: export checks current membership rather than cached button permission',async()=>{
 const f=fixture(),a=await conflict(f);assert.equal(a.snapshot.canExport,true);f.revoke();await assert.rejects(a.exportPending('synthetic passphrase 123'),e=>e.status===403);assert.equal(a.snapshot.state,null);assert.equal(a.snapshot.canExport,false);assert.equal((await f.storage.read('a')).queue.length,1);
});
test('R03b: expired session masks queue and new authorized activation restores protected conflict access',async()=>{
 const f=fixture(),a=await conflict(f);f.expire();await assert.rejects(a.exportPending('synthetic passphrase 123'),e=>e.status===401);assert.equal(a.snapshot.pending,0);a.stop();f.expire(false);const b=f.engine();await b.start();assert.equal(b.snapshot.status,'conflict');assert.equal(b.snapshot.canExport,true);await b.discardPending();assert.equal(b.snapshot.pending,0);
});
test('R03b: offline conflict is explicitly unverified and cannot export or discard durable commands',async()=>{
 const f=fixture(),a=await conflict(f);f.offline();await a.refresh();assert.equal(a.snapshot.status,'conflict');assert.equal(a.snapshot.access,'offline');assert.equal(a.snapshot.canExport,false);assert.equal(a.snapshot.canDiscard,false);await assert.rejects(a.exportPending('synthetic passphrase 123'));await assert.rejects(a.discardPending());assert.equal((await f.storage.read('a')).queue.length,1);f.offline(false);await a.refresh();assert.equal(a.snapshot.canExport,true);
});
import {catalog as recipeCatalog} from '../src/data.js';
test('055 private recipe offline save/retry survives restart exactly once; conflicting shared approval remains explicit',async()=>{
 const f=fixture(),a=f.engine();await a.start();const input=JSON.stringify({version:1,recipes:[{name:'Synthetic synced own meal',basePortions:2,ingredients:[{item:'pasta',amount:100,unit:'g',form:recipeCatalog.pasta.form}],steps:['Synthetic ordinary preparation.']}]});
 const save=cmd(a.snapshot.state,'recipe-save',{input,expectedVersion:0},'own-sync');f.lose();await a.submit(save);assert.equal(a.snapshot.pending,1);assert.equal(Object.keys(f.state.recipeBook.recipes).length,1);a.stop();const b=f.engine();await b.start();assert.equal(b.snapshot.pending,0);assert.equal(f.state.recipeBook.recipes['private-own-sync-0'].version,1);
 f.offline();await b.submit(cmd(b.snapshot.state,'recipe-approval',{id:'private-own-sync-0',status:'approved'},'own-offline-choice'));f.remote('recipe-approval',{id:'private-own-sync-0',status:'rejected'});f.offline(false);await b.refresh();assert.equal(b.snapshot.status,'conflict');assert.equal(f.state.recipeBook.approvals['private-own-sync-0'].status,'rejected');await b.discardPending();assert.equal(b.snapshot.pending,0);assert.equal(b.snapshot.state.recipeBook.approvals['private-own-sync-0'].status,'rejected');assert.equal(f.state.plan,null);assert.equal(f.state.lots.length,0);b.stop();
});

import {fixture as walkingFixture} from './fixtures/walking.js';
test('121 isolated sync fixture retains private matrix after lost response and makes offline conflict explicit',async()=>{
 const f=fixture(),a=f.engine();await a.start();const profile=walkingFixture();f.lose();await a.submit(cmd(a.snapshot.state,'walking-set',{profile},'walking-sync'));assert.equal(a.snapshot.pending,1);a.stop();const b=f.engine();await b.start();assert.equal(b.snapshot.pending,0);assert.deepEqual(b.snapshot.state.walking,profile);assert.equal(f.state.revision,1);
 f.offline();const pending=structuredClone(profile);pending.metres.home.a=999;await b.submit(cmd(b.snapshot.state,'walking-set',{profile:pending},'walking-pending'));const foreign=structuredClone(profile);foreign.metres.home.a=777;f.remote('walking-set',{profile:foreign});f.offline(false);await b.refresh();assert.equal(b.snapshot.status,'conflict');assert.equal(b.snapshot.pending,1);assert.equal(f.state.walking.metres.home.a,777);await b.discardPending();assert.equal(b.snapshot.state.walking.metres.home.a,777);b.stop();
});

import {runtimeFixture as jointFixture,date as jointDate} from './fixtures/runtime-joint.js';
import {planJointWeek} from '../src/joint-basket.js';
test('122 isolated sync double-session receipt replay and offline conflict preserve household offer plan',async()=>{
 const initial=jointFixture(),f=fixture(initial.state),a=f.engine();await a.start();const plan=planJointWeek(a.snapshot.state,initial.request).alternatives[0].plan,command={id:'joint-sync',kind:'joint-week-confirm',date:jointDate,expectedRevision:a.snapshot.state.revision,payload:{request:initial.request,plan}};f.lose();await a.submit(command);assert.equal(a.snapshot.pending,1);a.stop();const b=f.engine();await b.start();assert.equal(b.snapshot.pending,0);assert.equal(f.state.revision,initial.state.revision+1);assert.ok(b.snapshot.state.plan.weekly.joint);
 f.offline();await b.submit({...cmd(b.snapshot.state,'walking-set',{profile:initial.state.walking},'pending-walk'),date:jointDate});f.remote('journal-set',{text:'Synthetic concurrent change'});f.offline(false);await b.refresh();assert.equal(b.snapshot.status,'conflict');assert.equal(b.snapshot.pending,1);assert.ok(f.state.plan.weekly.joint);await b.discardPending();assert.ok(b.snapshot.state.plan.weekly.joint);b.stop();
});
