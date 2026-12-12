// MADLAB-116 bounded, read-only search. Caller owns domain simulation and independent validation.
function validId(x){return typeof x==="string"&&x.length<=160&&/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(x)&&!["constructor","prototype","__proto__"].includes(x);}

function record(x){return x!==null&&typeof x==="object"&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);}

function cmp(a,b){return a<b?-1:a>b?1:0;}

function metric(x){return x===null||Number.isSafeInteger(x)&&x>=0;}
// Waste is in grams with the inventory's six-decimal precision; cash stays integer ore.
function wasteMetric(x){return x===null||Number.isFinite(x)&&x>=0&&Number.isSafeInteger(Math.round(x*1e6))&&Math.abs(x*1e6-Math.round(x*1e6))<=0.001;}

export function searchWeekCandidates(slots,evaluate,{distinctBase=true,maxEvaluations=1000,maxNodes=20000,limit=20}={}){
 if(!Array.isArray(slots)||slots.length<1||slots.length>20||typeof evaluate!=="function"||typeof distinctBase!=="boolean"||!Number.isInteger(maxEvaluations)||maxEvaluations<1||maxEvaluations>10000||!Number.isInteger(maxNodes)||maxNodes<1||maxNodes>200000||!Number.isInteger(limit)||limit<1||limit>100)throw Error("Ugyldige søgeparametre.");
 const slotIds=new Set(),baseById=new Map(),excluded=[];
 const normalized=slots.map(s=>{
  if(!record(s)||!validId(s.id)||slotIds.has(s.id)||!Number.isInteger(s.portions)||s.portions<1||s.portions>20||!Array.isArray(s.options)||s.options.length>100||s.lockedId!==undefined&&!validId(s.lockedId))throw Error("Ugyldigt måltidsslot.");
  slotIds.add(s.id);const ids=new Set(),choices=[];
  for(const c of s.options){
   if(!record(c)||!validId(c.id)||!validId(c.baseId)||ids.has(c.id)||![true,false,null].includes(c.technicalEligible)||![true,false,null].includes(c.householdApproved))throw Error("Ugyldig kandidat.");
   ids.add(c.id);
   if(baseById.has(c.id)&&baseById.get(c.id)!==c.baseId)throw Error("Uens base-ID.");baseById.set(c.id,c.baseId);
   if(s.lockedId!==undefined&&c.id!==s.lockedId)continue;
   if(c.technicalEligible!==true||c.householdApproved!==true){excluded.push({slotId:s.id,id:c.id,reason:c.technicalEligible!==true?"technical-ineligible-or-unknown":"household-not-approved"});continue;}
   choices.push({id:c.id,baseId:c.baseId});
  }
  if(s.lockedId!==undefined&&!ids.has(s.lockedId))throw Error("Låst valg findes ikke.");
  choices.sort((a,b)=>cmp(a.id,b.id));return {id:s.id,portions:s.portions,choices};
 });
 const emptySlots=normalized.filter(s=>!s.choices.length).map(s=>s.id);
 const counts={evaluated:0,feasible:0,infeasible:0,unverified:0,unranked:0,visitedNodes:0};
 const ranked=[],unranked=[],unverified=[];let truncated=false;
 const compare=(a,b)=>a.wasteG-b.wasteG||a.cashOre-b.cashOre||cmp(a.key,b.key);
 const keep=(list,row,compareRows)=>{list.push(row);list.sort(compareRows);if(list.length>limit)list.pop();};
 function visit(index,rows,used){
  if(truncated)return;
  if(counts.visitedNodes>=maxNodes){truncated=true;return;}counts.visitedNodes++;
  if(index===normalized.length){
   if(counts.evaluated>=maxEvaluations){truncated=true;return;}
   const plan=rows.map(r=>({...r}));
   const result=evaluate(plan.map(r=>({...r})));
   if(!record(result)||!["feasible","infeasible","unverified"].includes(result.status)||!metric(result.cashOre)||!wasteMetric(result.wasteG))throw Error("Ugyldigt resultat fra validator.");
   counts.evaluated++;counts[result.status]++;
   const row={plan,status:result.status,cashOre:result.cashOre,wasteG:result.wasteG,key:JSON.stringify(plan.map(r=>r.id))};
   if(result.status==="feasible"){
    if(result.cashOre===null||result.wasteG===null){counts.unranked++;keep(unranked,row,(a,b)=>cmp(a.key,b.key));}
    else keep(ranked,row,compare);
   }else if(result.status==="unverified")keep(unverified,row,(a,b)=>cmp(a.key,b.key));
   return;
  }
  const slot=normalized[index];
  for(const c of slot.choices){if(distinctBase&&used.has(c.baseId))continue;const next=new Set(used);next.add(c.baseId);visit(index+1,[...rows,{slotId:slot.id,id:c.id,baseId:c.baseId,portions:slot.portions}],next);if(truncated)break;}
 }
 if(!emptySlots.length)visit(0,[],new Set());
 return {ranked,unranked,unverified,counts,excluded,emptySlots,exhaustive:!truncated,globalOptimalityClaim:false,ranking:"verified waste grams, then cash ore, then stable ID; only evaluated feasible complete-score candidates",status:counts.feasible?"feasible-found":truncated?"search-incomplete":counts.unverified?"unverified-only":"no-feasible-in-supplied-set"};
}
