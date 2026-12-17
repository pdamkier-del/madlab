// MADLAB-124: offline-only prototype. Inject a mock transport; no network, credentials or runtime wiring.
// This is not a provider SDK or an import into the manual PriceBook.
export function createGomaPrototype({transport,chains,reviewedMatches=[]}){
 const fail=code=>{throw new Error(code)};
 const record=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
 const shape=(x,allowed,required)=>record(x)&&Object.keys(x).every(k=>allowed.includes(k))&&required.every(k=>Object.hasOwn(x,k));
 const str=(x,max=120)=>typeof x==="string"&&x.length>0&&x.length<=max&&x===x.trim()&&!/[\u0000-\u001f\u007f]/.test(x);
 const id=x=>str(x,200)&&/^[A-Za-z0-9._:-]+$/.test(x);
 const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 const maybeDate=x=>x===null||date(x);
 const units={g:["g",1],kg:["g",1000],ml:["ml",1],l:["ml",1000],stk:["stk",1]};
 const pack=(amount,unit)=>{
  if(typeof unit!=="string"||!Object.hasOwn(units,unit)||typeof amount!=="number"||!Number.isFinite(amount)||amount<=0)return null;
  const [u,factor]=units[unit],quantity=amount*factor;
  if(!Number.isSafeInteger(quantity)||quantity>1e9)return null;
  return {quantity,unit:u};
 };
 const money=x=>{if(typeof x!=="number"||!Number.isFinite(x)||x<0||x>1e9)return null;const p=Math.round(x*100);return Math.abs(x*100-p)<1e-5&&Number.isSafeInteger(p)?p:null};
 const uniq=(a,max,validator)=>Array.isArray(a)&&a.length>0&&a.length<=max&&a.every(validator)&&new Set(a).size===a.length;
 const allowedChains=["Netto","365discount","MENY","Føtex","SuperBrugsen"];
 if(typeof transport!=="function"||!uniq(chains,5,x=>allowedChains.includes(x))||!Array.isArray(reviewedMatches)||reviewedMatches.length>100)fail("invalid-configuration");
 const stores=[...chains];
 const matches=new Map();
 for(const m of reviewedMatches){
  if(!shape(m,["chain","productId","itemId","form","quantity","unit","basis"],["chain","productId","itemId","form","quantity","unit","basis"])||!stores.includes(m.chain)||!id(m.productId)||!id(m.itemId)||!str(m.form)||m.basis!=="net"||!["g","ml","stk"].includes(m.unit)||!pack(m.quantity,m.unit))fail("invalid-match");
  const key=JSON.stringify([m.chain,m.productId]);if(matches.has(key))fail("duplicate-match");
  matches.set(key,{itemId:m.itemId,form:m.form,quantity:m.quantity,unit:m.unit,basis:m.basis});
 }
 const baseFields=["productId","name","imageUrl","brand","storeName","department","amount","unit","price","pricePerUnit","isOnSale","normalPrice","discountPercentage","url"];
 const extraFields=["validFrom","validTo"];
 const required=["productId","name","storeName","amount","unit","price","isOnSale","url"];
 function normalise(row,section,fetchedOn){
  if(!shape(row,[...baseFields,...extraFields],required))return {reject:"row-schema"};
  if(!id(row.productId)||!str(row.name,300)||!stores.includes(row.storeName)||typeof row.isOnSale!=="boolean")return {reject:"row-identity"};
  if(typeof row.url!=="string"||row.url.length>600||!/^https:\/\/goma\.gg\/dagligvarer\/[A-Za-z0-9._:-]+\/[A-Za-z0-9._~-]+\/[A-Za-z0-9._~-]+(?:\?utm_source=chatgpt)?$/.test(row.url)||!row.url.startsWith("https://goma.gg/dagligvarer/"+row.productId+"/"))return {reject:"row-reference"};
  const from=Object.hasOwn(row,"validFrom")?row.validFrom:null,to=Object.hasOwn(row,"validTo")?row.validTo:null;
  if(!maybeDate(from)||!maybeDate(to)||(from!==null&&to!==null&&from>to))return {reject:"row-date"};
  if((section==="current"||section==="upcoming")&&!row.isOnSale)return {reject:"row-section"};
  if(section==="upcoming"&&(from===null||from<=fetchedOn)||section==="current"&&((from!==null&&from>fetchedOn)||(to!==null&&to<fetchedOn)))return {reject:"row-section-date"};
  const priceOre=row.price===null?null:money(row.price);
  if(row.price!==null&&priceOre===null)return {reject:"row-money"};
  const normalOre=row.normalPrice==null?null:money(row.normalPrice);
  if(row.normalPrice!=null&&normalOre===null)return {reject:"row-money"};
  if(row.pricePerUnit!=null&&(typeof row.pricePerUnit!=="number"||!Number.isFinite(row.pricePerUnit)||row.pricePerUnit<0))return {reject:"row-unit-price"};
  if(row.discountPercentage!=null&&(typeof row.discountPercentage!=="number"||!Number.isFinite(row.discountPercentage)||row.discountPercentage<0||row.discountPercentage>100))return {reject:"row-discount"};
  if(row.amount!==null&&(typeof row.amount!=="number"||!Number.isFinite(row.amount)||row.amount<=0)||row.unit!==null&&!str(row.unit,20))return {reject:"row-pack"};
  const normalizedPack=pack(row.amount,row.unit),match=matches.get(JSON.stringify([row.storeName,row.productId]));
  const exact=Boolean(match&&normalizedPack&&normalizedPack.quantity===match.quantity&&normalizedPack.unit===match.unit);
  const reviewReasons=[];
  if(!normalizedPack)reviewReasons.push("unknown-pack");
  if(priceOre===null)reviewReasons.push("unknown-price");
  if(!exact)reviewReasons.push(match?"pack-mismatch":"unreviewed-product");
  if(row.isOnSale&&(from===null||to===null))reviewReasons.push("unknown-validity");
  reviewReasons.push("provider-freshness-unverified","entitlement-unverified","chain-only");
  const kind=row.isOnSale?"offer":"ordinary";
  const temporal=from!==null&&from>fetchedOn?"upcoming":to!==null&&to<fetchedOn?"expired":row.isOnSale&&(from===null||to===null)?"unknown-validity":row.isOnSale?"date-window-current":"observed-only";
  return {value:{provider:"goma",scope:"chain",chain:row.storeName,productId:row.productId,label:row.name,reference:row.url.split("?")[0],fetchedOn,providerUpdatedAt:null,kind,section,from,to,temporal,currency:"DKK",priceOre,normalOre,pack:normalizedPack,match:exact?{status:"reviewed-exact",itemId:match.itemId,form:match.form,basis:match.basis}:{status:"needs-review"},freshness:"unknown",entitlement:"unknown",multibuy:"unknown",confirmedLocal:false,eligibleForConfirmedBasket:false,reviewReasons}};
 }
 async function lookup({mode,queries,fetchedOn}={}){
  if(!["offers","prices"].includes(mode)||!uniq(queries,10,x=>str(x,120))||!date(fetchedOn))fail("invalid-request");
  let reply;
  try{reply=await transport({name:mode==="offers"?"search_offers":"compare_prices",arguments:{queries:[...queries],storeNames:[...stores],limit:10}})}catch{fail("transport-failed")}
  const envelope=["favoriteStores","foodProfileApplied","results",...(mode==="offers"?["category"]:[])];
  if(!shape(reply,envelope,["results"])||!Array.isArray(reply.results)||reply.results.length!==queries.length)fail("response-schema");
  const groups=new Map(),entries=new Map(),conflicts=new Set(),rejected=new Map();
  function reject(code){rejected.set(code,(rejected.get(code)??0)+1)}
  for(const g of reply.results){
   const fields=mode==="offers"?["query","totalCount","currentOffers","upcomingOffers"]:["query","totalCount","products"];
   if(!shape(g,fields,fields)||!queries.includes(g.query)||groups.has(g.query)||!Number.isSafeInteger(g.totalCount)||g.totalCount<0)fail("response-group");
   const sections=mode==="offers"?[["current","currentOffers"],["upcoming","upcomingOffers"]]:[["comparison","products"]];
   const summary={query:g.query,reportedCount:g.totalCount,returned:0};
   groups.set(g.query,summary);
   for(const [section,key]of sections){
    if(!Array.isArray(g[key])||g[key].length>20)fail("response-limit");
    for(const row of g[key]){
     summary.returned++;
     const n=normalise(row,section,fetchedOn);
     if(n.reject){reject(n.reject);continue}
     const v=n.value;
     // Upcoming campaigns may have several distinct future windows. Current/comparison duplicates with differing facts are quarantined conservatively.
     const k=JSON.stringify([v.chain,v.productId,v.kind,section,section==="upcoming"?v.from:null,section==="upcoming"?v.to:null]);
     const prior=entries.get(k);
     if(prior&&JSON.stringify(prior)!==JSON.stringify(v))conflicts.add(k);
     else entries.set(k,v);
    }
   }
  }
  for(const k of conflicts){entries.delete(k);reject("conflicting-duplicate")}
  return {provider:"goma",mode,fetchedOn,scope:"chain",coverage:"incomplete-or-unknown",freshness:"unknown",confirmedLocal:false,groups:queries.map(q=>groups.get(q)),observations:[...entries.values()],rejected:Object.fromEntries(rejected)};
 }
 return Object.freeze({lookup});
}
