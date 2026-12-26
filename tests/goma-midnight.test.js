import test from 'node:test';
import assert from 'node:assert/strict';
import {gomaFixture} from './fixtures/goma-integration.js';
import {createGomaRunner} from '../src/goma-runner.js';
import {applyCommand} from '../src/household.js';
import {mockGomaTransport} from '../src/goma-ui.js';
import {parseBackup,serializeBackup} from '../src/storage.js';

import {stampGomaCommand} from '../src/goma-clock.js';

for(const [instant,day] of [
 ['2026-12-12T23:30:00Z','2026-12-13'],
 ['2026-06-12T22:30:00Z','2026-06-13'],
 ['2026-12-12T22:59:59Z','2026-12-12'],
 ['2026-06-12T21:59:59Z','2026-06-12'],
 ['2026-12-12T23:59:59Z','2026-12-13']
])test('reservation day, finish and durable replay '+instant,async()=>{
 let state=gomaFixture({physical:false}).state,now=Date.parse(instant)/1000,calls=0,id=0;
 const commands=[],start=now,mock=mockGomaTransport(state.goma,day);
 const commit=async input=>{
  const command=structuredClone(input);
  stampGomaCommand(state,command,now);
  state=applyCommand(state,command);
  return {committed:true};
 };
 const runner=createGomaRunner({readCommitted:async()=>structuredClone(state),
  commit:async c=>{commands.push(c);return commit(c);},
  clock:()=>now-5,id:()=> 'boundary-'+(++id),
  transport:{mode:'synthetic-only',async call(request){
   assert.equal(state.goma.policy.used,1);calls++;now+=2;return mock.call(request);
  }}});
 try{
  await runner.refresh({mode:'prices',queries:['synthetic'],date:instant.includes('23:30')?day:'2025-01-01'});
 }catch(error){
  const {policy,batches}=state.goma;
  assert.fail(JSON.stringify({error:error.message,used:policy.used,pending:policy.pending,batches:batches.length}));
 }
 assert.equal(calls,1);
 const {policy,batches,ingestions}=state.goma;
 assert.equal(policy.lastAttempt,start);
 assert.equal(policy.lastSuccess,start+2);
 assert.equal(policy.sequence,1);
 // UTC midnight here also rolls the fixture's 1000-second quota window.
 assert.equal(policy.used,instant.endsWith('23:59:59Z')?0:1);
 assert.equal(policy.pending,null);
 assert.deepEqual(batches.map(b=>b.fetchedOn),[day]);
 assert.deepEqual(ingestions.map(i=>i.date),[day]);
 assert.deepEqual(state.events.slice(-2).map(e=>e.date),[day,day]);
 now+=86400;
 state=parseBackup(serializeBackup(state));
 const before=structuredClone(state);
 for(const command of commands)await commit(command);
 const changed=structuredClone(commands[1]);
 changed.payload.batch.fetchedOn='2025-01-01';
 await assert.rejects(commit(changed),/andet indhold/);
 assert.deepEqual(state,before);
});

test('503 across midnight preserves backoff and a fresh retry gets its own service day',async()=>{
 let state=gomaFixture({physical:false}).state,now=Date.parse('2026-12-12T22:59:59Z')/1000,id=0,calls=0;
 const mock=mockGomaTransport(state.goma,'2026-12-13');
 const runner=createGomaRunner({
  readCommitted:async()=>structuredClone(state),
  commit:async command=>{
   stampGomaCommand(state,command,now);
   state=applyCommand(state,command);
   return {committed:true};
  },
  clock:()=>now,id:()=> 'retry-'+(++id),
  transport:{mode:'synthetic-only',async call(request){
   if(++calls===1){now+=2;throw {status:503};}
   return mock.call(request);
  }}
 });
 const refresh=()=>runner.refresh({mode:'prices',queries:['synthetic'],date:'2026-12-12'});
 await refresh();
 assert.equal(state.goma.policy.pending,null);
 assert.equal(state.goma.batches.length,0);
 assert.equal(state.events.at(-1).date,'2026-12-12');
 await assert.rejects(refresh(),/backoff/);
 now+=20;
 await refresh();
 assert.equal(calls,2);
 assert.equal(state.goma.policy.used,2);
 assert.equal(state.goma.policy.pending,null);
 assert.deepEqual(state.goma.batches.map(b=>b.fetchedOn),['2026-12-13']);
});
