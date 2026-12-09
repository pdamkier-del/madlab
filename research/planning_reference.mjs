// MADLAB-050: independent synthetic research reference, not production or safety validation.
// Amounts integer in catalog unit; prices fixture currency units; no real household data.
export function simulate(f) {
 const lots=f.lots.map(x=>({...x})), out={ok:true,reason:null,cash:0,consumed:0,wasteValue:0,terminal:0,knownCash:true,knownConsumed:true,knownWaste:true,knownTerminal:true,allocated:[],peak:{},meat:0,person:{},waste:{},adjustmentValue:0};
 const ids=new Set(lots.map(l=>l.id));const seen=new Set(),zones=f.capacity??{};
 const fail=reason=>({...out,ok:false,reason});
 const capacity=()=>{for(const [z,limit] of Object.entries(zones)){const ls=lots.filter(l=>l.zone===z&&l.qty>0);if(ls.some(l=>l.volume==null))return "capacity_unknown";const v=ls.reduce((s,l)=>s+l.qty*l.volume+(l.fixedVolume??0),0);out.peak[z]=Math.max(out.peak[z]??0,v);if(v>limit+1e-9)return "capacity";}return null;};
 const validLot=l=>typeof l.id==="string"&&l.id&&typeof l.item==="string"&&Number.isInteger(l.qty)&&l.qty>=0&&["g","ml","stk"].includes(l.unit)&&(l.value==null||Number.isFinite(l.value)&&l.value>=0)&&(l.volume==null||Number.isFinite(l.volume)&&l.volume>=0)&&Number.isFinite(l.available);
 if(ids.size!==lots.length||lots.some(l=>!validLot(l)))return fail("lot");
 let cap=capacity();if(cap)return fail(cap);
 const events=[...f.events].sort((a,b)=>a.day-b.day||a.seq-b.seq||a.id.localeCompare(b.id));
 function allocate(e) {
  if(!Number.isInteger(e.qty)||e.qty<0)return "qty";
  let q=e.qty;
  const candidates=lots.filter(l=>l.item===e.item&&l.unit===e.unit&&l.qty>0&&l.available<=e.day&&l.zone!=="freezer"&&l.eligible===true&&(l.useBy==null||l.useBy>=e.day)).sort((a,b)=>(a.useBy??Infinity)-(b.useBy??Infinity)||a.available-b.available||a.id.localeCompare(b.id));
  for(const l of candidates){const n=Math.min(q,l.qty);if(!n)continue;const value=l.value==null?null:l.value*n/l.qty;if(l.value!=null)l.value-=value;l.qty-=n;q-=n;out.allocated.push({event:e.id,lot:l.id,qty:n});if(e.kind==="consume"){if(value==null)out.knownConsumed=false;else out.consumed+=value;}else{if(value==null)out.knownWaste=false;else out.wasteValue+=value;out.waste[e.unit]=(out.waste[e.unit]??0)+n;}}
  return q?"shortage":null;
 }
 for(const e of events){
  if(seen.has(e.id))return fail("duplicate_event");seen.add(e.id);
  if(e.kind==="buy"){
   const l={...e.lot,available:e.day};if(!validLot(l)||ids.has(l.id)||!Number.isInteger(e.count)||e.count<1||!Number.isInteger(e.pack)||e.pack<1||l.qty!==e.pack*e.count||l.value!==e.price*e.count||!Number.isFinite(e.price)||e.price<0)return fail("purchase");
   ids.add(l.id);lots.push(l);out.cash+=e.price*e.count;
  }else if(e.kind==="consume"){
   const err=allocate(e);if(err)return fail(err);
   if(e.meatFactor!=null){if(e.unit!=="g"||e.meatFactor<0||e.meatFactor>1)return fail("meat_basis");out.meat+=e.qty*e.meatFactor;}
   if(e.shares){const values=Object.values(e.shares);if(values.some(x=>x<0||!Number.isFinite(x))||Math.abs(values.reduce((a,b)=>a+b,0)-1)>1e-9)return fail("portion_shares");for(const [p,share] of Object.entries(e.shares)){out.person[p]??={};out.person[p][e.item]=(out.person[p][e.item]??0)+share*e.qty;}}
  }else if(e.kind==="discard"){
   const l=lots.find(x=>x.id===e.lotId);if(!l||!Number.isInteger(e.qty)||e.qty<0||e.qty>l.qty)return fail("discard");const v=l.value==null?null:l.value*e.qty/l.qty;if(v==null)out.knownWaste=false;else{l.value-=v;out.wasteValue+=v;}l.qty-=e.qty;out.waste[l.unit]=(out.waste[l.unit]??0)+e.qty;
  }else if(e.kind==="move"){
   const l=lots.find(x=>x.id===e.lotId);if(!l||l.qty<=0||!e.verified||!e.zone)return fail("move");l.zone=e.zone;l.eligible=e.eligible===true;l.available=e.available??e.day;l.useBy=e.useBy??null;l.volume=e.volume??l.volume;
  }else if(e.kind==="produce"){
   if(!e.verified||!Array.isArray(e.inputs)||!e.inputs.length||!Number.isFinite(e.waterDelta)||!e.output||e.output.unit!=="g"||!Number.isInteger(e.wasteGrams)||e.wasteGrams<0||e.inputs.some(i=>i.unit!=="g"||!Number.isInteger(i.qty)||i.qty<=0))return fail("process");
   const q=e.inputs.reduce((s,x)=>s+x.qty,0);
   if(q+e.waterDelta!==e.output.qty+e.wasteGrams)return fail("yield_balance");
   let cost=0,known=true;
   for(const i of e.inputs){const l=lots.find(x=>x.id===i.lotId);if(!l||l.unit!==i.unit||l.qty<i.qty||l.available>e.day||l.zone==="freezer"||!l.eligible||(l.useBy!=null&&l.useBy<e.day))return fail("process_input");if(l.value==null)known=false;else{const v=l.value*i.qty/l.qty;l.value-=v;cost+=v;}l.qty-=i.qty;}
   const l={...e.output,available:e.day,value:known?cost:null};if(!validLot(l)||ids.has(l.id))return fail("process_output");ids.add(l.id);lots.push(l);out.waste.g=(out.waste.g??0)+e.wasteGrams; // fixture allocates all input value to useful output by declared policy
  }else return fail("event_kind");
  cap=capacity();if(cap)return fail(cap);
 }
 for(const l of lots.filter(x=>x.qty>0)){if(l.value==null)out.knownTerminal=false;else out.terminal+=l.value;}
 if(f.budget!=null&&out.cash>f.budget)return fail("budget");
 if(f.meatTarget&&(Math.abs(out.meat-f.meatTarget.target)>f.meatTarget.tolerance+1e-9))return fail("meat_target");
 return {...out,lots:lots.filter(l=>l.qty>0)};
}

function fixtureSuite(sim){
 const L=(id,item,qty,value,over={})=>({id,item,qty,value,unit:"g",zone:"fridge",available:0,useBy:7,eligible:true,volume:0.001,...over});
 const eat=(id,day,item,qty,over={})=>({id,day,seq:1,kind:"consume",item,qty,unit:"g",...over});
 const buy=(id,day,item,count,pack,price,over={})=>({id,day,seq:0,kind:"buy",count,pack,price,lot:L(id+"-lot",item,count*pack,count*price,{available:day,...over})});
 const tests=[];
 function check(name,fn){if(!fn())throw Error("FAIL "+name);tests.push(name);}
 check("FEFO and accounting",()=>{const r=sim({lots:[L("late","a",100,10,{useBy:5}),L("early","a",100,8,{useBy:1})],events:[eat("d1",1,"a",120)],capacity:{fridge:1}});return r.ok&&r.allocated.map(x=>x.lot).join(",")==="early,late"&&r.consumed===10&&r.terminal===8;});
 check("daily recurring demand with expiring stock",()=>{const r=sim({lots:[L("a","milk",100,5,{useBy:1}),L("b","milk",100,5,{useBy:4})],events:[eat("breakfast-day1",1,"milk",100,{seq:0}),eat("breakfast-day3",3,"milk",100,{seq:0})]});return r.ok&&r.terminal===0;});
 check("future reservation cannot be stolen",()=>!sim({lots:[L("a","milk",100,5)],events:[eat("dinner",1,"milk",100),eat("breakfast",2,"milk",100)]}).ok);
 check("FEFO excludes expired and frozen",()=>sim({lots:[L("e","a",100,5,{useBy:0}),L("f","a",100,5,{zone:"freezer"})],events:[eat("d",1,"a",1)]}).reason==="shortage");
 check("capacity at purchase before dinner",()=>sim({lots:[L("a","a",400,5)],events:[buy("b",1,"a",1,400,9),eat("d",1,"a",500)],capacity:{fridge:0.7}}).reason==="capacity");
 check("unknown capacity not certified",()=>sim({lots:[L("a","a",100,5,{volume:null})],events:[],capacity:{fridge:1}}).reason==="capacity_unknown");
 check("duplicate event refused",()=>sim({lots:[],events:[buy("b",1,"a",1,100,4),buy("b",1,"a",1,100,4)]}).reason==="duplicate_event");
 check("unit mismatch rejected",()=>sim({lots:[L("a","a",100,5,{unit:"ml"})],events:[eat("d",1,"a",100)]}).reason==="shortage");
 check("individual split and meat tolerance",()=>{const r=sim({lots:[L("a","meat",300,30)],events:[eat("d",1,"meat",300,{meatFactor:1,shares:{p1:0.4,p2:0.6}})],meatTarget:{target:310,tolerance:10}});return r.ok&&r.person.p1.meat===120&&r.person.p2.meat===180&&r.meat===300;});
 check("meat outside tolerance",()=>sim({lots:[L("a","meat",300,30)],events:[eat("d",1,"meat",300,{meatFactor:1})],meatTarget:{target:320,tolerance:10}}).reason==="meat_target");
 check("invalid portion fractions",()=>sim({lots:[L("a","a",100,10)],events:[eat("d",1,"a",100,{shares:{p1:0.6,p2:0.6}})]}).reason==="portion_shares");
 check("cash distinct from consumed waste terminal",()=>{const r=sim({lots:[L("a","a",100,10)],events:[buy("b",1,"a",1,100,20),eat("d",1,"a",50),{id:"w",kind:"discard",day:2,seq:0,lotId:"a",qty:20}],budget:20});return r.ok&&r.cash===20&&r.consumed===5&&r.wasteValue===2&&r.terminal===23&&r.consumed+r.wasteValue+r.terminal===30;});
 check("expired waste can be discarded",()=>{const r=sim({lots:[L("a","a",100,10,{useBy:0})],events:[{id:"w",kind:"discard",day:1,seq:0,lotId:"a",qty:100}]});return r.ok&&r.waste.g===100&&r.terminal===0;});
 check("unknown cost remains unknown",()=>{const r=sim({lots:[L("a","a",100,null)],events:[eat("d",1,"a",50)]});return r.ok&&!r.knownConsumed&&!r.knownTerminal;});
 check("verified move thaw available date",()=>{const r=sim({lots:[L("a","a",100,10,{zone:"freezer",eligible:false})],events:[{id:"t",kind:"move",day:1,seq:0,lotId:"a",zone:"fridge",verified:true,eligible:true,available:2,useBy:2},eat("d",2,"a",100)]});return r.ok&&r.terminal===0;});
 check("unverified move rejected",()=>sim({lots:[L("a","a",100,10,{zone:"freezer",eligible:false})],events:[{id:"t",kind:"move",day:1,seq:0,lotId:"a",zone:"fridge",verified:false}]}).reason==="move");
 const process={id:"p",kind:"produce",day:1,seq:0,verified:true,inputs:[{lotId:"a",qty:100,unit:"g"}],waterDelta:40,wasteGrams:10,output:L("o","component",130,null,{useBy:2})};
 check("process yield water and cost carry",()=>{const r=sim({lots:[L("a","a",100,10)],events:[process,eat("d",1,"component",65)]});return r.ok&&r.consumed===5&&r.terminal===5&&r.waste.g===10;});
 check("unbalanced yield rejected",()=>sim({lots:[L("a","a",100,10)],events:[{...process,waterDelta:30}]}).reason==="yield_balance");
 check("process input cannot double allocate",()=>sim({lots:[L("a","a",100,10)],events:[process,eat("d",1,"a",1)]}).reason==="shortage");
 // Exhaustive fixture: two menu identities, same basket separately simulated. Synthetic packages.
 const menus=[{id:"A",events:[eat("A",1,"a",100)]},{id:"B",events:[eat("B",1,"b",100)]},{id:"C",events:[eat("C",1,"a",50),eat("C2",2,"b",50)]}];
 const results=[];for(let a=0;a<=2;a++)for(let b=0;b<=2;b++){
  const events=[...(a?[buy("a",0,"a",a,100,6)]:[]),...(b?[buy("b",0,"b",b,100,4)]:[])];
  const feasible=menus.filter(m=>sim({lots:[],events:[...events,...m.events],budget:20,capacity:{fridge:0.4}}).ok).map(m=>m.id);
  results.push({a,b,cash:6*a+4*b,feasible,diversity:feasible.length});
 }
 const cheapest=k=>results.filter(r=>r.diversity>=k).sort((a,b)=>a.cash-b.cash||a.a-b.a||a.b-b.b)[0];
 check("brute force one menu cheapest",()=>cheapest(1).cash===4&&cheapest(1).feasible.join("")==="B");
 check("brute force common basket two menus",()=>cheapest(2).cash===10&&cheapest(2).diversity===3);
 check("common basket alternative, not simultaneous",()=>cheapest(3).a===1&&cheapest(3).b===1);
 const choices=[{cash:6,season:0.5,waste:0,variation:1},{cash:7,season:1,waste:0,variation:1},{cash:8,season:1,waste:1,variation:1}];
 const dominates=(a,b)=>a.cash<=b.cash&&a.season>=b.season&&a.waste<=b.waste&&a.variation>=b.variation&&(a.cash<b.cash||a.season>b.season||a.waste<b.waste||a.variation>b.variation);
 const pareto=choices.filter(b=>!choices.some(a=>a!==b&&dominates(a,b)));
 check("Pareto keeps tradeoffs, drops dominated",()=>pareto.length===2&&pareto[0].cash===6&&pareto[1].cash===7);
 return {passed:tests.length,tests,exhaustive:{examined:results.length,rows:results,cheapestOne:cheapest(1),cheapestTwo:cheapest(2),cheapestThree:cheapest(3)},pareto};
}

console.log(JSON.stringify(fixtureSuite(simulate),null,2));
