import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {runtimeGomaFixture} from '../fixtures/runtime-goma.js';
import {applyCommand} from '../../src/household.js';
import {parseBackup} from '../../src/storage.js';
import {createGomaRunner} from '../../src/goma-runner.js';
import {mockGomaTransport} from '../../src/goma-ui.js';
import {restorePrivate} from '../../scripts/restore-private.mjs';
import {encryptBackup,decryptBackup} from '../../src/backup.js';
const root=pathToFileURL(process.env.MADLAB_TEST_PGLITE).href;
const {PGlite}=await import(root+'/dist/index.js'),{pgcrypto}=await import(root+'/dist/contrib/pgcrypto.js');
const dbs=[],checks=[];let db;
const a=randomUUID(),b=randomUUID(),outsider=randomUUID(),date='2026-12-13';
async function database(){const d=new PGlite({extensions:{pgcrypto}});dbs.push(d);await d.exec("create role anon;create role authenticated;create role service_role;create schema auth;create schema extensions;create extension pgcrypto with schema extensions;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;");for(const f of(await readdir(new URL('../../supabase/migrations/',import.meta.url))).sort())await d.exec(await readFile(new URL('../../supabase/migrations/'+f,import.meta.url),'utf8'));return d;}
const mark=name=>{checks.push(name);console.log('PASS '+name);};
try{
 db=await database();for(const id of[a,b,outsider])await db.query('insert into auth.users values($1,$2,now())',[id,id+'@example.invalid']);
 const identify=id=>db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
 await identify(a);const hid=(await db.query("select public.madlab_create_household('synthetic goma')as id")).rows[0].id;
 await db.query("insert into madlab_private.members values($1,$2,'member')",[hid,b]);
 const read=async actor=>{await identify(actor);return parseBackup(JSON.stringify((await db.query('select public.madlab_read($1)as value',[hid])).rows[0].value.state));};
 const persist=async(actor,c,next)=>{await identify(actor);return(await db.query('select public.madlab_commit($1,$2,$3,$4,$5,$6)as value',[hid,actor,c.id,JSON.stringify({kind:c.kind,date:c.date,payload:c.payload}),c.expectedRevision,JSON.stringify(next)])).rows[0].value;};
 const commit=async(actor,c)=>{const s=await read(actor);return persist(actor,c,applyCommand(s,c));};
 // Replay actual initial setup commands through the reducer and existing SQL RPC.
 const fixture=runtimeGomaFixture();for(const receipt of fixture.state.receipts){const request=JSON.parse(receipt.fingerprint),s=await read(a);await commit(a,{id:receipt.id,...request,expectedRevision:s.revision});}
 let current=await read(a);assert.equal(current.goma.enabled,false);mark('all existing SQL migrations and additive provider schema: default off');
 await commit(a,{id:'enable',date,kind:'goma-enable',expectedRevision:current.revision,payload:{enabled:true}});
 current=await read(a);const initial=structuredClone(current);
 const reserve=id=>({id,date,kind:'goma-reserve',expectedRevision:current.revision,payload:{now:1765627200,trigger:'on-demand',requestId:id,epoch:current.goma.epoch}});
 // Use a time after the fixture's policy initialization.
 const stamp=current.goma.policy.lastNow+10,ca=reserve('reserve-a'),cb=reserve('reserve-b');ca.payload.now=stamp;cb.payload.now=stamp;
 const na=applyCommand(current,ca),nb=applyCommand(current,cb);
 await persist(a,ca,na);await assert.rejects(persist(b,cb,nb),/Revision conflict/);mark('two member sessions based on one revision: exactly one SQL CAS reservation');
 let ack=await commit(b,ca);assert.equal(ack.replayed,true);assert.equal(ack.state.goma.policy.used,1);mark('cross-session receipt replay preserves charged lease and sequence');
 await identify(outsider);await assert.rejects(db.query('select public.madlab_read($1)',[hid]),/Forbidden/);await assert.rejects(persist(outsider,cb,nb),/Forbidden/);mark('other household cannot read evidence, reserve or replay');
 await db.exec('set role authenticated');await assert.rejects(db.query('select * from madlab_private.households'));await assert.rejects(db.query('select public.madlab_commit($1,$2,$3,$4,$5,$6)',[hid,a,ca.id,'{}',0,'{}']));await db.exec('reset role');mark('authenticated role cannot read private tables or bypass service-only commit');
 const dump=await db.dumpDataDir();const reopened=new PGlite({loadDataDir:dump,extensions:{pgcrypto}});dbs.push(reopened);db=reopened;
 current=await read(b);assert.equal(current.goma.policy.pending.id,'reserve-a');assert.equal(current.goma.policy.used,1);mark('actual database dump/reopen retains in-flight quota state');
 await assert.rejects(commit(b,{...cb,expectedRevision:current.revision}),/in-flight/);mark('restarted worker does not dispatch pending lease again');
 const batch=await (await import('../../src/goma-adapter.js')).createGomaPrototype({chains:['Netto','MENY'],reviewedMatches:current.goma.registry.map(({skuId,label,...r})=>r),transport:mockGomaTransport(current.goma,date).call}).lookup({mode:'prices',queries:['synthetic'],fetchedOn:date});
 const finish={id:'finish',date,kind:'goma-finish',expectedRevision:current.revision,payload:{now:stamp+1,requestId:'reserve-a',sequence:1,epoch:current.goma.epoch,outcome:'success',retryAfterSeconds:null,batch}};
 await commit(b,finish);current=await read(a);assert.equal(current.goma.batches.length,1);assert.deepEqual(current.lots,initial.lots);assert.deepEqual(current.plan,initial.plan);assert.deepEqual(current.priceBook,initial.priceBook);mark('second member completes normalized evidence without stock, plan or manual-history mutation');
 const otherHid=(await db.query("select public.madlab_create_household('other synthetic')as id")).rows[0].id;assert.notEqual(otherHid,hid);await identify(outsider);await assert.rejects(db.query('select public.madlab_read($1)',[hid]),/Forbidden/);mark('independent household scope never shares provider quota or evidence');
 // Runner reads membership again after the mock call; provider result discarded on revoke.
 let calls=0,id=0;const runner=createGomaRunner({readCommitted:()=>read(b),commit:async c=>({...await commit(b,c),committed:true}),clock:()=>stamp+20,id:()=> 'revoke-run-'+(++id),transport:{mode:'synthetic-only',async call(r){calls++;await db.query('delete from madlab_private.members where household_id=$1 and user_id=$2',[hid,b]);return mockGomaTransport(current.goma,date).call(r);}}});
 await assert.rejects(runner.refresh({mode:'prices',queries:['synthetic'],date}),/Forbidden/);assert.equal(calls,1);await assert.rejects(commit(b,finish),/Forbidden/);current=await read(a);assert.equal(current.goma.batches.length,1);assert.equal(current.goma.policy.used,2);mark('membership revoked after dispatch: no finish or receipt replay, attempt remains charged');
 const exported=(await db.query('select public.madlab_export($1)as value',[hid])).rows[0].value;
 const password=randomUUID()+randomUUID(),encrypted=await encryptBackup(exported,password),plain=await decryptBackup(encrypted,password);
 const target=await database(),owner=randomUUID();await target.query('insert into auth.users values($1,$2,now())',[owner,'new@example.invalid']);await restorePrivate(target,plain,{ownerId:owner,householdId:randomUUID()});
 const restored=(await target.query('select state from madlab_private.households')).rows[0].state;assert.deepEqual(parseBackup(JSON.stringify(restored)),current);mark('encrypted backup and isolated restore preserve schema, conflicts/history, quota and uncertain call');
 const sourceFingerprint=(await readFile(new URL('../../supabase/functions/household/index.ts',import.meta.url),'utf8')).match(/^const runtimeFingerprint='([^']+)'/)[1];
 const report={sourceFingerprint,checks,passed:checks.length,scope:'In-process PostgreSQL/PGlite 0.6.3, actual migrations/RPC/roles, synthetic auth.uid identities. No hosted Auth/provider/deployment.',privateDataUsed:false};
 await mkdir(new URL('../../review/evidence-126/',import.meta.url),{recursive:true});await writeFile(new URL('../../review/evidence-126/sql.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
}finally{for(const d of dbs)await d.close();}
