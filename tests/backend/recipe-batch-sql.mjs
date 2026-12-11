import {readFile,readdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {applyCommand} from '../../src/household.js';
import {parseBackup,serializeBackup} from '../../src/storage.js';
import {shoppingRows} from '../../src/shopping.js';
import {restorePrivate} from '../../scripts/restore-private.mjs';
const root=pathToFileURL(process.env.MADLAB_TEST_PGLITE).href,{PGlite}=await import(root+'/dist/index.js'),{pgcrypto}=await import(root+'/dist/contrib/pgcrypto.js');
const databases=[],checks=[],check=(name,fn)=>{fn();checks.push(name);};
async function database(){const db=new PGlite({extensions:{pgcrypto}});databases.push(db);await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create schema extensions;create extension pgcrypto with schema extensions;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;");for(const f of(await readdir(new URL('../../supabase/migrations/',import.meta.url))).sort())await db.exec(await readFile(new URL('../../supabase/migrations/'+f,import.meta.url),'utf8'));return db;}
try{
 const db=await database(),a=randomUUID(),b=randomUUID(),outsider=randomUUID();for(const id of[a,b,outsider])await db.query('insert into auth.users values($1,$2,now())',[id,id+'@example.invalid']);
 const identify=id=>db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await identify(a);const hid=(await db.query("select public.madlab_create_household('synthetic recipe')as id")).rows[0].id;await db.query("insert into madlab_private.members values($1,$2,'member')",[hid,b]);
 const read=async id=>{await identify(id);return (await db.query('select public.madlab_read($1)as value',[hid])).rows[0].value.state;};
 const send=async(id,c)=>{const s=await read(id),next=applyCommand(parseBackup(JSON.stringify(s)),c);return (await db.query('select public.madlab_commit($1,$2,$3,$4,$5,$6)as value',[hid,id,c.id,JSON.stringify({kind:c.kind,date:c.date,payload:c.payload}),c.expectedRevision,JSON.stringify(next)])).rows[0].value;};
 const command=async(id,kind,payload,key)=>{const c={id:key,kind,date:'2026-12-11',expectedRevision:(await read(id)).revision,payload};await send(id,c);return c;};
 const first=await command(a,'favorite-set',{id:'ml-potato-leek',value:true},'batch-favorite');let state=await read(b);
 check('second isolated SQL identity reads draft favorite without stock or active plan mutation',()=>{assert.deepEqual(state.favorites,['ml-potato-leek']);assert.deepEqual(state.lots,[]);assert.equal(state.plan,null);});
 const replay=await send(b,first);check('another authorized SQL identity replays favorite without duplicate event',()=>{assert.equal(replay.replayed,true);assert.equal(replay.state.events.filter(e=>e.id===first.id).length,1);});
 const before=JSON.stringify(state);check('held draft cannot enter active plan through command reducer',()=>{assert.throws(()=>applyCommand(state,{id:'held-plan',kind:'plan-confirm',date:'2026-12-11',expectedRevision:state.revision,payload:{slots:[{id:'ml-potato-leek',instanceId:'held-meal',portions:2}]}}));assert.equal(JSON.stringify(state),before);});
 check('unknown favorite ID rejects rather than entering shared state',()=>assert.throws(()=>applyCommand(state,{id:'unknown',kind:'favorite-set',date:'2026-12-11',expectedRevision:state.revision,payload:{id:'not-a-recipe',value:true}})));
 await identify(outsider);await assert.rejects(db.query('select public.madlab_read($1)',[hid]),/Forbidden/);checks.push('unrelated SQL identity cannot read recipe favorites');await identify(a);
 const backup=(await db.query('select public.madlab_export($1)as value',[hid])).rows[0].value,target=await database(),owner=randomUUID(),newHid=randomUUID();await target.query('insert into auth.users values($1,$2,now())',[owner,'new-owner@example.invalid']);await restorePrivate(target,backup,{ownerId:owner,householdId:newHid});
 const restored=(await target.query('select state from madlab_private.households')).rows[0].state;check('isolated restore and application backup preserve held draft favorites and events exactly',()=>{assert.deepEqual(parseBackup(JSON.stringify(restored)),state);assert.deepEqual(parseBackup(serializeBackup(state)),state);});
 const fingerprint=(await readFile(new URL('../../supabase/functions/household/index.ts',import.meta.url),'utf8')).match(/^const runtimeFingerprint='([^']+)'/)[1];const report={verifiedAt:new Date().toISOString(),sourceFingerprint:fingerprint,passed:checks.length,checks,scope:'Two isolated in-process PostgreSQL/PGlite0.6.3 databases; real SQL migrations/RPC plus candidate JS reducer with synthetic auth.uid fixtures. Not actual hosted Edge/HTTPS/Auth or recipe/safety release.',privateDataUsed:false};await writeFile(new URL('recipe-batch-sql-report.json',import.meta.url),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}catch(error){console.error(error);process.exitCode=1;}finally{for(const db of databases)await db.close();}
