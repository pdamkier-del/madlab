import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {blank} from '../../src/storage.js';
import {shoppingRows} from '../../src/shopping.js';
import {recipes} from '../../src/data.js';
const url=process.env.MADLAB_TEST_URL,anon=process.env.MADLAB_TEST_ANON_KEY,service=process.env.MADLAB_TEST_SERVICE_KEY;
if(!url||!anon||!service)throw Error('Explicit synthetic-test credentials required');
if(process.env.MADLAB_TEST_APPROVED!=='synthetic-only-free-eu-central-1')throw Error('Synthetic test guard missing');
const tests=[],users=[],secrets=[anon,service],removed=new Set();
const check=(name,fn)=>{fn();tests.push(name);};
async function request(path,body,token,key=anon,extra={}){
 const r=await fetch(url+path,{method:body===undefined?'GET':'POST',headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json',...extra},body:body===undefined?undefined:JSON.stringify(body)});
 if(path==='/functions/v1/household'&&process.env.MADLAB_TEST_RUNTIME_FINGERPRINT)assert.equal(r.headers.get('x-madlab-runtime'),process.env.MADLAB_TEST_RUNTIME_FINGERPRINT,'Unexpected backend code fingerprint');
 let data;try{data=await r.json();}catch{data=null;}return{status:r.status,data};
}
const edge=(user,body,extra={})=>request('/functions/v1/household',body,user?.token,anon,{'x-region':'eu-central-1',...extra});
const rpc=(user,name,body,key=anon)=>request('/rest/v1/rpc/'+name,body,user?.token,key);
const command=(state,kind,payload,id=randomUUID())=>({id,kind,date:'2026-12-09',expectedRevision:state.revision,payload});
async function account(label,existingEmail){
 const email=existingEmail??'madlab-'+label+'-'+randomUUID()+'@example.invalid',password=randomBytes(24).toString('base64url');
 const r=await request('/auth/v1/admin/users',{email,password,email_confirm:true},service,service);
 assert.equal(r.status,200,'synthetic account create failed');users.push(r.data.id);
 const login=await request('/auth/v1/token?grant_type=password',{email,password});
 assert.equal(login.status,200,'synthetic password login failed');secrets.push(password,login.data.access_token);return{id:r.data.id,email,password,token:login.data.access_token};
}
let report;
let frontend=null;
try{
 if(process.env.MADLAB_TEST_EXPECTED_FRONTEND){const frontendUrl=process.env.MADLAB_TEST_BROWSER_URL;if(!frontendUrl?.startsWith('https://'))throw Error('Actual HTTPS frontend required');const r=await fetch(frontendUrl+'version.json',{cache:'no-store'});assert.equal(r.status,200);frontend={url:frontendUrl,commit:(await r.json()).commit};assert.equal(frontend.commit,process.env.MADLAB_TEST_EXPECTED_FRONTEND,'Wait for exact deployed frontend');}
 const a=await account('a'),b=await account('b'),c=await account('c');
 const signup=await request('/auth/v1/signup',{email:'unregistered-'+randomUUID()+'@example.invalid',password:randomBytes(24).toString('base64url')});check('public signup remains closed for invite-only synthetic test',()=>assert.match(signup.data.error_code??signup.data.msg??signup.data.message??'',/signup_disabled|signups not allowed/i));
 const noAuth=await edge(null,{action:'list'});check('anonymous request denied',()=>assert.equal(noAuth.status,401));
 const badAuth=await edge({token:'invalid'},{action:'list'});check('invalid token denied',()=>assert.equal(badAuth.status,401));
 const badOrigin=await edge(a,{action:'list'},{origin:'https://example.invalid'});check('unapproved browser origin denied',()=>assert.equal(badOrigin.status,403));
 const forgedCreate=await edge(a,{action:'create',name:'Synthetic A',state:{revision:999}});check('foreign create snapshot rejected',()=>assert.equal(forgedCreate.status,400));
 const created=await edge(a,{action:'create',name:'Synthetic A'});assert.equal(created.status,200,'create household failed');const hid=created.data.id;
 const other=await edge(c,{action:'create',name:'Synthetic C'});assert.equal(other.status,200);
 let read=await edge(a,{action:'read',householdId:hid});assert.equal(read.status,200);check('household starts from server blank',()=>assert.deepEqual(read.data.state,blank()));
 const denied=await edge(c,{action:'read',householdId:hid});check('other household cannot read by guessed id',()=>assert.equal(denied.status,403));
 const directRead=await rpc(c,'madlab_read',{p_household:hid});check('direct RPC read enforces household membership',()=>assert.equal(directRead.status,403));
 const directWrite=await rpc(a,'madlab_commit',{p_household:hid,p_actor:a.id,p_command:'forged',p_request:{},p_expected:0,p_state:{}});check('authenticated browser cannot invoke privileged write RPC',()=>assert.equal(directWrite.status,403));
 for(const actor of [null,c]){const raw=await request('/rest/v1/households?select=*',undefined,actor?.token,anon,{'Accept-Profile':'madlab_private'});check(actor?'other household cannot access private tables':'anonymous cannot access private tables',()=>assert.ok([401,403,404,406].includes(raw.status)));}
 const invite=await edge(a,{action:'invite',householdId:hid,email:b.email});assert.equal(invite.status,200,'invite failed');
 const wrongRecipient=await edge(c,{action:'join',token:invite.data.token});check('invite bound to verified recipient identity',()=>assert.equal(wrongRecipient.status,403));
 const joined=await edge(b,{action:'join',token:invite.data.token});check('intended verified recipient joins',()=>assert.equal(joined.data.id,hid));
 const used=await edge(b,{action:'join',token:invite.data.token});check('invite one-use enforced',()=>assert.equal(used.status,403));
 const deniedInvite=await edge(b,{action:'invite',householdId:hid,email:c.email});check('member cannot mint owner invitations',()=>assert.equal(deniedInvite.status,403));
 const invitation2=await edge(a,{action:'invite',householdId:hid,email:c.email});assert.equal(invitation2.status,200);
 assert.equal((await edge(a,{action:'revoke-invite',householdId:hid,inviteId:invitation2.data.id})).status,200);
 const revokedInvite=await edge(c,{action:'join',token:invitation2.data.token});check('revoked invite rejected',()=>assert.equal(revokedInvite.status,403));
 if(process.env.MADLAB_TEST_INVENTORY){const {inventoryApi}=await import('./inventory-api.mjs');await inventoryApi({edge,a,b,c,check});}
 if(process.env.MADLAB_TEST_RECURRING){const {recurringApi}=await import('./recurring-api.mjs');await recurringApi({edge,a,b,c,check});}
 if(process.env.MADLAB_TEST_CATALOG){const {catalogApi}=await import('./catalog-api.mjs');await catalogApi({edge,a,b,c,check});}
 if(process.env.MADLAB_TEST_PRICING){const {pricingApi}=await import('./pricing-api.mjs');await pricingApi({edge,a,b,c,check});}
 const slots=recipes.slice(0,2).map((r,i)=>({id:r.id,portions:i+2,instanceId:randomUUID()}));
 const unsafePlan=command(read.data.state,'plan-confirm',{slots:[{...slots[0],instanceId:'x" onclick=alert(1)'}]});const unsafePlanResult=await edge(a,{action:'command',householdId:hid,command:unsafePlan});check('R01 executable meal identity rejected by actual API',()=>assert.equal(unsafePlanResult.status,400));
 const forgedMeal=command(read.data.state,'plan-confirm',{slots:[{...slots[0],name:'injected',need:{}}]});assert.equal((await edge(a,{action:'command',householdId:hid,command:forgedMeal})).status,400);check('R01 arbitrary meal metadata rejected by actual API',()=>assert.ok(true));
 const planCommand=command(read.data.state,'plan-confirm',{slots});let result=await edge(a,{action:'command',householdId:hid,command:planCommand});assert.equal(result.status,200,'server plan command failed');let state=result.data.state;
 const lines=shoppingRows(state).map(row=>({item:row.item,quantity:row.quantity,zone:'køl',price:null}));const buy=command(state,'purchase',{lines});
 const forgedActor=await edge(b,{action:'command',householdId:hid,command:{...buy,actor:c.id}});check('foreign command actor rejected',()=>assert.equal(forgedActor.status,400));
 for(const field of ['id','date','actor','state']){const malicious={...buy,payload:{...buy.payload,[field]:'injected'}};const denied=await edge(b,{action:'command',householdId:hid,command:malicious});check('foreign purchase '+field+' rejected',()=>assert.equal(denied.status,400));}
 for(const field of ['id','date','actor','state']){const malicious={...buy,payload:{lines:[{...lines[0],[field]:'injected'}]}};const denied=await edge(b,{action:'command',householdId:hid,command:malicious});check('foreign purchase line '+field+' rejected',()=>assert.equal(denied.status,400));}
 const unchanged=await edge(a,{action:'read',householdId:hid});check('rejected envelope leaves state unchanged',()=>assert.deepEqual(unchanged.data.state,state));
 result=await edge(b,{action:'command',householdId:hid,command:buy});assert.equal(result.status,200,'purchase command failed');state=result.data.state;const purchased=structuredClone(state);
 const purchaseEvent=state.events.find(e=>e.id===buy.id);check('actor and committed time are set by server after rejecting forged actor',()=>{assert.equal(purchaseEvent.actor,b.id);assert.ok(Math.abs(Date.now()-Date.parse(purchaseEvent.committedAt))<300000);});
 check('confirmed purchase adds actual quantities atomically',()=>assert.equal(state.lots.length,lines.length));
 const retry=await edge(b,{action:'command',householdId:hid,command:buy});check('purchase retry returns receipt without adding stock',()=>{assert.equal(retry.status,200);assert.equal(retry.data.replayed,true);assert.deepEqual(retry.data.state.lots,state.lots);});
 const changed={...buy,payload:{lines:lines.map((l,i)=>i?l:{...l,quantity:l.quantity+1})}};
 const reused=await edge(b,{action:'command',householdId:hid,command:changed});check('command ID reuse with different payload rejected',()=>assert.equal(reused.status,400));
 const meal=state.plan.meals[0];const payload={instanceId:meal.instanceId,portions:meal.portions,actual:meal.need,leftover:null};
 const race=await Promise.all([edge(a,{action:'command',householdId:hid,command:command(state,'cook',payload)}),edge(b,{action:'command',householdId:hid,command:command(state,'cook',payload)})]);
 check('two independent sessions cannot complete same meal twice',()=>{assert.equal(race.filter(r=>r.status===200).length,1);assert.ok(race.some(r=>[400,409].includes(r.status)));});
 read=await edge(a,{action:'read',householdId:hid});state=read.data.state;check('completion and lot deduction share one revision',()=>{assert.equal(state.revision,purchased.revision+1);assert.equal(state.history.length,1);assert.equal(state.plan.meals[0].status,'completed');});
 const undo=command(state,'undo-cook',{eventId:state.history[0].id});result=await edge(a,{action:'command',householdId:hid,command:undo});assert.equal(result.status,200,'undo failed');state=result.data.state;
 check('compensating undo restores actual stock',()=>assert.deepEqual([...state.lots].sort((a,b)=>a.id.localeCompare(b.id)),[...purchased.lots].sort((a,b)=>a.id.localeCompare(b.id))));
 const shortage=command(state,'cook',{...payload,actual:Object.fromEntries(Object.keys(meal.need).map(id=>[id,1e8]))});const insufficient=await edge(a,{action:'command',householdId:hid,command:shortage});check('shortage rejects whole mutation',()=>assert.equal(insufficient.status,400));
 const afterShort=await edge(a,{action:'read',householdId:hid});check('shortage leaves state unchanged',()=>assert.deepEqual(afterShort.data.state,state));
 const skipped=await edge(a,{action:'command',householdId:hid,command:command(state,'skip',{instanceId:meal.instanceId})});assert.equal(skipped.status,200);check('skip does not consume stock',()=>assert.deepEqual(skipped.data.state.lots,state.lots));
 const requestBody={kind:buy.kind,date:buy.date,payload:buy.payload};
 if(process.env.MADLAB_TEST_MANAGEMENT_TOKEN){
  // Administrative test orchestration only. No timing hooks in the deployed API.
  const marker='madlab-race-'+randomUUID();
  async function sql(query){const r=await fetch('https://api.supabase.com/v1/projects/'+new URL(url).hostname.split('.')[0]+'/database/query',{method:'POST',headers:{Authorization:'Bearer '+process.env.MADLAB_TEST_MANAGEMENT_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query})});assert.ok(r.ok,'private SQL orchestration failed');return r.json();}
  const holding=sql(`begin;set local application_name='${marker}';select set_config('request.jwt.claim.sub','${a.id}',true);select public.madlab_revoke_member('${hid}','${b.id}');select pg_sleep(4);commit;`).catch(error=>({orchestrationError:error}));
  let sleeping=false;for(let i=0;i<30;i++){const rows=await sql(`select exists(select 1 from pg_stat_activity where application_name='${marker}' and wait_event='PgSleep') as sleeping`);if(rows[0]?.sleeping){sleeping=true;break;}await new Promise(r=>setTimeout(r,100));}
  assert.equal(sleeping,true,'revoke transaction lock was not observed');
  const pending=rpc({token:service},'madlab_commit',{p_household:hid,p_actor:b.id,p_command:buy.id,p_request:requestBody,p_expected:buy.expectedRevision,p_state:{}},service);
  let waiting=false;for(let i=0;i<20;i++){const rows=await sql(`select exists(select 1 from pg_stat_activity where wait_event_type='Lock' and query like '%madlab_commit%' and pid<>pg_backend_pid()) as waiting`);if(rows[0]?.waiting){waiting=true;break;}await new Promise(r=>setTimeout(r,50));}
  const queued=await pending;const held=await holding;if(held.orchestrationError)throw held.orchestrationError;
  check('queued receipt retry waits for revocation lock and is denied after commit',()=>{assert.equal(waiting,true);assert.equal(queued.status,403);});
 }else{const revoke=await edge(a,{action:'revoke-member',householdId:hid,userId:b.id});assert.equal(revoke.status,200);}

 const revokedRead=await edge(b,{action:'read',householdId:hid});check('still-valid JWT loses read access after membership revocation',()=>assert.equal(revokedRead.status,403));
 const revokedRetry=await edge(b,{action:'command',householdId:hid,command:buy});check('revoked member cannot retrieve old purchase receipt through Edge',()=>assert.equal(revokedRetry.status,403));
 const sqlRetry=await rpc({token:service},'madlab_commit',{p_household:hid,p_actor:b.id,p_command:buy.id,p_request:requestBody,p_expected:buy.expectedRevision,p_state:{}},service);
 check('SQL checks membership before receipt return under household lock',()=>assert.equal(sqlRetry.status,403));
 const deleted=await fetch(url+'/auth/v1/admin/users/'+b.id,{method:'DELETE',headers:{apikey:service,Authorization:'Bearer '+service}});assert.equal(deleted.status,200);removed.add(b.id);const replacement=await account('replacement',b.email);const cannotReuse=await edge(replacement,{action:'join',token:invite.data.token});check('deleted/recreated identity cannot reuse a consumed invitation',()=>assert.equal(cannotReuse.status,403));
 if(process.env.MADLAB_TEST_BROWSER_URL&&!process.env.MADLAB_TEST_API_ONLY){
  b.token=replacement.token;b.password=replacement.password;b.id=replacement.id;
  const {createRequire}=await import('node:module');const require=createRequire(import.meta.url);const {chromium}=require('playwright');
  const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--no-sandbox']});
  try {
   const contextA=await browser.newContext({viewport:{width:1440,height:1000}}),contextB=await browser.newContext({viewport:{width:390,height:844}});
   const pageA=await contextA.newPage(),pageB=await contextB.newPage();
   const errors=[];for(const p of [pageA,pageB])p.on('pageerror',e=>errors.push(e.message));
   async function connect(page,user){
    await page.goto(process.env.MADLAB_TEST_BROWSER_URL+'#husstand');await page.locator('#account-panel h2').waitFor();
    await page.locator('#account-panel summary').click();await page.locator('#auth-config [name=url]').fill(url);await page.locator('#auth-config [name=key]').fill(anon);await page.getByRole('button',{name:'Gem testforbindelse'}).click();
    await page.locator('#auth-signin [name=email]').fill(user.email);await page.locator('#auth-signin [name=password]').fill(user.password);await page.getByRole('button',{name:'Log ind i testhusstand'}).click();await page.locator('#auth-create').waitFor();
   }
   await connect(pageA,a);await connect(pageB,b);
   await pageA.locator('#auth-create [name=name]').fill('Synthetic browser household');await pageA.getByRole('button',{name:'Opret testhusstand',exact:true}).click();await pageA.locator('#auth-invite').waitFor();
   await pageA.locator('#auth-invite [name=email]').fill(b.email);await pageA.getByRole('button',{name:'Opret invitation',exact:true}).click();await pageA.locator('#auth-invite-token').waitFor();const token=await pageA.locator('#auth-invite-token').inputValue();
   await pageB.locator('#auth-join [name=token]').fill(token);await pageB.getByRole('button',{name:'Deltag med invitation'}).click();await pageB.locator('#auth-household option').filter({hasText:'Synthetic browser household'}).waitFor({state:'attached'});
   const joinedValue=await pageB.locator('#auth-household').inputValue();check('desktop owner and phone-size member log in and join through real UI',()=>assert.ok(joinedValue.length>0));
   if(process.env.MADLAB_TEST_SHARED_UI){const {sharedUi}=await import('./shared-ui.mjs');await sharedUi({pageA,pageB,contextA,contextB,read:async()=>(await edge(a,{action:'read',householdId:joinedValue})).data.state,check,connect,a,b});}
   if(process.env.MADLAB_TEST_RECURRING){const {recurringUi}=await import('./recurring-ui.mjs');await recurringUi({pageA,pageB,read:async()=>(await edge(a,{action:'read',householdId:joinedValue})).data.state,check});}
   if(process.env.MADLAB_TEST_CATALOG){const {catalogUi}=await import('./catalog-ui.mjs');await catalogUi({pageA,pageB,read:async()=>(await edge(a,{action:'read',householdId:joinedValue})).data.state,check});}
   if(process.env.MADLAB_TEST_PRICING){const {pricingUi}=await import('./pricing-ui.mjs');await pricingUi({pageA,pageB,read:async()=>(await edge(a,{action:'read',householdId:joinedValue})).data.state,check});}
   await pageA.selectOption('#auth-household',{label:'Synthetic browser household · Ejer'});
   // Refresh the member list by selecting another household, then the browser household.
   const options=await pageA.locator('#auth-household option').evaluateAll(nodes=>nodes.map(n=>({value:n.value,text:n.textContent})));
   const browserId=options.find(o=>o.text.includes('Synthetic browser household')).value;
   await pageA.selectOption('#auth-household','');await pageA.locator('#auth-household:not([disabled])').waitFor();await pageA.selectOption('#auth-household',browserId);
   if(process.env.MADLAB_TEST_SHARED_UI){await pageB.locator('#auth-synthetic-confirm').check();await pageB.getByRole('button',{name:'Åbn fælles testdata',exact:true}).click();await pageB.locator('.local-mode[role=note]').filter({hasText:'Synkroniseret'}).waitFor();await pageB.getByRole('navigation',{name:'Hovedmenu'}).getByRole('link',{name:'Ugeplan',exact:true}).click();await pageB.locator('[data-meal]').first().waitFor();}
   let conflictCommands=0,downloads=0;
   if(process.env.MADLAB_TEST_SHARED_UI){
    // Leave B open in a real conflict before owner revocation. No fresh login.
    await pageB.getByRole('navigation',{name:'Hovedmenu'}).getByRole('link',{name:'Indkøb',exact:true}).click();
    await contextB.setOffline(true);await pageB.getByText('Tilføj eller ret en vare',{exact:true}).click();const f=pageB.locator('#manual-add');await f.locator('[name=item]').selectOption('ris');await f.locator('[name=quantity]').fill('321');await f.locator('[name=note]').fill('synthetic conflict secret');await f.getByRole('button').click();await pageB.locator('.local-mode').filter({hasText:'Offline'}).waitFor();
    const before=(await edge(a,{action:'read',householdId:browserId})).data.state;assert.equal((await edge(a,{action:'command',householdId:browserId,command:command(before,'journal-set',{text:'synthetic foreign revision'})})).status,200);
    await contextB.setOffline(false);await pageB.locator('.local-mode').filter({hasText:'Konflikt'}).waitFor();await pageB.locator('[data-sync=export]').waitFor();
    pageB.on('request',req=>{if(req.url().endsWith('/functions/v1/household')&&req.postDataJSON()?.action==='command')conflictCommands++;});pageB.on('download',()=>downloads++);
   }
   await pageA.getByRole('button',{name:'Fjern medlem'}).waitFor();await pageA.getByRole('button',{name:'Fjern medlem'}).click();await pageA.getByRole('button',{name:'Fjern medlem'}).waitFor({state:'detached'});
   if(process.env.MADLAB_TEST_SHARED_UI){await pageB.getByRole('heading',{name:'Fælles data er låst',exact:true}).waitFor();check('R03a actual owner revocation during active member conflict is detected by polling without login or queue upload',()=>{assert.equal(conflictCommands,0);});
    await pageB.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    assert.equal(await pageB.locator('[data-sync=export],[data-sync=discard]').count(),0);assert.ok(!(await pageB.locator('main').innerText()).includes('synthetic conflict secret'));
    // Exercise the real handler despite a forged stale button: engine must deny.
    await pageB.evaluate(()=>{const b=document.createElement('button');b.dataset.sync='export';b.textContent='Synthetic stale export';document.body.append(b);});await pageB.getByRole('button',{name:'Synthetic stale export'}).click();await pageB.locator('dialog [name=password]').fill('synthetic pending passphrase');await pageB.getByRole('button',{name:'Hent krypteret fil',exact:true}).click();await pageB.locator('dialog [role=status]').filter({hasText:'Frisk online adgang'}).waitFor();assert.equal(downloads,0);await pageB.getByRole('button',{name:'Annullér',exact:true}).click();
    const retained=await pageB.evaluate(()=>new Promise((resolve,reject)=>{const r=indexedDB.open('madlab.household-outbox',1);r.onsuccess=()=>{const t=r.result.transaction('households'),q=t.objectStore('households').getAll();q.onsuccess=()=>{resolve(q.result.some(v=>v.status==='locked'&&v.remote===null&&v.queue.some(c=>c.payload.note==='synthetic conflict secret')));r.result.close();};q.onerror=()=>reject(q.error);};}));
    check('R03b locked conflict masks UI and blocks real export handler while durable queue remains intact',()=>assert.equal(retained,true));await pageB.getByRole('link',{name:'Data og indstillinger'}).click();await pageB.getByRole('button',{name:'Tilbage til lokale data',exact:true}).click();}

   await pageB.selectOption('#auth-household','');await pageB.locator('#auth-household:not([disabled])').waitFor();await pageB.selectOption('#auth-household',browserId);await pageB.getByText('Du har ikke adgang til denne handling.',{exact:true}).waitFor();
   assert.deepEqual(errors,[]);const denial=await pageB.locator('#account-panel [role=status]').innerText();check('owner revocation is enforced in member UI without a new login',()=>assert.equal(denial,'Du har ikke adgang til denne handling.'));
   for(const p of [pageA,pageB])assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await contextA.close();await contextB.close();
  }finally{await browser.close();}
 }
 report={frontend,backendCodeFingerprint:process.env.MADLAB_TEST_RUNTIME_FINGERPRINT??null,backendRuntimeVersion:process.env.MADLAB_TEST_FUNCTION_VERSION??null,passed:tests.length,tests,scope:'synthetic-only',actualHttps:true,independentSessions:3,privateDataUsed:false};
 if(process.env.MADLAB_TEST_REPORT)writeFileSync(process.env.MADLAB_TEST_REPORT,JSON.stringify({...report,verifiedAt:new Date().toISOString()},null,2)+'\n');
 console.log(JSON.stringify(report));
}catch(error){console.error('Backend acceptance failed:',secrets.reduce((m,s)=>s?m.replaceAll(s,'[REDACTED]'):m,error.message),'completed checks:',tests.join('; '),'location:',error.stack?.split('\n').slice(-2).join(' '));process.exitCode=1;}
finally{
 for(const id of users){if(removed.has(id))continue;const r=await fetch(url+'/auth/v1/admin/users/'+id,{method:'DELETE',headers:{apikey:service,Authorization:'Bearer '+service}});if(!r.ok){console.error('Synthetic fixture cleanup failed',r.status,(await r.json()).msg??'');process.exitCode=1;}}
}
