import {readFileSync} from 'node:fs';
function runDiagnostic(original){
 function mix(s){let x=(s+0x9e3779b9)>>>0;x=Math.imul(x^(x>>>16),0x85ebca6b)>>>0;x=Math.imul(x^(x>>>13),0xc2b2ae35)>>>0;return ((x^(x>>>16))>>>0)||1}
 function rng(seed){let x=seed>>>0;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}}
 function oracle(d){let best=[null,null];for(let a=0;a<=2;a++)for(let b=0;b<=2;b++){
  if(2*a<d[0]+d[1]||2*b<d[2]+d[3])continue;
  const c=10*(a+b);if(best[1]===null||c<best[1])best[1]=c;if(b===0&&(best[0]===null||c<best[0]))best[0]=c;
 }return best}
 function formula(d){let a=Number(d[0]+d[1]>0),b=Number(d[2]+d[3]>0);return [b?null:10*a,10*(a+b)]}
 function summarize(traces){
  let baseline=0,arm=0,matched=0,gained=0,lost=0,deltas=[],checks=0;
  for(const t of traces){const x=oracle(t.demand),y=formula(t.demand);if(JSON.stringify(x)!==JSON.stringify(y))throw Error("oracle/formula");checks++;if(x[0]!==null)baseline++;if(x[1]!==null)arm++;if(x[0]!==null&&x[1]!==null){matched++;deltas.push(x[1]-x[0])}if(x[0]===null&&x[1]!==null)gained++;if(x[0]!==null&&x[1]===null)lost++}
  const q=(xs,p)=>[...xs].sort((a,b)=>a-b)[Math.floor((xs.length-1)*p)];const rand=rng(mix(3001)),bs=[];for(let i=0;i<2000;i++){let sum=0;for(let j=0;j<deltas.length;j++)sum+=deltas[Math.floor(rand()*deltas.length)];bs.push(sum/deltas.length)}
  return {checks,baselineFeasible:baseline,armFeasible:arm,bothFeasible:matched,excluded:traces.length-matched,gained,lost,pairedMean:deltas.reduce((a,b)=>a+b,0)/deltas.length,bootstrap95:[q(bs,.025),q(bs,.975)],dayDemandCounts:[0,1,2,3].map(d=>traces.reduce((a,t)=>a+t.demand[d],0)),uniqueTraces:new Set(traces.map(t=>t.demand.join(""))).size,trace:traces};
 }
 const mixed=Array.from({length:100},(_,i)=>{let seed=2000+i,rand=rng(mix(seed));return {seed,demand:Array.from({length:4},()=>rand()<.25?0:1)}});
 const old=summarize(original.trace),newer=summarize(mixed);
 for(const k of ["baselineFeasible","armFeasible","bothFeasible","excluded","gained","lost","pairedMean"])if(old[k]!==original[k])throw Error("original replay mismatch "+k);
 return {scope:"four-day oracle diagnostic only; not empirical, not prospective policy",generator:"mix32-v1 + xorshift32",original:old,mixed:newer,independentAnalyticalChecks:old.checks+newer.checks};
}
const original=JSON.parse(readFileSync(new URL('./MODEL_LAB_REFERENCE_RESULTS.json',import.meta.url),'utf8')).results.at(-1).report;
console.log(JSON.stringify(runDiagnostic(original),null,2));
