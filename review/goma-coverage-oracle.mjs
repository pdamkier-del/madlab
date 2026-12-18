// Synthetic independent QA reference, not production adapter or confirmed shopping planner.
// Run: node review/goma-coverage-oracle.mjs
// Assumes one exact vetted SKU per required item; no mixed packages, stock, storage, route or multibuy.
// 'fresh' and 'entitlement' are prevalidated synthetic inputs, NOT observed Goma fields.
// Absence of returned rows means missing evidence, not absence of retail stock.
function coverageOracle({day,requirements,chains,rows}){
 const date=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 const norm=(a,u)=>{const unit={g:["g",1],kg:["g",1000],ml:["ml",1],l:["ml",1000],stk:["stk",1]}[u];if(!unit||typeof a!=="number"||!Number.isFinite(a)||a<=0)return null;const n=a*unit[1];return Number.isSafeInteger(n)?{amount:n,unit:unit[0]}:null;};
 if(!date(day)||!Array.isArray(chains)||!chains.length||new Set(chains).size!==chains.length||!Array.isArray(requirements)||!requirements.length||new Set(requirements.map(r=>r.id)).size!==requirements.length)throw Error("Invalid tiny reference input");
 const needs=requirements.map(r=>{const n=norm(r.amount,r.unit);if(!n||typeof r.id!=="string")throw Error("Invalid requirement");return {...n,id:r.id};});
 const candidates=new Map(),conflicts=new Set();
 for(const r of rows){
   if(!chains.includes(r.chain)||r.scope!=="chain"||r.match!=="verified"||r.fresh!==true||typeof r.sku!=="string"||!r.sku||typeof r.item!=="string"||!["ordinary","offer"].includes(r.kind)||!["ordinary","eligible"].includes(r.entitlement)||r.multibuy!=null||!Number.isSafeInteger(r.priceOre)||r.priceOre<0)continue;
   if(!date(r.observed)||r.observed>day)continue;
   if(r.kind==="ordinary"&&r.observed!==day)continue;
   if(r.kind==="offer"&&(!date(r.from)||!date(r.to)||r.from>day||r.to<day||r.from>r.to))continue;
   const pack=norm(r.amount,r.unit),need=needs.find(n=>n.id===r.item);if(!pack||!need||pack.unit!==need.unit)continue;
   const count=Math.ceil(need.amount/pack.amount),cash=count*r.priceOre;
   if(!Number.isSafeInteger(cash))continue;
   const key=JSON.stringify([r.chain,r.sku]),val={chain:r.chain,sku:r.sku,item:r.item,pack,count,cash,priceOre:r.priceOre,kind:r.kind};
   if(candidates.has(key)&&JSON.stringify(candidates.get(key))!==JSON.stringify(val))conflicts.add(key);
   else candidates.set(key,val);
 }
 const admissible=[...candidates].filter(([k])=>!conflicts.has(k)).map(([,v])=>v);
 const subsets=chains.flatMap((c,i)=>[[c],...chains.slice(i+1).map(d=>[c,d])]);
 const plans=subsets.map(selected=>{
   const lines=needs.map(n=>admissible.filter(r=>r.item===n.id&&selected.includes(r.chain)).sort((a,b)=>a.cash-b.cash||a.count-b.count||a.sku.localeCompare(b.sku))[0]??{item:n.id,cash:null});
   const known=lines.filter(x=>x.cash!==null),subtotal=known.reduce((s,x)=>s+x.cash,0);
   if(!Number.isSafeInteger(subtotal))throw Error("Tiny reference overflow");
   const complete=known.length===needs.length;
   return {selected,usedChains:[...new Set(known.map(x=>x.chain))].sort(),lines,covered:known.length,required:needs.length,subtotalOre:subtotal,totalOre:complete?subtotal:null,complete,confirmedLocal:false,scope:"indicative-chain-only"};
 });
 const complete=plans.filter(p=>p.complete).sort((a,b)=>a.totalOre-b.totalOre||a.usedChains.length-b.usedChains.length||a.selected.join("|").localeCompare(b.selected.join("|")));
 return {plans,bestIndicative:complete[0]??null,conflicts:conflicts.size,globallyOptimal:false,confirmedLocal:false};
}

function runReferenceChecks(){
 const day="2026-01-15",chains=["A","B","C"],requirements=[{id:"x",amount:600,unit:"g"},{id:"y",amount:1,unit:"l"},{id:"z",amount:3,unit:"stk"}];
 const row=(chain,item,sku,amount,unit,priceOre,extra={})=>({chain,item,sku,amount,unit,priceOre,scope:"chain",match:"verified",fresh:true,kind:"ordinary",entitlement:"ordinary",observed:day,...extra});
 const rows=[row("A","x","ax",0.5,"kg",500),row("A","y","ay",1,"l",900),row("B","z","bz",2,"stk",600),row("B","x","bx",300,"g",700),row("C","x","cx",600,"g",100)];
 const solve=(more={},rs=rows)=>coverageOracle({day,chains,requirements,rows:rs,...more});
 const checks=[];function check(label,value){if(!value)throw Error(label);checks.push(label);}
 let o=solve(),p=o.bestIndicative;
 check("enumerates all 1/2-chain subsets",o.plans.length===6);
 check("selects only complete basket",p.selected.join()==="A,B"&&p.totalOre===3100);
 check("whole packs",p.lines.find(l=>l.item==="x").count===2&&p.lines.find(l=>l.item==="z").count===2);
 check("kg and litre conversion",p.lines[0].pack.amount===500&&p.lines[1].pack.amount===1000);
 check("incomplete cheaper subtotal never complete total",o.plans.find(p=>p.selected.join()==="C").subtotalOre===100&&o.plans.find(p=>p.selected.join()==="C").totalOre===null);
 check("no three-chain substitution",o.plans.every(p=>p.selected.length<=2)&&p.totalOre>2200);
 check("chain evidence never confirms local availability",!o.confirmedLocal&&o.plans.every(p=>p.confirmedLocal===false));
 check("no complete basket when necessary item missing",solve({},rows.filter(r=>r.item!=="z")).bestIndicative===null);
 check("unknown price is not free",solve({},[...rows,row("A","z","unknown",3,"stk",null)]).bestIndicative.totalOre===3100);
 check("explicit zero distinct from unknown",solve({},[...rows,row("A","z","zero",3,"stk",0)]).bestIndicative.totalOre===1000);
 check("fuzzy match rejected",solve({},[...rows,row("A","z","fuzzy",3,"stk",1,{match:"fuzzy"})]).bestIndicative.totalOre===3100);
 check("incompatible pack unit rejected",solve({},[...rows,row("A","y","bad-unit",1,"kg",1)]).bestIndicative.totalOre===3100);
 check("expired offer rejected",solve({},[...rows,row("A","z","expired",3,"stk",1,{kind:"offer",from:"2026-01-01",to:"2026-01-14"})]).bestIndicative.totalOre===3100);
 check("future offer not today's price",solve({},[...rows,row("A","z","future",3,"stk",1,{kind:"offer",from:"2026-01-16",to:"2026-01-20"})]).bestIndicative.totalOre===3100);
 check("valid offer eligible within dates",solve({},[...rows,row("A","z","valid",3,"stk",1,{kind:"offer",from:"2026-01-14",to:"2026-01-16"})]).bestIndicative.totalOre===1001);
 check("missing validity not inferred",solve({},[...rows,row("A","z","no-end",3,"stk",1,{kind:"offer",from:"2026-01-14"})]).bestIndicative.totalOre===3100);
 check("ordinary price not assumed on future shopping day",solve({day:"2026-01-16"}).bestIndicative===null);
 check("stale observation rejected",solve({},[...rows,row("A","z","stale",3,"stk",1,{fresh:false})]).bestIndicative.totalOre===3100);
 check("unknown membership rejected",solve({},[...rows,row("A","z","member",3,"stk",1,{entitlement:"unknown"})]).bestIndicative.totalOre===3100);
 check("multibuy not silently simplified",solve({},[...rows,row("A","z","multi",3,"stk",1,{multibuy:{count:2,priceOre:10}})]).bestIndicative.totalOre===3100);
 check("exact duplicates do not inflate coverage",solve({},[...rows,rows[0]]).bestIndicative.totalOre===3100);
 const conflict=solve({},[...rows,{...rows[0],priceOre:1}]);
 check("conflicting duplicate quarantined",conflict.conflicts===1&&conflict.bestIndicative.totalOre===3500);
 check("no global claim",!o.globallyOptimal);
 return checks;
}

const checks=runReferenceChecks();
console.log(checks.length+" independent synthetic coverage checks passed");
for(const c of checks) console.log("PASS "+c);
export {coverageOracle,runReferenceChecks};

