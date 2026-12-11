import assert from 'node:assert/strict';
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {encryptBackup,decryptBackup} from '../../src/backup.js';
import {restorePrivate} from '../../scripts/restore-private.mjs';
import {recipes} from '../../src/data.js';
import {shoppingRows} from '../../src/shopping.js';
const url=process.env.MADLAB_TEST_URL,anon=process.env.MADLAB_TEST_ANON_KEY,service=process.env.MADLAB_TEST_SERVICE_KEY;
if(!url||!anon||!service||process.env.MADLAB_TEST_APPROVED!=='synthetic-only-free-eu-central-1'||!process.env.MADLAB_TEST_PGLITE)throw Error('Explicit approved synthetic environment and isolated PostgreSQL module required');
const tests=[],users=[],secrets=[anon,service];let db;
const check=(name,fn)=>{fn();tests.push(name);};
async function request(path,body,token,key=anon){const r=await fetch(url+path,{method:body===undefined?'GET':'POST',headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});if(path==='/functions/v1/household'&&process.env.MADLAB_TEST_RUNTIME_FINGERPRINT)assert.equal(r.headers.get('x-madlab-runtime'),process.env.MADLAB_TEST_RUNTIME_FINGERPRINT);return{status:r.status,data:await r.json().catch(()=>null)};}
const edge=(u,body)=>request('/functions/v1/household',body,u?.token);
async function account(label){const email='madlab-recovery-'+label+'-'+randomUUID()+'@example.invalid',password=randomBytes(24).toString('base64url');
 const created=await request('/auth/v1/admin/users',{email,password,email_confirm:true},service,service);assert.equal(created.status,200);users.push(created.data.id);
 const login=await request('/auth/v1/token?grant_type=password',{email,password});assert.equal(login.status,200);secrets.push(password,login.data.access_token);return{id:created.data.id,email,password,token:login.data.access_token};}
try{
 if(process.env.MADLAB_TEST_EXPECTED_FRONTEND){const f=await fetch(process.env.MADLAB_TEST_BROWSER_URL+'version.json',{cache:'no-store'});assert.equal((await f.json()).commit,process.env.MADLAB_TEST_EXPECTED_FRONTEND);}
 const a=await account('owner'),b=await account('member'),c=await account('other');const created=await edge(a,{action:'create',name:'Synthetic recovery household'});assert.equal(created.status,200);const hid=created.data.id;
 const invitation=await edge(a,{action:'invite',householdId:hid,email:b.email});assert.equal((await edge(b,{action:'join',token:invitation.data.token})).status,200);
 for(const [actor,name]of[[null,'anonymous'],[b,'non-owner member'],[c,'other household']]){
  const denied=await edge(actor,{action:'export',householdId:hid});check(name+' cannot export database backup',()=>assert.equal(denied.status,actor?403:401));
 }
 let state=(await edge(a,{action:'read',householdId:hid})).data.state;let purchase;
 async function command(kind,payload){const cmd={id:randomUUID(),date:'2026-12-09',kind,payload,expectedRevision:state.revision};const result=await edge(a,{action:'command',householdId:hid,command:cmd});assert.equal(result.status,200,'fixture command failed: '+kind);state=result.data.state;return cmd;}
 if(process.env.MADLAB_TEST_CATALOG)await command('manual-set',{item:'ing-kinaradise',quantity:100,note:'synthetic restore catalogue',store:''});
 await command('manual-set',{item:'salt',quantity:100,note:'synthetic source',store:''});
 const recoverySku={id:'recovery-passata',item:'passata',label:'Synthetic500g',form:'siet',unit:'g',net:{quantity:500,unit:'g'},drained:null,basis:'net'};
 await command('price-record',{sku:recoverySku,select:true,observation:{id:'recovery-price',skuId:recoverySku.id,store:'Synthetic',priceCents:1200,currency:'DKK',observedOn:'2026-12-09',from:'2026-12-09',to:'2026-12-18',member:false,reference:'Synthetic recovery fixture',sourceType:'manual'}});
 await command('plan-confirm',{slots:recipes.slice(0,4).map((r,i)=>({id:r.id,portions:[2,3,4,2][i],variant:i===0?'tomat':'',instanceId:randomUUID()}))});
 purchase=await command('purchase',{lines:shoppingRows(state).map(l=>({item:l.item,quantity:l.quantity,zone:'skab',price:null}))});
 const m=state.plan.meals[0];await command('cook',{instanceId:m.instanceId,portions:m.portions,actual:m.need,leftover:null});
 await command('undo-cook',{eventId:state.history[0].id});await command('skip',{instanceId:state.plan.meals[1].instanceId});
 assert.equal((await edge(a,{action:'revoke-member',householdId:hid,userId:b.id})).status,200);
 await command('person-set',{id:'recovery-person',name:'Syntetisk restoreperson'});await command('habit-set',{id:'recovery-habit',habit:{person:'recovery-person',item:'pasta',quantity:10,weekdays:[2],slot:'morgen',from:'2026-12-09',until:''}});await command('habit-consume',{demandId:'recovery-habit@2026-12-09',quantity:10});
 const exported=await edge(a,{action:'export',householdId:hid});assert.equal(exported.status,200);const backup=exported.data;
 check('owner export is consistent and excludes emails, invitations and sessions',()=>{assert.deepEqual(backup.household.state,state);assert.equal(backup.members.length,1);const text=JSON.stringify(backup);assert.ok(!text.includes(a.email)&&!text.includes(b.email)&&!text.includes(invitation.data.token));assert.equal(backup.receipts.length,state.receipts.length);});
 if(process.env.MADLAB_TEST_CATALOG)check('actual source backup preserves new catalogue lot and contract tag',()=>{assert.equal(backup.catalogRelease,'madlab-catalog-2026-12-10-v1');assert.ok(backup.household.state.lots.some(l=>l.item==='ing-kinaradise'));});
 check('actual recurring backup preserves profile, habit, consumption and immutable event',()=>{assert.equal(backup.household.state.routines.consumed['recovery-habit@2026-12-09'].quantity,10);assert.ok(backup.household.state.events.some(e=>e.type==='routine-consumed'));});
 check('actual exported backup keeps immutable manual SKU price facts and materialized recipe history',()=>{assert.equal(backup.household.state.priceBook.skus[recoverySku.id].net.quantity,500);assert.equal(backup.household.state.priceBook.observations[0].priceCents,1200);assert.equal(backup.household.state.history[0].meal.materializationVersion,1);assert.equal(backup.household.state.history[0].meal.inputs.find(i=>i.item==='passata').quantity,200);});
 const password=randomBytes(32).toString('base64url'),sealed=await encryptBackup(backup,password);secrets.push(password);
 const ciphertext=JSON.stringify(sealed);if(process.env.MADLAB_TEST_BACKUP_FILE)await writeFile(process.env.MADLAB_TEST_BACKUP_FILE,ciphertext,{flag:'wx'});
 const opened=await decryptBackup(JSON.parse(ciphertext),password);check('encrypted backup roundtrip preserves complete projection and receipt ledger',()=>assert.deepEqual(opened,backup));
 await assert.rejects(decryptBackup(sealed,'wrong synthetic backup password'));tests.push('wrong backup password denied');
 const started=performance.now();
 const moduleUrl=pathToFileURL(process.env.MADLAB_TEST_PGLITE).href;
 const {PGlite}=await import(moduleUrl+'/dist/index.js');const {pgcrypto}=await import(moduleUrl+'/dist/contrib/pgcrypto.js');db=new PGlite({extensions:{pgcrypto}});
 await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create schema extensions;create extension pgcrypto with schema extensions;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;");
 const migrations=(await readdir(new URL('../../supabase/migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort();
 for(const file of migrations)await db.exec(await readFile(new URL('../../supabase/migrations/'+file,import.meta.url),'utf8'));
 check('all versioned production SQL migrations apply to a fresh isolated PostgreSQL database',()=>assert.equal(migrations.length,9));
 const owner=randomUUID(),outsider=randomUUID(),restoredId=randomUUID();
 await db.query("insert into auth.users values($1,'restored-owner@example.invalid',now()),($2,'outsider@example.invalid',now())",[owner,outsider]);
 const invalidId=randomUUID();await assert.rejects(restorePrivate(db,{...opened,receipts:opened.receipts.slice(1)},{ownerId:owner,householdId:invalidId}),/Missing receipt/);assert.equal((await db.query('select count(*)::int as n from madlab_private.households where id=$1',[invalidId])).rows[0].n,0);tests.push('inconsistent backup restore rolls back the entire target transaction');
 const restored=await restorePrivate(db,opened,{ownerId:owner,householdId:restoredId});
 const row=(await db.query('select state from madlab_private.households where id=$1',[restoredId])).rows[0];
 check('isolated restore preserves exact stock, events, plan, history, revisions and receipts',()=>{assert.deepEqual(row.state,state);assert.equal(restored.membersRestored,1);assert.equal(restored.invitesRestored,0);assert.equal(restored.sessionsRestored,0);});
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
 const actual=(await db.query('select public.madlab_read($1) as value',[restoredId])).rows[0].value;assert.deepEqual(actual.state,state);
 const replay=(await db.query('select public.madlab_commit($1,$2,$3,$4,$5,$6)as value',[restoredId,owner,purchase.id,JSON.stringify({kind:purchase.kind,date:purchase.date,payload:purchase.payload}),purchase.expectedRevision,'{}'])).rows[0].value;
 check('restored receipt replay returns original result without adding stock again',()=>assert.equal(replay.replayed,true));assert.deepEqual((await db.query('select state from madlab_private.households where id=$1',[restoredId])).rows[0].state,state);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[outsider]);await db.exec('set role authenticated');
 await assert.rejects(db.query('select public.madlab_read($1)',[restoredId]),e=>e.code==='42501');tests.push('fresh foreign identity cannot read restored household through actual SQL RPC');
 await assert.rejects(db.query('select * from madlab_private.households'),e=>e.code==='42501');tests.push('authenticated role cannot access restored private tables');await db.exec('reset role');
 check('revoked original member is not reactivated by restore',()=>assert.equal((opened.members??[]).some(m=>m.user_id===b.id),false));
 try{await db.exec('begin;alter table madlab_private.households add column failed_probe boolean;select 1/0;commit;');assert.fail('expected failed migration');}catch{await db.exec('rollback;');}
 const probe=await db.query("select count(*)::int as n from information_schema.columns where table_schema='madlab_private' and table_name='households' and column_name='failed_probe'");
 check('failed transactional schema migration rolls back without losing restored data',()=>assert.equal(probe.rows[0].n,0));assert.deepEqual((await db.query('select state from madlab_private.households where id=$1',[restoredId])).rows[0].state,state);
 const restoreMs=Math.round(performance.now()-started);
 // Compatible code rollback: earlier direct read contract still reads current v2 schema.
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);assert.deepEqual((await db.query('select public.madlab_read($1)as value',[restoredId])).rows[0].value.state,state);tests.push('pre-backup read contract works after new migration and failed-migration rollback');
 for(const actor of[b,c])assert.equal((await edge(actor,{action:'delete',householdId:hid,confirmName:'Synthetic recovery household'})).status,403);
 assert.equal((await edge(a,{action:'delete',householdId:hid,confirmName:'wrong name'})).status,403);
 let deletedByUi=false;
 if(process.env.MADLAB_TEST_BROWSER_URL){
  const {createRequire}=await import('node:module');const require=createRequire(import.meta.url);const {chromium}=require('playwright');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try{const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
   await page.goto(process.env.MADLAB_TEST_BROWSER_URL+'#husstand');await page.locator('#account-panel summary').first().click();await page.locator('#auth-config [name=url]').fill(url);await page.locator('#auth-config [name=key]').fill(anon);await page.getByRole('button',{name:'Gem testforbindelse'}).click();
   await page.locator('#auth-signin [name=email]').fill(a.email);await page.locator('#auth-signin [name=password]').fill(a.password);await page.getByRole('button',{name:'Log ind i testhusstand'}).click();await page.locator('#auth-backup').waitFor({state:'attached'});
   await page.getByText('Krypteret testbackup',{exact:true}).click();await page.locator('#auth-backup [name=passphrase]').fill(password);
   const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Hent krypteret testbackup'}).click();const downloaded=await pending;
   const uiBackup=await decryptBackup(JSON.parse(await readFile(await downloaded.path(),'utf8')),password);assert.deepEqual(uiBackup.household.state,state);tests.push('phone-size owner UI downloads decryptable encrypted backup without plaintext');
   await page.getByText('Slet testhusstand',{exact:true}).click();await page.locator('#auth-delete [name=confirmation]').fill('Synthetic recovery household');await page.getByRole('button',{name:'Slet denne testhusstand',exact:true}).click();await page.getByText('Testhusstanden er slettet. Lokale data er bevaret.',{exact:true}).waitFor();deletedByUi=true;
   assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);tests.push('phone-size owner UI requires typed name and explicit confirmation for deletion');
  }finally{await browser.close();}
 }
 if(!deletedByUi)assert.equal((await edge(a,{action:'delete',householdId:hid,confirmName:'Synthetic recovery household'})).status,200);
 check('explicit owner deletion denies old read/export while non-owners and wrong confirmation cannot delete',()=>assert.ok(true));assert.equal((await edge(a,{action:'read',householdId:hid})).status,403);assert.equal((await edge(a,{action:'export',householdId:hid})).status,403);
 if(process.env.MADLAB_TEST_MANAGEMENT_TOKEN){const ref=new URL(url).hostname.split('.')[0];const result=await fetch('https://api.supabase.com/v1/projects/'+ref+'/database/query',{method:'POST',headers:{Authorization:'Bearer '+process.env.MADLAB_TEST_MANAGEMENT_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query:`select (select count(*) from madlab_private.households where id='${hid}')+(select count(*) from madlab_private.members where household_id='${hid}')+(select count(*) from madlab_private.receipts where household_id='${hid}')+(select count(*) from madlab_private.invites where household_id='${hid}') as remaining`})});assert.ok(result.ok);assert.equal(Number((await result.json())[0].remaining),0);tests.push('actual database deletion cascades household, members, receipts and invitations');}
 const report={passed:tests.length,tests,frontendCommit:process.env.MADLAB_TEST_EXPECTED_FRONTEND??null,backendRuntimeVersion:process.env.MADLAB_TEST_FUNCTION_VERSION??null,backendCodeFingerprint:process.env.MADLAB_TEST_RUNTIME_FINGERPRINT??null,source:'actual approved synthetic HTTPS backend',target:'separate in-process PostgreSQL/PGlite 0.6.3',authTarget:'SQL auth.uid/users compatibility harness; not Supabase Auth service restore',schemaMigrations:migrations.length,restoreMs,backupAgeMs:Date.now()-Date.parse(backup.exportedAt),backupSha256:createHash('sha256').update(ciphertext).digest('hex'),scheduledBackupOrSlaVerified:false,privateDataUsed:false,verifiedAt:new Date().toISOString()};
 if(process.env.MADLAB_TEST_RECOVERY_REPORT)await writeFile(process.env.MADLAB_TEST_RECOVERY_REPORT,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}catch(error){console.error('Recovery acceptance failed:',secrets.reduce((m,s)=>s?m.replaceAll(s,'[REDACTED]'):m,error.message),'completed:',tests.join('; '),'location:',error.stack?.split('\n').slice(-2).join(' '));process.exitCode=1;}
finally{await db?.close();for(const id of users){const r=await fetch(url+'/auth/v1/admin/users/'+id,{method:'DELETE',headers:{apikey:service,Authorization:'Bearer '+service}});if(!r.ok){console.error('Synthetic recovery cleanup failed',r.status);process.exitCode=1;}}}
