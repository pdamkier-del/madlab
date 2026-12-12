import {planWeek,readyWeekSlots} from '../../src/week-planner.js';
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

 await command(a,'settings-set',{fields:{equipment:['Ovn','Pande','Komfur','Stegetermometer']}},'equipment-reviewed');
 await command(a,'plan-confirm',{slots:[{id:'ml-beef-patties',instanceId:'reviewed-meal',portions:3}]},'plan-reviewed');
 state=await read(b);const snapshot=structuredClone(state.plan.meals[0]);
 check('second SQL identity reads exact reviewed recipe snapshot and three portions',()=>{assert.equal(snapshot.id,'ml-beef-patties');assert.equal(snapshot.portions,3);assert.equal(snapshot.sourceVersion,'ordinary-base-v1');});
 await command(b,'purchase',{lines:shoppingRows(state).map(r=>({item:r.item,quantity:r.quantity,zone:'køl',price:null}))},'purchase-reviewed');
 state=await read(a);const beforeLots=structuredClone(state.lots),payload={instanceId:'reviewed-meal',actual:snapshot.need,portions:3,leftover:null};
 check('reviewed recipe without explicit actual raw/drained basis confirmation rejects atomically',()=>assert.throws(()=>applyCommand(state,{id:'basis-missing',kind:'cook',date:'2026-12-11',expectedRevision:state.revision,payload}),/grundlag/));
 const cooked=await command(a,'cook',{...payload,basisConfirmed:true},'cook-reviewed');state=await read(b);
 check('reviewed SQL recipe cook completes once and preserves materialized source snapshot',()=>{assert.equal(state.history.at(-1).meal.sourceVersion,snapshot.sourceVersion);assert.deepEqual(state.history.at(-1).meal.inputs,snapshot.inputs);assert.equal(state.plan.meals[0].status,'completed');});
 const replayCook=await send(b,cooked);check('second SQL identity retry cannot double deduct reviewed meal',()=>assert.equal(replayCook.replayed,true));
 await command(b,'undo-cook',{eventId:cooked.id},'undo-reviewed');state=await read(a);
 check('reviewed recipe SQL undo restores exact compatible lots and active meal',()=>{assert.deepEqual(state.lots,beforeLots);assert.equal(state.plan.meals[0].status,'active');});
 const exportReviewed=(await db.query('select public.madlab_export($1)as value',[hid])).rows[0].value,reviewedTarget=await database(),reviewedOwner=randomUUID();await reviewedTarget.query('insert into auth.users values($1,$2,now())',[reviewedOwner,'reviewed-owner@example.invalid']);await restorePrivate(reviewedTarget,exportReviewed,{ownerId:reviewedOwner,householdId:randomUUID()});
 const awaitedState=(await reviewedTarget.query('select state from madlab_private.households')).rows[0].state;
 check('isolated reviewed recipe recovery preserves snapshot history and compensating undo',()=>assert.deepEqual(parseBackup(JSON.stringify((awaitedState))),state));

 state=await read(a);const plannerBefore=JSON.stringify(state),plannerBeforeLots=structuredClone(state.lots),plannerRequest={version:1,start:'2026-12-11',revision:state.revision,eligibleRecipeIds:['ml-beef-patties'],approvals:{'ml-beef-patties':'approved'},slots:[{id:'optimized-meal',portions:3}]};
 const proposals=planWeek(state,plannerRequest),proposal=proposals.pareto[0]??proposals.alternatives[0];
 check('week planner reads shared SQL state without mutating stock history or revision',()=>{assert.equal(JSON.stringify(state),plannerBefore);assert.ok(proposal);assert.equal(proposal.status,'feasible');});
 const optimizedSlots=readyWeekSlots(state,plannerRequest,proposal.plan);await command(a,'plan-confirm',{slots:optimizedSlots},'optimized-confirm');state=await read(b);
 check('second SQL identity sees the exact independently validated planner ingredient snapshot',()=>{assert.deepEqual(state.plan.meals[0].inputs,proposal.plan.rows[0].meal.inputs);assert.deepEqual(state.lots,plannerBeforeLots);});
 check('stale planner proof cannot reconfirm after shared household revision changes',()=>assert.throws(()=>readyWeekSlots(state,plannerRequest,proposal.plan)));
 const optimizedCook=await command(b,'cook',{instanceId:'optimized-meal',actual:state.plan.meals[0].need,portions:3,leftover:null,basisConfirmed:true},'optimized-cook');const optimizedReplay=await send(a,optimizedCook);state=await read(a);
 check('planner-origin SQL meal cooks and replays once through existing atomic reducer',()=>{assert.equal(optimizedReplay.replayed,true);assert.equal(state.history.filter(e=>e.id===optimizedCook.id).length,1);});
 const optimizedExport=(await db.query('select public.madlab_export($1)as value',[hid])).rows[0].value,optimizedTarget=await database(),optimizedOwner=randomUUID();await optimizedTarget.query('insert into auth.users values($1,$2,now())',[optimizedOwner,'optimized-owner@example.invalid']);await restorePrivate(optimizedTarget,optimizedExport,{ownerId:optimizedOwner,householdId:randomUUID()});const optimizedRestored=(await optimizedTarget.query('select state from madlab_private.households')).rows[0].state;
 check('planner-origin history and immutable inputs recover into an isolated PostgreSQL target',()=>assert.deepEqual(parseBackup(JSON.stringify(optimizedRestored)),state));
 await command(a,'undo-cook',{eventId:optimizedCook.id},'optimized-undo');state=await read(b);
 check('planner-origin SQL undo restores the exact source lots and active dish',()=>{assert.deepEqual(state.lots,plannerBeforeLots);assert.equal(state.plan.meals[0].status,'active');});
 const fingerprint=(await readFile(new URL('../../supabase/functions/household/index.ts',import.meta.url),'utf8')).match(/^const runtimeFingerprint='([^']+)'/)[1];const report={verifiedAt:new Date().toISOString(),sourceFingerprint:fingerprint,passed:checks.length,checks,scope:'Four isolated in-process PostgreSQL/PGlite0.6.3 databases; real SQL migrations/RPC plus candidate JS reducer with synthetic auth.uid fixtures. Not actual hosted Edge/HTTPS/Auth or recipe/safety release.',privateDataUsed:false};await writeFile(new URL('recipe-batch-sql-report.json',import.meta.url),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}catch(error){console.error(error);process.exitCode=1;}finally{for(const db of databases)await db.close();}
