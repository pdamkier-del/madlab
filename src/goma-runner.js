import {createGomaPrototype} from './goma-adapter.js';
// This candidate accepts a branded mock transport only. No fetch, tokens, timers
// or automatic retries. commit must ACK durable server state, never optimistic UI.
export function createGomaRunner({readCommitted,commit,transport,clock,id}){
 if(transport?.mode!=='synthetic-only'||typeof transport.call!=='function')throw Error('Only synthetic transport is available');
 return {async refresh({mode,queries,trigger='on-demand',date}){
  const initial=await readCommitted(),g=initial.goma;
  if(!g?.enabled)throw Error('Tilbudsfeed er slået fra.');
  const requestId=id(),reserveId=id(),epoch=g.epoch;
  const reserved=await commit({id:reserveId,date,kind:'goma-reserve',expectedRevision:initial.revision,payload:{now:clock(),trigger,requestId,epoch}});
  // A replayed ACK must never dispatch the same lease again. The caller's initial
  // revision and the single winning reservation establish exclusive dispatch.
  if(reserved.replayed===true||reserved.committed!==true)throw Error('No fresh durable reservation');
  const current=await readCommitted(),pending=current.goma?.policy.pending;
  if(!current.goma.enabled||current.goma.epoch!==epoch||pending?.id!==requestId||clock()>=pending.deadline)throw Error('Reservation no longer valid');
  // Use the committed reservation event even if the client clock disagrees.
  const serviceDate=current.events.find(e=>e.id===reserveId&&e.type==='goma-reserve')?.date;
  if(!serviceDate)throw Error('Missing committed reservation date');
  let batch=null,outcome='success',retryAfterSeconds=null,transportFailure=null;
  const guardedTransport=async request=>{let timer;try{return await Promise.race([transport.call(request),new Promise((_,reject)=>{timer=setTimeout(()=>reject({status:'timeout'}),Math.min(30000,Math.max(1,(pending.deadline-clock())*1000)));})]);}catch(error){transportFailure={status:error?.status,retryAfterSeconds:error?.retryAfterSeconds};throw Error('mock-transport-failed');}finally{clearTimeout(timer);}};
  try{
   const matches=g.registry.map(({skuId,label,...rest})=>rest);
   batch=await createGomaPrototype({chains:[...new Set(g.registry.map(r=>r.chain))],reviewedMatches:matches,transport:guardedTransport}).lookup({mode,queries,fetchedOn:serviceDate});
  }catch(error){
   // Only explicit mock status codes affect policy. Never persist provider text.
   outcome=transportFailure?.status==='timeout'?'uncertain':transportFailure?.status===401?'unauthorized':transportFailure?.status===429?'rate-limit':transportFailure?.status===503?'transient':'schema';
   if(outcome==='rate-limit'&&Number.isSafeInteger(transportFailure?.retryAfterSeconds)&&transportFailure.retryAfterSeconds>=0)retryAfterSeconds=transportFailure.retryAfterSeconds;
  }
  const fresh=await readCommitted(); // Rechecks household membership after dispatch.
  if(fresh.goma.epoch!==epoch||!fresh.goma.enabled)throw Error('Grant revoked; result discarded');
  if(clock()>=fresh.goma.policy.pending.deadline){outcome='uncertain';batch=null;}
  return commit({id:id(),date:serviceDate,kind:'goma-finish',expectedRevision:fresh.revision,payload:{now:clock(),requestId,sequence:pending.sequence,epoch,outcome,retryAfterSeconds,batch}});
 }};
}
