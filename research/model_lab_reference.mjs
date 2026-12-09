// MADLAB-090 synthetic reference; run: node research/model_lab_reference.mjs
function runReference(){
 const results=[],tests=[];function check(name,condition){if(!condition)throw Error(name);tests.push(name)}
 // Pure tiny replay: one abstract ingredient, whole packs of 2; expiry is an externally supplied eligibility boundary.
 function replay(f,counts){
  let lots=[],cash=0,consumed=0,waste=0,discard=0,peak=0,visits=0;
  const expire=d=>{for(const l of lots)if(l.exp<=d){waste+=l.n*l.cost;discard+=l.n;l.n=0;}lots=lots.filter(l=>l.n>0)};
  const units=()=>lots.reduce((a,l)=>a+l.n,0);
  for(let d=0;d<f.demand.length;d++){
   expire(d);const n=counts[d]||0;
   if(!Number.isInteger(n)||n<0||n>2||n&&!f.days.includes(d))return {ok:false,reason:"purchase"};
   const price=d===0&&f.offer==="eligible"?6:10;
   if(n){visits++;cash+=n*price;lots.push({n:n*2,cost:price/2,exp:d+f.life});}
   peak=Math.max(peak,units());if(units()>f.cap)return {ok:false,reason:"peak"};
   let need=f.demand[d];lots.sort((a,b)=>a.exp-b.exp);
   for(const l of lots){const use=Math.min(l.n,need);l.n-=use;need-=use;consumed+=use*l.cost}
   if(need)return {ok:false,reason:"shortage"};
  }
  expire(f.demand.length);const terminal=lots.reduce((a,l)=>a+l.n*l.cost,0);
  return {ok:true,cash,consumed,waste,discard,terminal,remaining:units(),peak,visits,counts:[...counts],balance:cash===consumed+waste+terminal};
 }
 function oracle(f){let n=0,feasible=0,best=null,all=[];const counts=Array(f.demand.length).fill(0);
  function walk(i){if(i===f.days.length){n++;const r=replay(f,counts);if(r.ok){feasible++;if(!r.balance)throw Error("value balance");all.push(r);if(!best||r.cash<best.cash||r.cash===best.cash&&r.waste<best.waste)best=r;}return}
  const d=f.days[i];for(let k=0;k<=2;k++){counts[d]=k;walk(i+1)}}
  walk(0);return {examined:n,feasible,best,all};
 }
 const f={demand:[1,1,1,1],days:[0],life:99,cap:4,offer:"none"};
 function trial(id,over,expected){const spec={...f,...over},r=oracle(spec);check(id+" complete enumeration",r.examined===3**spec.days.length);if(expected===null)check(id+" infeasible",!r.best);else for(const [k,v] of Object.entries(expected))check(id+" "+k,r.best?.[k]===v);results.push({id,spec,examined:r.examined,feasible:r.feasible,best:r.best});return r}
 trial("F1-weekly",{}, {cash:20,consumed:20,waste:0,terminal:0,peak:4});
 trial("F1-offer",{offer:"eligible"},{cash:12,consumed:12});
 trial("F1-low-cap",{cap:2},null);
 trial("F1-twice",{days:[0,2],cap:2},{cash:20,peak:2});
 trial("F1-twice-offer",{days:[0,2],cap:2,offer:"eligible"},{cash:16,peak:2});
 trial("F2-weekly-expiry",{life:2},null);
 trial("F2-twice-expiry",{life:2,days:[0,2]},{cash:20,waste:0});
 trial("F3-waste",{life:1,days:[0,2],demand:[1,0,1,0]},{cash:20,waste:10,discard:2,consumed:10,terminal:0});
 for(const offer of ["ineligible","stale","unknown"])trial("F4-"+offer,{offer},{cash:20});
 trial("F5-terminal",{demand:[1]},{cash:10,consumed:5,terminal:5,remaining:1});
 trial("F6-grouped",{demand:[2,0,2,0],days:[0,1,2,3],life:1},{cash:20,waste:0});
 trial("F6-distributed",{days:[0,1,2,3],life:1},{cash:40,waste:20,discard:4});
 check("peak before consumption rejected",replay({...f,cap:3},[2,0,0,0]).reason==="peak");
 check("purchase on unavailable day rejected",replay(f,[1,1,0,0]).reason==="purchase");
 // Each menu is a counterfactual, not a simultaneous allocation. A-flex uses B instead of A, retains identity A.
 const menus=[{id:"A",need:[2,0]},{id:"B",need:[0,2]},{id:"mixed",need:[1,1]}],flex=[...menus,{id:"A",need:[0,2]}];
 const baskets=[];for(let a=0;a<=2;a++)for(let b=0;b<=2;b++){
  const count=ms=>new Set(ms.filter(m=>m.need[0]<=2*a&&m.need[1]<=2*b).map(m=>m.id)).size;
  baskets.push({a,b,cash:6*a+4*b,fixed:count(menus),flex:count(flex)});
 }
 const cheapest=(key,n)=>Math.min(...baskets.filter(b=>b[key]>=n).map(b=>b.cash));
 check("F7 nine baskets",baskets.length===9);check("F7 fixed all cash10",cheapest("fixed",3)===10);check("F7 cheapest fixed single cash4",cheapest("fixed",1)===4);check("F7 flex two identities cash4",cheapest("flex",2)===4);check("F7 flex not permutation inflation",baskets.every(b=>b.flex<=3));check("F7 alternatives not simultaneous",baskets.find(b=>b.a===1&&b.b===1).fixed===3&&menus.reduce((s,m)=>s+m.need[0],0)>2);results.push({id:"F7",baskets});
 function production(inputCost,output,buyCost){if(!Number.isInteger(output)||output!==2||!Number.isFinite(inputCost))return null;return {make:{cash:inputCost,consumed:inputCost,waste:0,terminal:0},buy:{cash:buyCost,consumed:buyCost,waste:0,terminal:0}}}
 const p=production(8,2,10),p2=production(12,2,10);
 check("F8 make cheaper in declared fixture",p.make.cash===8&&p.make.consumed===8&&p.buy.cash===10);check("F8 make can be dearer",p2.make.cash>p2.buy.cash);check("F8 unknown yield refused",production(8,null,10)===null);check("F8 unequal output refused",production(8,1,10)===null);results.push({id:"F8",low:p,high:p2,unknownYield:null});
 const options=[{id:"cheap",cash:4,season:0},{id:"known",cash:6,season:1},{id:"unknown",cash:3,season:null}];
 const choose=(epsilon)=>options.filter(x=>epsilon===null||x.season!==null&&x.season>=epsilon).sort((a,b)=>a.cash-b.cash)[0];
 check("F9 no season preference",choose(null).id==="unknown");check("F9 season premium",choose(1).cash===6);check("F9 unknown not credit",choose(1).id==="known");results.push({id:"F9",options,noPreference:choose(null),knownSeason:choose(1)});
 // Fixed exogenous trace: four draws independent of policy, same stream per paired scenario.
 function rng(seed){let x=seed>>>0;if(!x)throw Error("zero seed");return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}}
 function trace(seed){const next=rng(seed);return Array.from({length:4},()=>next()<0.25?0:1)}
 const traces=Array.from({length:100},(_,i)=>({seed:2000+i,demand:trace(2000+i)}));
 const panel=traces.map(t=>{const base=oracle({...f,demand:t.demand,life:2,days:[0]}).best,arm=oracle({...f,demand:t.demand,life:2,days:[0,2]}).best;return {...t,base,arm}});
 const matched=panel.filter(p=>p.base&&p.arm);const deltas=matched.map(p=>p.arm.cash-p.base.cash);
 const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
 const quant=(xs,p)=>{const a=[...xs].sort((a,b)=>a-b);return a[Math.floor((a.length-1)*p)]};
 function bootstrap(xs,seed=3001){const next=rng(seed),m=[];for(let i=0;i<2000;i++){let sum=0;for(let j=0;j<xs.length;j++)sum+=xs[Math.floor(next()*xs.length)];m.push(sum/xs.length)}return [quant(m,.025),quant(m,.975)]}
 const report={n:panel.length,baselineFeasible:panel.filter(p=>p.base).length,armFeasible:panel.filter(p=>p.arm).length,bothFeasible:matched.length,excluded:panel.length-matched.length,gained:panel.filter(p=>!p.base&&p.arm).length,lost:panel.filter(p=>p.base&&!p.arm).length,pairedMean:mean(deltas),median:quant(deltas,.5),p10:quant(deltas,.1),p90:quant(deltas,.9),bootstrap95:bootstrap(deltas),seeds:[2000,2099],bootstrapSeed:3001,trace:traces};
 check("F10 reproducible trace",JSON.stringify(traces)===JSON.stringify(Array.from({length:100},(_,i)=>({seed:2000+i,demand:trace(2000+i)}))));
 check("F10 identical trace for both policies",panel.every(p=>JSON.stringify(p.demand)===JSON.stringify(trace(p.seed))));
 check("F10 partition and exclusions",report.bothFeasible+report.excluded===100&&report.baselineFeasible===report.bothFeasible+report.lost&&report.armFeasible===report.bothFeasible+report.gained);
 check("F10 no lost feasibility from added shopping opportunity",report.lost===0);check("F10 bootstrap reproducible",JSON.stringify(report.bootstrap95)===JSON.stringify(bootstrap(deltas)));
 check("F10 all known values balanced",panel.every(p=>(!p.base||p.base.balance)&&(!p.arm||p.arm.balance)));
 results.push({id:"F10-four-day-oracle-panel",report});
 return {protocol:"0.1",scope:"synthetic tiny exact-oracle examples, no real prices or food safety, full future trace known",assertions:tests.length,tests,results};
}
console.log(JSON.stringify(runReference(),null,2));
