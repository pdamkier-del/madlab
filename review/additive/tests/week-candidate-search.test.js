import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchWeekCandidates} from '../src/week-candidate-search.js';
function runChecks(){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("Mismatch "+JSON.stringify(a)+" != "+JSON.stringify(b));n++;};const bad=fn=>{let failed=false;try{fn();}catch{failed=true;}if(!failed)throw Error("Expected rejection");n++;};
 const c=(id,baseId=id,technicalEligible=true,householdApproved=true)=>({id,baseId,technicalEligible,householdApproved});
 const slots=[{id:"s1",portions:2,options:[c("B"),c("A"),c("X","X",true,false)]},{id:"s2",portions:3,options:[c("A2","A"),c("C"),c("D","D",null,true)]}];
 const evaluate=plan=>({status:"feasible",cashOre:plan[0]?.id==="A"?100:200,wasteG:plan[1]?.id==="C"?20:10});
 const before=JSON.stringify(slots),r=searchWeekCandidates(slots,evaluate);
 eq(r.counts.evaluated,3);eq(r.counts.feasible,3);eq(r.excluded.length,2);eq(r.ranked.map(x=>x.plan.map(y=>y.id)),[["B","A2"],["A","C"],["B","C"]]);eq(r.ranked[0].plan.map(x=>x.portions),[2,3]);eq(r.exhaustive,true);eq(r.globalOptimalityClaim,false);eq(JSON.stringify(slots),before);
 eq(searchWeekCandidates(slots.map(s=>({...s,options:[...s.options].reverse()})),evaluate).ranked,r.ranked);
 eq(searchWeekCandidates(slots,evaluate,{distinctBase:false}).counts.evaluated,4);
 eq(searchWeekCandidates([{...slots[0],lockedId:"A"},slots[1]],evaluate).ranked.map(x=>x.plan.map(y=>y.id)),[["A","C"]]);
 eq(searchWeekCandidates([{...slots[0],lockedId:"X"},slots[1]],evaluate).emptySlots,["s1"]);
 eq(searchWeekCandidates(slots,evaluate,{maxEvaluations:1}).exhaustive,false);
 eq(searchWeekCandidates(slots,evaluate,{maxNodes:1}).status,"search-incomplete");
 eq(searchWeekCandidates(slots,evaluate,{limit:1}).ranked.length,1);
 eq(searchWeekCandidates(slots,()=>({status:"unverified",cashOre:null,wasteG:null})).status,"unverified-only");
 eq(searchWeekCandidates(slots,()=>({status:"infeasible",cashOre:100,wasteG:0})).ranked,[]);
 eq(searchWeekCandidates(slots,()=>({status:"feasible",cashOre:null,wasteG:0})).counts.unranked,3);
 eq(searchWeekCandidates(slots,()=>({status:"feasible",cashOre:null,wasteG:0})).ranked,[]);
 eq(searchWeekCandidates([{id:"s",portions:1,options:[]}],evaluate).status,"no-feasible-in-supplied-set");
 eq(searchWeekCandidates([{id:"s",portions:1,options:[c("A","A",true,null)]}],evaluate).counts.evaluated,0);
 bad(()=>searchWeekCandidates(slots,()=>({status:"feasible",cashOre:NaN,wasteG:0})));
 bad(()=>searchWeekCandidates(slots,()=>({status:"maybe",cashOre:0,wasteG:0})));
 bad(()=>searchWeekCandidates([{...slots[0],lockedId:"missing"}],evaluate));
 bad(()=>searchWeekCandidates([{...slots[0],options:[c("A"),c("A")]}],evaluate));
 bad(()=>searchWeekCandidates([{...slots[0],portions:0}],evaluate));
 bad(()=>searchWeekCandidates(slots,evaluate,{maxNodes:0}));
 for(let i=1;i<=5;i++){const ss=Array.from({length:i},(_,j)=>({id:"s"+j,portions:1,options:[c("A"),c("B"),c("C")]}));let expected=1;for(let j=0;j<i;j++)expected*=Math.max(0,3-j);const rr=searchWeekCandidates(ss,evaluate);eq(rr.counts.evaluated,expected);eq(rr.exhaustive,true);}
 const rr=searchWeekCandidates(slots,p=>{p[0].id="changed";return {status:"feasible",cashOre:100,wasteG:0};});eq(rr.ranked[0].plan[0].id,"A");
 return n;
}
test('MADLAB-116 candidate search contract',()=>assert.equal(runChecks(),38));
