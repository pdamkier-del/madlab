// Offline review candidate, no provider connection, state mutation or manual PriceBook writes.
export function projectGomaCatalog({catalog,registry,batches,asOf,shoppingOn}={}){
 const fail=code=>{throw Error(code)};
 const record=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
 const shape=(x,keys)=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
 const str=(s,max)=>typeof s==="string"&&s.length>0&&s.length<=max&&s===s.trim()&&!/[\u0000-\u001f\u007f]/.test(s);
 const id=(s,max=160)=>str(s,max)&&/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(s)&&!["constructor","prototype","__proto__"].includes(s);
 const date=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 const optionalDate=s=>s===null||date(s);
 const canonicalUnits=["g","ml","stk"],units={g:"g",kg:"g",ml:"ml",l:"ml",stk:"stk"};
 const chainList=["Netto","365discount","MENY","Føtex","SuperBrugsen"];
 const pack=p=>shape(p,["quantity","unit"])&&Number.isSafeInteger(p.quantity)&&p.quantity>0&&p.quantity<=1e9&&canonicalUnits.includes(p.unit);
 const money=p=>p===null||Number.isSafeInteger(p)&&p>=0&&p<=1e11;
 const ref=(s,product)=>typeof s==="string"&&s.length<=500&&/^https:\/\/goma\.gg\/dagligvarer\/[A-Za-z0-9._:-]+\/[A-Za-z0-9._~-]+\/[A-Za-z0-9._~-]+$/.test(s)&&s.startsWith("https://goma.gg/dagligvarer/"+product+"/");
 const key=(a,b)=>JSON.stringify([a,b]);
 if(!record(catalog)||!Array.isArray(registry)||registry.length>100||!Array.isArray(batches)||batches.length>4||!date(asOf)||!date(shoppingOn)||shoppingOn<asOf)fail("bridge-input");
 const byProduct=new Map(),skuIds=new Set();
 for(const r of registry){
  if(!shape(r,["chain","productId","itemId","form","quantity","unit","basis","skuId","label"])||!chainList.includes(r.chain)||!id(r.productId,200)||!id(r.itemId,512)||!id(r.skuId)||!str(r.label,100)||!str(r.form,120)||r.basis!=="net"||!pack({quantity:r.quantity,unit:r.unit}))fail("bridge-registry");
  const k=key(r.chain,r.productId);
  if(byProduct.has(k)||skuIds.has(r.skuId))fail("bridge-registry-duplicate");
  byProduct.set(k,{...r});skuIds.add(r.skuId);
 }
 const rejected=new Map(),evidence=new Map(),conflicts=new Set(),taintedDays=new Set();
 function reject(code){rejected.set(code,(rejected.get(code)??0)+1)}
 const rowKeys=["provider","scope","chain","productId","label","reference","fetchedOn","providerUpdatedAt","kind","section","from","to","temporal","currency","priceOre","normalOre","pack","match","freshness","entitlement","multibuy","confirmedLocal","eligibleForConfirmedBasket","reviewReasons"];
 const batchKeys=["provider","mode","fetchedOn","scope","coverage","freshness","confirmedLocal","groups","observations","rejected"];
 for(const b of batches){
  if(!shape(b,batchKeys)||b.provider!=="goma"||!["prices","offers"].includes(b.mode)||b.scope!=="chain"||b.coverage!=="incomplete-or-unknown"||b.freshness!=="unknown"||b.confirmedLocal!==false||!date(b.fetchedOn)||b.fetchedOn>asOf||!Array.isArray(b.observations)||b.observations.length>400)fail("bridge-batch");
  // PR49 only reports aggregate conflict counts, not affected product IDs.
  // Never recover apparent certainty from another response on that fetch day.
  const allowedReasons=["row-schema","row-identity","row-reference","row-date","row-section","row-section-date","row-money","row-unit-price","row-discount","row-pack","conflicting-duplicate"];
  if(!record(b.rejected)||Object.entries(b.rejected).some(([k,n])=>!allowedReasons.includes(k)||!Number.isSafeInteger(n)||n<=0||n>400)||Object.values(b.rejected).reduce((a,n)=>a+n,0)+b.observations.length>400)fail("bridge-rejection-summary");
  if(Object.hasOwn(b.rejected,"conflicting-duplicate")){
   taintedDays.add(b.fetchedOn);
   rejected.set("upstream-conflicting-duplicate",(rejected.get("upstream-conflicting-duplicate")??0)+b.rejected["conflicting-duplicate"]);
  }
  for(const v of b.observations){
   if(!shape(v,rowKeys)||v.provider!=="goma"||v.scope!=="chain"||v.confirmedLocal!==false||v.eligibleForConfirmedBasket!==false||v.providerUpdatedAt!==null||v.freshness!=="unknown"||v.entitlement!=="unknown"||v.multibuy!=="unknown"||!chainList.includes(v.chain)||!id(v.productId,200)||!str(v.label,300)||!ref(v.reference,v.productId)||v.fetchedOn!==b.fetchedOn||v.currency!=="DKK"||!money(v.priceOre)||!money(v.normalOre)||!optionalDate(v.from)||!optionalDate(v.to)||v.from!==null&&v.to!==null&&v.from>v.to||!["offer","ordinary"].includes(v.kind)||!["current","upcoming","comparison"].includes(v.section)||b.mode==="prices"&&v.section!=="comparison"||b.mode==="offers"&&v.section==="comparison"||v.section!=="comparison"&&v.kind!=="offer"||v.section==="upcoming"&&(v.from===null||v.from<=v.fetchedOn)||v.section==="current"&&(v.from!==null&&v.from>v.fetchedOn||v.to!==null&&v.to<v.fetchedOn)||v.pack!==null&&!pack(v.pack)||!record(v.match)){reject("invalid-observation");continue}
   const r=byProduct.get(key(v.chain,v.productId));
   if(!r||!shape(v.match,["status","itemId","form","basis"])||v.match.status!=="reviewed-exact"||v.match.itemId!==r.itemId||v.match.form!==r.form||v.match.basis!==r.basis){reject("unreviewed-match");continue}
   if(v.label!==r.label){reject("changed-label");continue}
   if(!v.pack||v.pack.quantity!==r.quantity||v.pack.unit!==r.unit){reject("changed-pack");continue}
   const item=Object.hasOwn(catalog,r.itemId)?catalog[r.itemId]:null;
   if(!record(item)||item.id!==r.itemId||item.form!==r.form||typeof item.unit!=="string"||!Object.hasOwn(units,item.unit)||units[item.unit]!==r.unit||/drænet|drained/i.test(item.form)){reject("catalog-mismatch");continue}
   const skuProposal={id:r.skuId,item:r.itemId,label:r.label,form:r.form,unit:item.unit,net:{quantity:r.quantity,unit:r.unit},drained:null,basis:"net"};
   const identity=JSON.stringify([v.chain,v.productId,v.kind,v.fetchedOn,v.from,v.to]);
   const timing=v.to!==null&&v.to<shoppingOn?"expired":v.from!==null&&v.from>shoppingOn?"future":v.kind==="offer"&&(v.from===null||v.to===null)?"unknown-validity":v.kind==="offer"?"date-window-only":v.from!==null||v.to!==null?"ordinary-observed-only":v.fetchedOn===shoppingOn?"observed-on-shopping-day":"historical-ordinary";
   const out={provider:"goma",scope:"chain",chain:v.chain,productId:v.productId,reference:v.reference,fetchedOn:v.fetchedOn,from:v.from,to:v.to,kind:v.kind,shoppingOn,timing,priceOre:v.priceOre,normalOre:v.normalOre,currency:"DKK",skuProposal,providerFreshness:"unknown",entitlement:"unknown",multibuy:"unknown",status:"indicative-review-only",confirmedLocal:false,eligibleForConfirmedBasket:false};
   // Compare source facts only; different tool sections may report the same observation.
   const old=evidence.get(identity);
   if(old&&JSON.stringify(old.value)!==JSON.stringify(out))conflicts.add(identity);
   else if(old)old.sections.add(v.section);
   else evidence.set(identity,{value:out,sections:new Set([v.section])});
  }
 }
 // Retain every exact-conflict identity until overlap analysis completes.
 // Its interval is known even if the price is not. Any overlapping observation
 // in the same product/day/kind group is tainted, regardless of its price.
 const groups=new Map();
 for(const [k,e]of evidence){const v=e.value;const g=JSON.stringify([v.chain,v.productId,v.kind,v.fetchedOn]);if(!groups.has(g))groups.set(g,[]);groups.get(g).push([k,e]);}
 for(const group of groups.values()){
  const bad=new Set(group.filter(([k])=>conflicts.has(k)).map(([k])=>k));
  const adjacency=group.map(()=>[]);
  for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){
   const [ka,a]=group[i],[kb,b]=group[j],x=a.value,y=b.value;
   const overlap=(x.to===null||y.from===null||x.to>=y.from)&&(y.to===null||x.from===null||y.to>=x.from);
   if(!overlap)continue;
   adjacency[i].push(j);adjacency[j].push(i);
   if(x.priceOre!==y.priceOre||x.normalOre!==y.normalOre){bad.add(ka);bad.add(kb)}
  }
  // Propagate through connected overlapping windows, including equal-price
  // neighbours. Disjoint windows remain available as indicative evidence.
  const queue=group.flatMap(([k],i)=>bad.has(k)?[i]:[]);
  for(let at=0;at<queue.length;at++)for(const j of adjacency[queue[at]]){
   const k=group[j][0];if(!bad.has(k)){bad.add(k);queue.push(j)}
  }
  for(const k of bad){evidence.delete(k);reject(conflicts.has(k)?"conflicting-evidence":"overlapping-conflict")}
 }
 // Aggregate upstream conflicts cannot safely be assigned to one SKU.
 // Block all remaining evidence from the affected fetch day, not just its batch.
 for(const [k,e]of evidence)if(taintedDays.has(e.value.fetchedOn)){evidence.delete(k);reject("upstream-conflict-day")}
 const candidates=[...evidence.values()].map(e=>({...e.value,sections:[...e.sections].sort()}));
 return {version:1,scope:"chain",asOf,shoppingOn,coverage:"incomplete-or-unknown",confirmedLocal:false,confirmedBasket:null,candidates,rejected:Object.fromEntries(rejected)};
}
