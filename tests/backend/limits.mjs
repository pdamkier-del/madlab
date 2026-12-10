import {readFile,readdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {blank} from '../../src/storage.js';
import {applyCommand} from '../../src/household.js';
const root=pathToFileURL(process.env.MADLAB_TEST_PGLITE).href;
const {PGlite}=await import(root+'/dist/index.js'),{pgcrypto}=await import(root+'/dist/contrib/pgcrypto.js');
const db=new PGlite({extensions:{pgcrypto}});
try{
await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create schema extensions;create extension pgcrypto with schema extensions;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;");
for(const f of(await readdir(new URL('../../supabase/migrations/',import.meta.url))).sort())await db.exec(await readFile(new URL('../../supabase/migrations/'+f,import.meta.url),'utf8'));
const uid=randomUUID(),other=randomUUID();await db.query('insert into auth.users values($1,$2,now()),($3,$4,now())',[uid,'synthetic@example.invalid',other,'other@example.invalid']);await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);
const hid=(await db.query("select public.madlab_create_household('synthetic') as id")).rows[0].id;
let s=blank();const c={id:'first-command',date:'2026-12-10',kind:'journal-set',payload:{text:'synthetic'},expectedRevision:0};s=applyCommand(s,c);
const args=[hid,uid,c.id,JSON.stringify({kind:c.kind,date:c.date,payload:c.payload}),0,JSON.stringify(s)];const call=()=>db.query('select public.madlab_commit($1,$2,$3,$4,$5,$6)as value',args);
await call();const receipt=(await db.query('select result from madlab_private.receipts')).rows[0].result;assert.equal(receipt.state,undefined);assert.equal(receipt.revision,1);
const replay=(await call()).rows[0].value;assert.equal(replay.replayed,true);assert.equal(replay.state.revision,1);
const c2={...c,id:'second-command',expectedRevision:1,payload:{text:'newer synthetic'}};s=applyCommand(s,c2);await db.query('select public.madlab_commit($1,$2,$3,$4,$5,$6)',[hid,uid,c2.id,JSON.stringify({kind:c2.kind,date:c2.date,payload:c2.payload}),1,JSON.stringify(s)]);const old=(await call()).rows[0].value;assert.equal(old.revision,2);assert.equal(old.originalRevision,1);assert.equal(old.state.journal,'newer synthetic');
await db.query('delete from madlab_private.members where household_id=$1 and user_id=$2',[hid,uid]);await assert.rejects(call(),/Forbidden/);await db.query("insert into madlab_private.members values($1,$2,'owner')",[hid,uid]);
await db.query('update madlab_private.rate_windows set hits=300,window_start=clock_timestamp() where user_id=$1',[uid]);await assert.rejects(db.query('select public.madlab_read($1)',[hid]),/Request limit/);await assert.rejects(db.query('select * from public.madlab_list_households()'),/Request limit/);
await db.query("update madlab_private.rate_windows set window_start=clock_timestamp()-interval '2 minutes' where user_id=$1",[uid]);assert.equal((await db.query('select public.madlab_read($1)as value',[hid])).rows[0].value.revision,2);
const huge={...s,revision:3,notes:'x'.repeat(2100000)};await assert.rejects(db.query('select public.madlab_commit($1,$2,$3,$4,$5,$6)',[hid,uid,'huge','{}',2,JSON.stringify(huge)]),/quota/);assert.equal((await db.query('select revision from madlab_private.households')).rows[0].revision,2);
// Existing bytes below the cap must still reject an incoming oversized total.
const original=(await db.query('select command_id,request,result from madlab_private.receipts where household_id=$1',[hid])).rows;
await db.query('delete from madlab_private.receipts where household_id=$1',[hid]);
const pad=async remaining=>{await db.query('delete from madlab_private.receipts where household_id=$1',[hid]);await db.query("insert into madlab_private.receipts(household_id,command_id,request,result)values($1,'quota-fixture',to_jsonb(repeat('x',8388608-$2-4)),'{}')",[hid,remaining]);};
const next={...c,id:'projected-cap',expectedRevision:2,payload:{text:'boundary'}};const projected=applyCommand(s,next);const request=JSON.stringify({kind:next.kind,date:next.date,payload:next.payload});const commit=()=>db.query('select public.madlab_commit($1,$2,$3,$4,$5,$6)',[hid,uid,next.id,request,2,JSON.stringify(projected)]);
await pad(20);assert.equal(Number((await db.query('select sum(octet_length(request::text)+octet_length(result::text))as n from madlab_private.receipts where household_id=$1',[hid])).rows[0].n),8388608-20);await assert.rejects(commit(),/quota/);assert.equal((await db.query('select revision from madlab_private.households where id=$1',[hid])).rows[0].revision,2);assert.equal((await db.query('select count(*)::int as n from madlab_private.receipts where household_id=$1',[hid])).rows[0].n,1);
await pad(1000);await commit();assert.ok(Number((await db.query('select sum(octet_length(request::text)+octet_length(result::text))as n from madlab_private.receipts where household_id=$1',[hid])).rows[0].n)<=8388608);
await db.query("select public.madlab_create_household('two')");await db.query("select public.madlab_create_household('three')");await assert.rejects(db.query("select public.madlab_create_household('four')"),/quota/);
console.log('All versioned migrations and projected receipt boundary, compact receipt, membership-before-replay, direct RPC rate/reset, atomic size quota and household cap passed in isolated PostgreSQL');
}catch(e){console.error(e.message,e.code,e.where);process.exitCode=1;}finally{await db.close()}
