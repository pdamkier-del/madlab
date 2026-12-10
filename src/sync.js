import {applyCommand} from './household.js';
import {parseBackup} from './storage.js';
import {encryptBackup} from './backup.js';

// One atomic record per authenticated identity + project + household. No tokens.
export function indexedOutbox(){
 let opening;
 const open=()=>opening??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('madlab.household-outbox',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('households');
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 async function run(mode,key,value){const db=await open();return new Promise((resolve,reject)=>{
  const tx=db.transaction('households',mode),store=tx.objectStore('households');
  const request=mode==='readonly'?store.get(key):store.put(value,key);
  tx.oncomplete=()=>resolve(request.result??null);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??Error('Lagring blev afbrudt.'));
 });}
 return{read:key=>run('readonly',key),write:(key,value)=>run('readwrite',key,value)};
}
const validate=state=>parseBackup(JSON.stringify(state));
export function createSync({client,householdId,scope,storage=indexedOutbox(),online=()=>navigator.onLine,
 lock=fn=>{if(!navigator.locks)throw Error('Sikker offlinekø kræver Web Locks.');return navigator.locks.request('madlab.sync:'+scope,fn);},onChange=()=>{}}){
 let record=null,stopped=false,access='unknown';
 const budgetWarning=()=>record?.base&&(record.base.receipts.length>=4000||new TextEncoder().encode(JSON.stringify(record.base)).length>=1048576||record.base.receipts.reduce((n,r)=>n+new TextEncoder().encode(r.fingerprint).length,0)>=4194304)?'Testlageret nærmer sig en grænse. Hent krypteret backup i Husstand og få kapaciteten gennemgået.':'';
 const snapshot=()=>{const visible=access!=='unknown'&&access!=='locked'&&record?.status!=='locked';
  return{state:visible?record?.remote??record?.view??null:null,warning:visible?budgetWarning():'',
   status:record?.status??'pending',access,pending:visible?record?.queue.length??0:0,
   canExport:access==='verified'&&online()&&record?.status!=='locked'&&!!record?.queue.length,
   canDiscard:access==='verified'&&online()&&record?.status==='conflict'};
 };
 const emit=()=>{if(!stopped)onChange(snapshot());};
 const persist=async()=>{await storage.write(scope,record);emit();};
 const read=async()=>validate((await client.call({action:'read',householdId})).state);
 async function denied(error){
  if(error.status===401||error.status===403){access='locked';record.status='locked';record.remote=null;}
  else access='offline';
  await persist();
 }
 async function authorize(){
  if(record?.status==='locked'||!online())throw Error('Frisk online adgang og medlemskontrol kræves. Log ind igen ved ændret adgang.');
  try{const state=await read();access='verified';return state;}catch(error){await denied(error);throw error;}
 }

 async function flush(){
  if(record.status==='locked'){access='locked';emit();return;}
  if(!online()){access='offline';if(record.status!=='conflict')record.status='offline';await persist();return;}
  // Conflict refresh is read-only: check membership even when the queue cannot
  // be sent. Keep IDs, payloads and base unchanged; never implicitly rebase.
  if(record.status==='conflict'){
   try{record.remote=await authorize();await persist();}catch{}return;
  }
  try{
   if(!record.queue.length&&record.status==='synced'){const probe=await client.call({action:'revision',householdId});access='verified';if(probe.revision===record.base.revision){emit();return;}}
   while(record.queue.length){
    const result=await client.call({action:'command',householdId,command:record.queue[0]});
    record.base=validate(result.state);record.queue.shift();
    // Keep the durable optimistic view until the queue is acknowledged. Never
    // rebase queued commands on a newer server revision between responses.
    record.status='pending';await persist();
   }
   record.base=await read();access='verified';record.view=record.base;record.remote=null;record.status='synced';await persist();
  }catch(error){
   if(error.status===401||error.status===403){access='locked';record.status='locked';record.remote=null;}
   else if(error.status===400||error.status===409){record.status='conflict';try{record.remote=await read();access='verified';}catch(e){access=e.status===401||e.status===403?'locked':'offline';if(access==='locked'){record.status='locked';record.remote=null;}}}
   else {access='offline';record.status='offline';}
   await persist();
  }
 }
 async function exclusive(fn){if(stopped)throw Error('Forbindelsen er lukket.');return lock(async()=>{
  record=await storage.read(scope);return fn();
 });}
 return{
  get snapshot(){return snapshot();},
  async start(){await exclusive(async()=>{
   if(!online())throw Error('Fælles data kræver online adgangskontrol, før de åbnes igen. Køen bevares.');
   let authorized;
   try{authorized=await read();access='verified';}catch(error){if(record&&(error.status===401||error.status===403)){access='locked';record.status='locked';record.remote=null;await persist();}throw error;}
   if(!record)record={version:1,base:authorized,view:authorized,queue:[],remote:null,status:'pending'};
   if(record.version!==1)throw Error('Offlinekøens version understøttes ikke. Bevar data og kontakt support.');
   validate(record.base);validate(record.view);
   if(record.status==='conflict'){record.remote=authorized;await persist();return;}
   if(!record.queue.length){record.base=authorized;record.view=authorized;}
   // Fresh membership was checked. Retry unchanged IDs/payloads against the server;
   // a foreign revision becomes a persisted, reachable conflict instead of throwing
   // while reconstructing the old optimistic view before UI activation.
   record.remote=null;record.status='pending';await persist();await flush();
  });return snapshot();},
  async submit(command){return exclusive(async()=>{
   if(!record||['locked','conflict'].includes(record.status))throw Error('Afklar adgang eller konflikten før flere ændringer.');
   const reduced=applyCommand(record.view,command);
   if(reduced===record.view){await flush();return snapshot().state;}
   const next=validate(reduced);
   record.queue.push(structuredClone(command));record.view=next;record.status=online()?'pending':'offline';
   // Durable commit BEFORE first request. A lost response retries the same ID.
   await persist();await flush();
   if(record.status==='locked')throw Error('Adgangen er ændret. Log ind og kontrollér dit medlemskab.');
   if(record.status==='conflict')throw Error('Konflikt: handlingen er bevaret i køen. Kontrollér de fælles data.');
   return snapshot().state;
  });},
  async refresh(){return exclusive(async()=>{if(record)await flush();return snapshot();});},
  async exportPending(password){return exclusive(async()=>{
   await authorize();
   if(!record.queue.length)throw Error('Ingen afventende handlinger.');
   const envelope=await encryptBackup({version:1,kind:'madlab-private-pending',householdId,commands:structuredClone(record.queue)},password);
   // PBKDF2 is asynchronous. Recheck after encryption, before releasing a file.
   await authorize();return envelope;
  });},
  async discardPending(){return exclusive(async()=>{
   const state=await authorize();record={version:1,base:state,view:state,queue:[],remote:null,status:'synced'};await persist();return snapshot();
  });},
  stop(){stopped=true;}
 };
}
