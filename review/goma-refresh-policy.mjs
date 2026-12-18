// Offline synthetic reference only. No timer, credentials, network or production integration.
// A real backend must atomically persist reserve/finish before any authorized call.
export function createRefreshPolicy(config){
 const err=code=>{throw Error(code)},nat=x=>Number.isSafeInteger(x)&&x>=0,pos=x=>nat(x)&&x>0,tid=x=>typeof x==="string"&&/^[a-zA-Z0-9._:-]{1,100}$/.test(x);
 const valid=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
 const keys=["enabled","scheduledAllowed","onDemandAllowed","maxCallsPerWindow","windowSeconds","windowAnchor","minIntervalSeconds","maxTransientRetries","retryBaseSeconds","retryMaxSeconds","leaseSeconds"];
 if(!valid(config,keys)||!["enabled","scheduledAllowed","onDemandAllowed"].every(k=>typeof config[k]==="boolean")||!["maxCallsPerWindow","windowSeconds","minIntervalSeconds","retryBaseSeconds","retryMaxSeconds","leaseSeconds"].every(k=>pos(config[k]))||!nat(config.windowAnchor)||!nat(config.maxTransientRetries)||config.maxTransientRetries>5||config.retryMaxSeconds<config.retryBaseSeconds||config.maxCallsPerWindow>10000||config.windowSeconds>2678400||config.retryMaxSeconds>86400||config.leaseSeconds>86400||config.minIntervalSeconds>2678400)err("invalid-policy");
 const p=Object.freeze({...config});
 const win=t=>Math.floor((t-p.windowAnchor)/p.windowSeconds);
 const shape=["version","window","used","lastNow","lastAttempt","lastSuccess","blockedUntil","retryCount","disabledReason","pending","sequence"];
 const optionalTime=t=>t===null||nat(t);
 function verify(s){
  if(!valid(s,shape)||s.version!==1||!nat(s.lastNow)||s.lastNow<p.windowAnchor||!nat(s.window)||s.window!==win(s.lastNow)||!nat(s.used)||s.used>p.maxCallsPerWindow||![s.lastAttempt,s.lastSuccess,s.blockedUntil].every(optionalTime)||s.lastAttempt!==null&&s.lastAttempt>s.lastNow||s.lastSuccess!==null&&(s.lastAttempt===null||s.lastSuccess>s.lastNow)||!nat(s.retryCount)||s.retryCount>p.maxTransientRetries||![null,"authorization","schema","retry-exhausted","uncertain-call","quota-unknown"].includes(s.disabledReason)||!nat(s.sequence)||s.pending!==null&&(!valid(s.pending,["id","started","deadline","sequence"])||!tid(s.pending.id)||!nat(s.pending.started)||!nat(s.pending.deadline)||s.pending.started!==s.lastAttempt||s.pending.deadline!==s.pending.started+p.leaseSeconds||s.pending.sequence!==s.sequence||s.pending.started>s.lastNow))err("invalid-state");
 }
 function initial(now){if(!nat(now)||now<p.windowAnchor)err("invalid-clock");return {version:1,window:win(now),used:0,lastNow:now,lastAttempt:null,lastSuccess:null,blockedUntil:null,retryCount:0,disabledReason:null,pending:null,sequence:0};}
 function advance(s,now){verify(s);if(!nat(now)||now<s.lastNow)err("clock-regression");const w=win(now);return {...s,window:w,used:w===s.window?s.used:0,lastNow:now,pending:s.pending?{...s.pending}:null};}
 function decision(state,now,trigger){
  if(!["scheduled","on-demand"].includes(trigger))err("invalid-trigger");
  const s=advance(state,now);
  const deny=(reason,nextAt=null)=>({allowed:false,reason,nextAt,state:s});
  if(!p.enabled||trigger==="scheduled"&&!p.scheduledAllowed||trigger==="on-demand"&&!p.onDemandAllowed)return deny("not-authorized");
  if(s.pending){if(now>=s.pending.deadline){s.disabledReason="uncertain-call";return deny("uncertain-call")}return deny("in-flight",s.pending.deadline);}
  if(s.disabledReason)return deny(s.disabledReason);
  if(s.blockedUntil!==null&&now<s.blockedUntil)return deny("backoff",s.blockedUntil);
  const safeNext=t=>nat(t)?t:null;
  if(s.used>=p.maxCallsPerWindow)return deny("quota",safeNext(now+(p.windowSeconds-(now-p.windowAnchor)%p.windowSeconds)));
  if(s.lastAttempt!==null&&now-s.lastAttempt<p.minIntervalSeconds)return deny("minimum-interval",safeNext(s.lastAttempt+p.minIntervalSeconds));
  return {allowed:true,reason:"allowed",nextAt:now,state:s};
 }
 function reserve(state,{now,trigger,id}={}){
  if(!tid(id))err("invalid-request-id");
  const d=decision(state,now,trigger);if(!d.allowed)return d;
  const s=d.state;if(!Number.isSafeInteger(s.sequence+1)||!Number.isSafeInteger(now+p.leaseSeconds))err("overflow");
  const seq=s.sequence+1;
  return {...d,state:{...s,used:s.used+1,lastAttempt:now,sequence:seq,pending:{id,started:now,deadline:now+p.leaseSeconds,sequence:seq}}};
 }
 function finish(state,{now,id,sequence,outcome,retryAfterSeconds=null}={}){
  const s=advance(state,now);
  if(!s.pending||s.pending.id!==id||s.pending.sequence!==sequence)err("lease-mismatch");
  if(!["success","unauthorized","schema","transient","rate-limit","uncertain"].includes(outcome)||retryAfterSeconds!==null&&!nat(retryAfterSeconds)||outcome!=="rate-limit"&&retryAfterSeconds!==null)err("invalid-outcome");
  if(now>=s.pending.deadline||s.disabledReason==="uncertain-call"){s.disabledReason="uncertain-call";s.pending=null;return s;}
  s.pending=null;
  if(outcome==="success"){s.lastSuccess=now;s.retryCount=0;s.blockedUntil=null;return s;}
  if(outcome==="unauthorized"||outcome==="schema"||outcome==="uncertain"){s.disabledReason={unauthorized:"authorization",schema:"schema",uncertain:"uncertain-call"}[outcome];return s;}
  if(outcome==="rate-limit"&&retryAfterSeconds===null){s.disabledReason="quota-unknown";return s;}
  if(s.retryCount>=p.maxTransientRetries){s.disabledReason="retry-exhausted";return s;}
  s.retryCount++;
  const delay=Math.max(Math.min(p.retryMaxSeconds,p.retryBaseSeconds*2**(s.retryCount-1)),retryAfterSeconds??0);
  if(!Number.isSafeInteger(now+delay))err("overflow");
  s.blockedUntil=now+delay;return s;
 }
 return Object.freeze({initial,decision,reserve,finish});
}

