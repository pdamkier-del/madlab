import {hosted} from './hosted-fixture.mjs';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {applyCommand} from '../../src/household.js';
import {parseBackup,serializeBackup} from '../../src/storage.js';
import {recipeDraftInput} from '../../src/private-recipes.js';
import {catalog} from '../../src/data.js';
import {shoppingRows} from '../../src/shopping.js';
import {restorePrivate} from '../../scripts/restore-private.mjs';
const root=pathToFileURL(process.env.MADLAB_TEST_PGLITE).href,{PGlite}=await import(root+'/dist/index.js'),{pgcrypto}=await import(root+'/dist/contrib/pgcrypto.js');
let activeFixture;const databases=[],checks=[],check=(name,fn)=>{fn();checks.push(name);};
async function database(){const db=new PGlite({extensions:{pgcrypto}});databases.push(db);await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create schema extensions;create extension pgcrypto with schema extensions;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;");for(const f of(await readdir(new URL('../../supabase/migrations/',import.meta.url))).sort())await db.exec(await readFile(new URL('../../supabase/migrations/'+f,import.meta.url),'utf8'));return db;}
try{
 const fixture=await hosted();activeFixture=fixture;const {a,b,outsider,hid,read,send,command,edge}=fixture;
 const raw=JSON.stringify({version:1,recipes:[{name:'Synthetic private HTTPS meal',basePortions:2,ingredients:[{item:'pasta',amount:100,unit:'g',form:catalog.pasta.form}],steps:['Synthetic ordinary preparation.']}]});
 const created=await command(a,'recipe-save',{input:raw,expectedVersion:0,approval:'approved'},'private-sql-save');let state=await read(b),rid='private-private-sql-save-0';
 check('second authenticated HTTPS session sees private recipe and shared approval',()=>{assert.equal(state.recipeBook.recipes[rid].version,1);assert.equal(state.recipeBook.approvals[rid].status,'approved');assert.equal(state.plan,null);assert.equal(state.lots.length,0);});
 const replay=await send(b,created);check('cross-identity authorized retry is idempotent',()=>{assert.equal(replay.replayed,true);assert.equal(Object.keys(replay.state.recipeBook.recipes).length,1);});
 await command(b,'plan-confirm',{slots:[{id:rid,instanceId:'own-sql-meal',portions:3,recipeVersion:1}],manualRecipeAcknowledged:true},'own-sql-plan');state=await read(a);const pinned=structuredClone(state.plan.meals[0]);
 check('own recipe scales to150g with pinned source version',()=>{assert.equal(pinned.need.pasta,150);assert.equal(pinned.recipeVersion,1);});
 await command(a,'plan-lock',{ids:['own-sql-meal']},'own-sql-lock');state=await read(b);check('second HTTPS session sees persisted instance lock',()=>assert.deepEqual(state.plan.locked,['own-sql-meal']));
 const stale={id:'stale-edit',kind:'recipe-save',date:'2026-12-11',expectedRevision:state.revision,payload:{id:rid,expectedVersion:1,input:raw.replace('100','200')}};
 await command(a,'recipe-save',{id:rid,expectedVersion:1,input:raw.replace('100','200')},'own-sql-edit');await assert.rejects(send(b,stale));checks.push('stale writer cannot overwrite immutable version history');state=await read(b);
 check('private instance lock survives edit and archived snapshot',()=>assert.deepEqual(state.plan.locked,['own-sql-meal']));
 check('editing resets approval but preserves already selected recipe and actual stock',()=>{assert.equal(state.recipeBook.recipes[rid].version,2);assert.equal(state.recipeBook.approvals[rid].status,'pending');assert.deepEqual(state.plan.meals[0],pinned);assert.equal(state.lots.length,0);});
 await command(b,'recipe-archive',{id:rid,expectedVersion:2,archived:true},'own-sql-archive');await command(a,'purchase',{lines:[{item:'pasta',quantity:500,zone:'skab',price:null}]},'own-sql-purchase');
 const cooked=await command(b,'cook',{instanceId:'own-sql-meal',actual:{pasta:150},portions:3,leftover:null,basisConfirmed:true},'own-sql-cook');state=await read(a);
 check('archived edited recipe cooks pinned version and retains exact historical ingredients',()=>{assert.deepEqual(state.history.at(-1).meal,pinned);assert.equal(state.lots[0].quantity,350);});
 const cookedReplay=await send(a,cooked);check('cooking replay cannot double deduct',()=>{assert.equal(cookedReplay.replayed,true);assert.equal(cookedReplay.state.lots[0].quantity,350);});
 await command(a,'undo-cook',{eventId:cooked.id},'own-sql-undo');state=await read(b);check('compensating undo restores original recipe snapshot and500g stock',()=>{assert.equal(state.lots[0].quantity,500);assert.deepEqual(state.plan.meals[0],pinned);});
 assert.equal((await edge(outsider,{action:'read',householdId:hid})).status,403);checks.push('actual unrelated Auth identity cannot read shared state');
 check('private versioned data roundtrips application backup',()=>assert.deepEqual(parseBackup(serializeBackup(state)),state));
 const backup=(await edge(a,{action:'export',householdId:hid})).data,target=await database(),owner=randomUUID(),newHid=randomUUID();await target.query('insert into auth.users values($1,$2,now())',[owner,'new-owner@example.invalid']);await restorePrivate(target,backup,{ownerId:owner,householdId:newHid});
 const restored=(await target.query('select state from madlab_private.households')).rows[0].state;check('isolated PostgreSQL restore preserves all versions approvals pinned plan history receipts',()=>assert.deepEqual(parseBackup(JSON.stringify(restored)),state));
 const fingerprint=(await readFile(new URL('../../supabase/functions/household/index.ts',import.meta.url),'utf8')).match(/^const runtimeFingerprint='([^']+)'/)[1];const report={verifiedAt:new Date().toISOString(),sourceFingerprint:fingerprint,frontendCommit:process.env.MADLAB_TEST_EXPECTED_FRONTEND,backendRuntimeVersion:process.env.MADLAB_TEST_FUNCTION_VERSION,actualHttps:true,passed:checks.length,checks,scope:'Actual approved Frankfurt synthetic Supabase Auth/Edge HTTPS with three independent password sessions; exact accepted frontend verified. Separate PGlite restore target with auth.uid compatibility harness. No provider Auth restore, physical phone or food safety acceptance.',privateDataUsed:false};await writeFile(new URL('118-private-https-report.json',import.meta.url),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}catch(error){console.error(activeFixture?activeFixture.secrets.reduce((m,s)=>s?m.replaceAll(s,'[REDACTED]'):m,error.message):error.message);process.exitCode=1;}finally{for(const db of databases)await db.close();await activeFixture?.cleanup();}
