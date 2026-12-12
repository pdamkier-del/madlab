import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
export async function hosted(){
 const url=process.env.MADLAB_TEST_URL,anon=process.env.MADLAB_TEST_ANON_KEY,service=process.env.MADLAB_TEST_SERVICE_KEY;
 if(!url||!anon||!service||process.env.MADLAB_TEST_APPROVED!=='synthetic-only-free-eu-central-1')throw Error('Explicit approved synthetic test environment required');
 const users=[],tokens=new Map(),secrets=[anon,service];
 const request=async(path,body,token,key=anon)=>{const response=await fetch(url+path,{method:body===undefined?'GET':'POST',headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});return {status:response.status,data:await response.json(),fingerprint:response.headers.get('x-madlab-runtime')};};
 const edge=async(id,body)=>{const result=await request('/functions/v1/household',body,tokens.get(id));assert.equal(result.fingerprint,process.env.MADLAB_TEST_RUNTIME_FINGERPRINT);return result;};
 try{
 const frontend=await fetch(process.env.MADLAB_TEST_BROWSER_URL+'version.json',{cache:'no-store'});assert.equal((await frontend.json()).commit,process.env.MADLAB_TEST_EXPECTED_FRONTEND);
 for(let i=0;i<3;i++){const email='madlab-rollout-'+randomUUID()+'@example.invalid',password=randomBytes(24).toString('base64url');secrets.push(password);const created=await request('/auth/v1/admin/users',{email,password,email_confirm:true},service,service);assert.equal(created.status,200);users.push({id:created.data.id,email,password});const login=await request('/auth/v1/token?grant_type=password',{email,password},'');assert.equal(login.status,200);tokens.set(created.data.id,login.data.access_token);secrets.push(login.data.access_token);}
 const [a,b,outsider]=users.map(x=>x.id),create=await edge(a,{action:'create',name:'Synthetic rollout fixture'});assert.equal(create.status,200);const hid=create.data.id,invite=await edge(a,{action:'invite',householdId:hid,email:users[1].email});assert.equal(invite.status,200);assert.equal((await edge(b,{action:'join',token:invite.data.token})).status,200);
 const read=async(id)=>{const result=await edge(id,{action:'read',householdId:hid});assert.equal(result.status,200);return result.data.state;};
 const send=async(id,command)=>{const result=await edge(id,{action:'command',householdId:hid,command});assert.equal(result.status,200,'Actual Edge command rejected: '+command.kind+' / '+JSON.stringify(result.data));return result.data;};
 const command=async(id,kind,payload,key)=>{const c={id:key,kind,date:'2026-12-12',expectedRevision:(await read(id)).revision,payload};await send(id,c);return c;};
 const cleanup=async()=>{for(const u of users){const response=await fetch(url+'/auth/v1/admin/users/'+u.id,{method:'DELETE',headers:{apikey:service,Authorization:'Bearer '+service}});assert.equal(response.ok,true,'Synthetic user cleanup failed');}};
 return {a,b,outsider,hid,read,send,command,edge,cleanup,secrets,actors:users,url,anon};
 }catch(error){for(const u of users)await fetch(url+'/auth/v1/admin/users/'+u.id,{method:'DELETE',headers:{apikey:service,Authorization:'Bearer '+service}});throw Error(secrets.reduce((m,s)=>s?m.replaceAll(s,'[REDACTED]'):m,error.message));}
}
