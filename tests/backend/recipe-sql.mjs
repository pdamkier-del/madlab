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
 await command(a,'plan-confirm',{slots:[{id:'rigatoni',instanceId:'recipe-meal',portions:3,variant:'tomat'}]},'recipe-plan');let state=await read(b),meal=state.plan.meals[0];
 check('second SQL identity sees versioned materialized recipe and exact300g passata for3servings',()=>{assert.equal(meal.materializationVersion,1);assert.equal(meal.baseIdentity,'rigatoni');assert.equal(meal.need.passata,300);assert.equal(meal.inputs.find(i=>i.item==='passata').quantity,300);assert.equal(meal.need.tomat,undefined);});
 check('plan confirmation changes no actual stock',()=>assert.equal(state.lots.length,0));
 const forged=structuredClone(state);forged.plan.meals[0].inputs[0].quantity++;
 check('tampered materialized backup rejects while SQL source remains unchanged',()=>assert.throws(()=>parseBackup(JSON.stringify(forged))));
 check('client cannot inject materialized ingredients through strict plan payload',()=>assert.throws(()=>applyCommand(state,{id:'injected',kind:'plan-confirm',date:'2026-12-11',expectedRevision:state.revision,payload:{slots:[{id:'rigatoni',instanceId:'fake',portions:3,inputs:[]}]}})));
 const lines=shoppingRows(state).map(r=>({item:r.item,quantity:r.quantity,zone:'køl',price:null}));await command(b,'purchase',{lines},'recipe-purchase');state=await read(a);
 check('purchase respects500g package while materialized recipe needs300g',()=>{assert.equal(state.lots.find(l=>l.item==='passata').quantity,500);assert.equal(state.events.at(-1).actor,b);});
 const cooked=await command(a,'cook',{instanceId:'recipe-meal',actual:{...meal.need},portions:3,leftover:null},'recipe-cook');state=await read(b);
 check('cooking stores same inputs and leaves200g usable package remainder',()=>{assert.equal(state.plan.meals[0].status,'completed');assert.deepEqual(state.history.at(-1).meal.inputs,meal.inputs);assert.equal(state.lots.find(l=>l.item==='passata').quantity,200);});
 const replay=await send(b,cooked);
 check('authorized replay from another SQL identity cannot consume twice',()=>{assert.equal(replay.replayed,true);assert.equal(replay.state.revision,state.revision);assert.deepEqual(replay.state.lots,state.lots);});
 await command(b,'undo-cook',{eventId:cooked.id},'recipe-undo');state=await read(a);
 check('compensating undo restores exact quantities and original materialized recipe',()=>{assert.equal(state.lots.find(l=>l.item==='passata').quantity,500);assert.equal(state.plan.meals[0].status,'active');assert.deepEqual(state.plan.meals[0].inputs,meal.inputs);});
 await identify(outsider);await assert.rejects(db.query('select public.madlab_read($1)',[hid]),/Forbidden/);checks.push('unrelated SQL identity cannot read the recipe household');await identify(a);
 check('application JSON backup roundtrips versioned active/history input lists',()=>assert.deepEqual(parseBackup(serializeBackup(state)),state));
 const backup=(await db.query('select public.madlab_export($1)as value',[hid])).rows[0].value,target=await database(),owner=randomUUID(),newHid=randomUUID();await target.query('insert into auth.users values($1,$2,now())',[owner,'new-owner@example.invalid']);await restorePrivate(target,backup,{ownerId:owner,householdId:newHid});
 check('isolated PostgreSQL restore preserves materialized inputs and history exactly',()=>assert.deepEqual(backup.household.state,state));
 const restored=(await target.query('select state from madlab_private.households')).rows[0].state;check('restored database accepts versioned state with exact recipe metadata',()=>assert.deepEqual(parseBackup(JSON.stringify(restored)),state));
 const fingerprint=(await readFile(new URL('../../supabase/functions/household/index.ts',import.meta.url),'utf8')).match(/^const runtimeFingerprint='([^']+)'/)[1];const report={verifiedAt:new Date().toISOString(),sourceFingerprint:fingerprint,passed:checks.length,checks,scope:'Two isolated in-process PostgreSQL/PGlite0.6.3 databases; real SQL migrations/RPC plus candidate JS reducer and auth.uid compatibility fixtures. Not actual Supabase Auth, hosted Edge/HTTPS deployment, PITR or food-safety acceptance.',privateDataUsed:false};await writeFile(new URL('recipe-sql-report.json',import.meta.url),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}catch(error){console.error(error);process.exitCode=1;}finally{for(const db of databases)await db.close();}
