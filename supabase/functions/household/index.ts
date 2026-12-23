const runtimeFingerprint='sha256:1d3b22a11f85dec5f35de810cba6aa32d6323fbd484eda367aab7468ae2fac5f';
import {shape} from '../../../src/contracts.js';
import {applyCommand,commandKinds} from '../../../src/household.js';
import {parseBackup} from '../../../src/storage.js';

const url=Deno.env.get('SUPABASE_URL')!;
const anon=Deno.env.get('SUPABASE_ANON_KEY')!;
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const allowed=new Set(['http://127.0.0.1:3019','http://127.0.0.1:3020','http://127.0.0.1:3021','http://127.0.0.1:3022','http://127.0.0.1:3023','http://127.0.0.1:3024','http://localhost:3000','https://pdamkier-del.github.io','https://madlab-household-test.onrender.com']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
class ApiError extends Error {constructor(public status:number,message:string){super(message);}}
async function rpc(name:string,args:unknown,token:string,key=anon){
 const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(args)});
 const raw=await r.text();const data=raw?JSON.parse(raw):null;
 if(!r.ok){const code=data?.code;throw new ApiError(code==='P0003'?429:code==='40001'?409:code==='42501'?403:400,code==='P0003'?'Synthetic quota reached; wait or export for operator review':code==='40001'?'Revision conflict':code==='42501'?'Forbidden':'Request rejected');}
 return data;
}
Deno.serve(async req=>{
 const origin=req.headers.get('origin');const cors=origin&&allowed.has(origin)?{'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-region','Access-Control-Allow-Methods':'POST, OPTIONS'}:{};
 const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store','X-Madlab-Runtime':runtimeFingerprint}});
 if(origin&&!allowed.has(origin))return response({error:'Origin not allowed'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return response({error:'Method not allowed'},405);
 try{
  const authorization=req.headers.get('authorization')??'';
  if(!authorization.startsWith('Bearer '))throw new ApiError(401,'Authentication required');
  const token=authorization.slice(7);
  const userResponse=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,Authorization:authorization}});
  if(!userResponse.ok)throw new ApiError(401,'Authentication required');
  const user=await userResponse.json();if(!uuid.test(user.id)||!user.email_confirmed_at||user.is_anonymous===true)throw new ApiError(401,'Authentication required');
  const text=await req.text();if(text.length>1000000)throw new ApiError(413,'Request too large');
  const body=JSON.parse(text);
  const fields:Record<string,string[]>={create:['name'],list:[],join:['token'],export:['householdId'],delete:['householdId','confirmName'],members:['householdId'],read:['householdId'],revision:['householdId'],invite:['householdId','email'],'revoke-member':['householdId','userId'],'revoke-invite':['householdId','inviteId'],command:['householdId','command']};
  if(!body||typeof body.action!=='string'||!Object.hasOwn(fields,body.action))throw new ApiError(400,'Unknown action');
  shape(body,['action',...fields[body.action]],['action',...fields[body.action]]);
  const hid=body.householdId;
  if(!['create','list','join'].includes(body.action)&&!uuid.test(hid??''))throw new ApiError(400,'Invalid household');
  switch(body.action){
   case 'create':return response({id:await rpc('madlab_create_household',{p_name:body.name},token)});
   case 'list':return response(await rpc('madlab_list_households',{},token));
   case 'export':return response(await rpc('madlab_export',{p_household:hid},token));
   case 'delete':return response(await rpc('madlab_delete_household',{p_household:hid,p_name:body.confirmName},token));
   case 'members':return response(await rpc('madlab_members',{p_household:hid},token));
   case 'revision':return response(await rpc('madlab_revision',{p_household:hid},token));
   case 'read':return response(await rpc('madlab_read',{p_household:hid},token));
   case 'invite':return response(await rpc('madlab_invite',{p_household:hid,p_email:body.email},token));
   case 'join':return response({id:await rpc('madlab_join',{p_token:body.token},token)});
   case 'revoke-member':return response(await rpc('madlab_revoke_member',{p_household:hid,p_user:body.userId},token));
   case 'revoke-invite':return response(await rpc('madlab_revoke_invite',{p_household:hid,p_invite:body.inviteId},token));
   case 'command':{
    const current=await rpc('madlab_read',{p_household:hid},token);
    const state=parseBackup(JSON.stringify(current.state));
    const command=structuredClone(body.command);
    // Synthetic provider clocks are server-owned. Replays use the stored clock,
    // while all other fields still pass the existing immutable receipt check.
    if(['goma-setup','goma-reserve','goma-finish'].includes(command?.kind)){
     const receipt=state.receipts.find(r=>r.id===command.id);
     const original=receipt?JSON.parse(receipt.fingerprint):null;
     command.payload.now=original?.payload.now??Math.floor(Date.now()/1000);
     command.date=original?.date??new Date().toISOString().slice(0,10);
    }
    if(!commandKinds.includes(command?.kind))throw new ApiError(400,'Unknown command');
    const next=applyCommand(state,command);
    parseBackup(JSON.stringify(next));
    // Never use actor/state supplied by the caller. The privileged boundary gets
    // only getUser's actor and the server-computed reducer result.
    return response(await rpc('madlab_commit',{p_household:hid,p_actor:user.id,p_command:command.id,
     p_request:{kind:command.kind,date:command.date,payload:command.payload},p_expected:command.expectedRevision,p_state:next},service,service));
   }
   default:throw new ApiError(400,'Unknown action');
  }
 }catch(error){
  if(error instanceof ApiError)return response({error:error.message},error.status);
  if(error instanceof SyntaxError)return response({error:'Invalid JSON'},400);
  const message=error instanceof Error?error.message:'';
  if(message.includes('anden fane')||message.includes('ikke længere aktivt'))return response({error:'Revision conflict'},409);
  return response({error:'Command rejected'},400);
 }
});
