import test from 'node:test';
import {createGomaPrototype} from '../review/goma-adapter-prototype.mjs';
async function runTests(create){
 const day="2026-02-10",chain="Netto",id="fixture-a";
 const r=(extra={})=>({productId:id,name:"Syntetisk vare A",storeName:chain,amount:0.5,unit:"kg",price:12.95,normalPrice:20,isOnSale:true,url:"https://goma.gg/dagligvarer/fixture-a/netto/syntetisk-vare-a?utm_source=chatgpt",validFrom:"2026-02-09",validTo:"2026-02-12",...extra});
 const match={chain,productId:id,itemId:"fixture-item",form:"raw",quantity:500,unit:"g",basis:"net"};
 const offer=(a=[],b=[])=>({results:[{query:"testvare",totalCount:a.length+b.length,currentOffers:a,upcomingOffers:b}]});
 const compare=(a=[])=>({results:[{query:"testvare",totalCount:a.length,products:a}]});
 const req={mode:"offers",queries:["testvare"],fetchedOn:day};
 let calls=[];
 const solve=async (reply,options={},request=req)=>create({chains:[chain,"365discount"],reviewedMatches:[match],transport:async x=>{calls.push(x);return reply},...options}).lookup(request);
 const checks=[];function check(label,pass){if(!pass)throw Error(label);checks.push(label)}
 async function throws(label,fn,code){try{await fn()}catch(e){check(label,e.message===code);return}throw Error(label)}
 let o=await solve(offer([r()])),v=o.observations[0];
 check("transport allowlist",calls[0].name==="search_offers"&&JSON.stringify(calls[0].arguments)===JSON.stringify({queries:["testvare"],storeNames:[chain,"365discount"],limit:10}));
 check("exact money",v.priceOre===1295&&v.normalOre===2000);
 check("kg to g and explicit reviewed match",v.pack.quantity===500&&v.pack.unit==="g"&&v.match.status==="reviewed-exact");
 check("no fake local or eligibility",!v.confirmedLocal&&!v.eligibleForConfirmedBasket&&!o.confirmedLocal&&v.scope==="chain");
 check("no fake provider freshness",v.providerUpdatedAt===null&&v.freshness==="unknown");
 check("no fake entitlement or multibuy",v.entitlement==="unknown"&&v.multibuy==="unknown");
 check("provenance without tracking",v.reference.endsWith("/syntetisk-vare-a")&&v.provider==="goma");
 check("current campaign date window",v.temporal==="date-window-current");
 o=await solve(offer([],[r({validFrom:"2026-02-11",validTo:"2026-02-20"})]));
 check("upcoming distinct",o.observations[0].temporal==="upcoming"&&o.observations[0].section==="upcoming");
 o=await solve(offer([r({validFrom:null,validTo:null})]));
 check("missing validity marked",o.observations[0].temporal==="unknown-validity");
 o=await solve(offer([r({amount:null,unit:null,price:null})]));
 check("missing pack and price stay null",o.observations[0].pack===null&&o.observations[0].priceOre===null);
 o=await solve(offer([r({price:0})]));
 check("explicit zero separate",o.observations[0].priceOre===0);
 o=await solve(offer([r({amount:400,unit:"g"})]));
 check("changed pack not auto matched",o.observations[0].match.status==="needs-review");
 o=await solve(offer([r({name:"Syntetisk lignende vare"})]),{reviewedMatches:[]});
 check("name alone never matches",o.observations[0].match.status==="needs-review");
 o=await solve(offer([r(),r()]));
 check("exact duplicate deduplicated",o.observations.length===1);
 o=await solve(offer([r(),r({price:10})]));
 check("conflicting duplicates quarantined",o.observations.length===0&&o.rejected["conflicting-duplicate"]===1);
 o=await solve(offer([r()],[r({validFrom:"2026-02-15",validTo:"2026-02-18",price:10})]));
 check("current and future preserved separately",o.observations.length===2);
 for(const [label,extra,reason]of [
  ["negative price",{price:-1},"row-money"],["fractional cent",{price:1.234},"row-money"],["string money",{price:"1"},"row-money"],["NaN price",{price:NaN},"row-money"],["invalid date",{validTo:"2026-02-30"},"row-date"],["expired current",{validTo:"2026-02-09"},"row-section-date"],["future current",{validFrom:"2026-02-11"},"row-section-date"],["nonoffer in offer section",{isOnSale:false},"row-section"],["foreign store",{storeName:"OTHER"},"row-identity"],["bad URL",{url:"https://example.invalid/x"},"row-reference"],["unknown private field",{token:"fake-secret"},"row-schema"],["negative pack",{amount:-1},"row-pack"]]){
  o=await solve(offer([r(extra)]));check(label,o.observations.length===0&&o.rejected[reason]===1);
 }
 o=await solve(compare([r({isOnSale:false,validFrom:null,validTo:null,amount:1,unit:"l"})]),{}, {...req,mode:"prices"});
 check("ordinary compare price no inferred validity",o.observations[0].kind==="ordinary"&&o.observations[0].temporal==="observed-only"&&o.observations[0].pack.quantity===1000);
 check("comparison call separate",calls.at(-1).name==="compare_prices");
 o=await solve(offer());check("empty response not complete coverage",o.observations.length===0&&o.coverage==="incomplete-or-unknown");
 await throws("unexpected envelope",()=>solve({results:[],secret:"x"}),"response-schema");
 await throws("missing group",()=>solve({results:[]}),"response-schema");
 await throws("unexpected group",()=>solve({results:[{query:"another",totalCount:0,currentOffers:[],upcomingOffers:[]}]}),"response-group");
 await throws("oversized group",()=>solve(offer(Array(21).fill(r()))),"response-limit");
 await throws("sanitized transport error",()=>solve(null,{transport:async()=>{throw Error("fake-token")}}),"transport-failed");
 await throws("invalid request",()=>solve(offer(),{}, {...req,queries:["testvare","testvare"]}),"invalid-request");
 await throws("duplicate explicit match",()=>solve(offer(),{reviewedMatches:[match,match]}),"duplicate-match");
 await throws("disallowed chain",()=>solve(offer(),{chains:["OTHER"]}),"invalid-configuration");
 return checks;
}
test('MADLAB-124 synthetic Goma adapter prototype', async () => { const checks=await runTests(createGomaPrototype); console.log(checks.length+' synthetic assertions passed'); for(const c of checks) console.log('PASS '+c); });
