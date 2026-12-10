import {catalogRelease} from '../src/data.js';
import {parseBackup} from '../src/storage.js';
const canonical=value=>JSON.stringify(value,(_,v)=>v&&!Array.isArray(v)&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Operator-only: use a NEW isolated database. No HTTP restore endpoint exists.
// Auth identities/sessions/invites are deliberately never restored from a file.
export async function restorePrivate(db,backup,{ownerId,householdId}){
 if(!uuid.test(ownerId)||!uuid.test(householdId)||ownerId===backup?.household?.owner_id||backup?.format!=='madlab-private-database'||backup.version!==1)throw Error('Invalid restore envelope');
 if(backup.catalogRelease!==undefined&&backup.catalogRelease!==catalogRelease)throw Error('Unsupported catalog release; retain original backup');
 const state=parseBackup(JSON.stringify(backup.household?.state));
 if(backup.household.revision!==state.revision||!Array.isArray(backup.receipts)||!Array.isArray(backup.members)
  ||backup.members.filter(m=>m.role==='owner'&&m.user_id===backup.household.owner_id).length!==1)throw Error('Inconsistent backup');
 const versions=(await db.query('select version from madlab_private.schema_migrations order by version')).rows.map(r=>r.version);
 if(JSON.stringify(versions)!==JSON.stringify(backup.schemaVersions))throw Error('Migrate isolated target to the exact backup schema first');
 return db.transaction(async tx=>{
  const occupied=await tx.query('select count(*)::int as n from madlab_private.households');if(occupied.rows[0].n!==0)throw Error('Restore requires an isolated empty target database');
  const owner=await tx.query('select id from auth.users where id=$1 and email_confirmed_at is not null',[ownerId]);
  if(owner.rows.length!==1)throw Error('Explicit newly verified owner required');
  await tx.query('insert into madlab_private.households(id,owner_id,name,revision,state,created_at)values($1,$2,$3,$4,$5,$6)',
   [householdId,ownerId,(backup.household.name+' · gendannet').slice(0,80),state.revision,JSON.stringify(state),backup.household.created_at]);
  await tx.query("insert into madlab_private.members values($1,$2,'owner')",[householdId,ownerId]);
  for(const r of backup.receipts){
   const projectionReceipt=state.receipts.find(s=>s.id===r.command_id);
   if(r.household_id!==backup.household.id||!projectionReceipt||!Number.isSafeInteger(r.result?.revision)||r.result.revision<1||r.result.revision!==projectionReceipt.revision||r.result.id!==backup.household.id||projectionReceipt.fingerprint!==canonical(r.request))throw Error('Invalid receipt');
   if(r.result.state)parseBackup(JSON.stringify(r.result.state));
   await tx.query('insert into madlab_private.receipts(household_id,command_id,request,result,actor,committed_at)values($1,$2,$3,$4,$5,$6)',
    [householdId,r.command_id,JSON.stringify(r.request),JSON.stringify({...r.result,id:householdId}),r.actor,r.committed_at]);
  }
  if(backup.receipts.length!==state.receipts.length)throw Error('Missing receipt');
  return{id:householdId,revision:state.revision,membersRestored:1,invitesRestored:0,sessionsRestored:0};
 });
}
