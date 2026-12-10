import {readFileSync} from 'node:fs';
function candidates(data,{from,role,method,excluded=[],inStock=[]}){
 const profiles=new Map(data.profiles.map(p=>[p.id,p]));
 const base=profiles.get(from);
 if(!base||!base.roles.includes(role)||!base.methods.includes(method))return [];
 const available=new Set(inStock),blocked=new Set(excluded);
 return data.edges.filter(e=>e.from===from&&e.role===role&&e.method===method&&!blocked.has(e.to)&&profiles.has(e.to))
 .filter(e=>{const target=profiles.get(e.to);return target.roles.includes(role)&&target.methods.includes(method)&&target.unit===base.unit&&target.form===base.form&&Number.isFinite(e.ratio)&&e.ratio>0;})
 .map(e=>({id:e.id,item:e.to,proposedRatio:e.ratio,hasStock:available.has(e.to),requiresReview:true,reason:e.note}))
 .sort((a,b)=>Number(b.hasStock)-Number(a.hasStock)||a.id.localeCompare(b.id));
}
function checks(d){
 const passed=[];function check(n,x){if(!x)throw Error(n);passed.push(n)}
 const ids=new Set(d.profiles.map(p=>p.id));
 check("20 distinct existing ingredient IDs",ids.size===20&&d.profiles.length===20);
 check("profiles are editorial not measured",d.profiles.every(p=>p.level==="editorial-hypothesis"&&p.intensity===null));
 check("five distinct contextual candidate edges",d.edges.length===5&&new Set(d.edges.map(e=>e.id)).size===5);
 check("all edge endpoints exist",d.edges.every(e=>ids.has(e.from)&&ids.has(e.to)&&e.from!==e.to));
 check("all edges are candidates only",d.edges.every(e=>e.review==="candidate"));
 const base={from:"loeg",role:"aromatisk-base",method:"sautering"};
 check("onion has two possible saute candidates",candidates(d,base).length===2);
 check("existing red onion prioritized among candidates",candidates(d,{...base,inStock:["ing-roedloeg"]})[0].item==="ing-roedloeg");
 check("existing shallot prioritized if it is in stock",candidates(d,{...base,inStock:["ing-skalotteloeg"]})[0].item==="ing-skalotteloeg");
 check("exclusion removes stock candidate",!candidates(d,{...base,inStock:["ing-roedloeg"],excluded:["ing-roedloeg"]}).some(x=>x.item==="ing-roedloeg"));
 check("no automatic raw topping edge",candidates(d,{from:"loeg",role:"rå-topping",method:"rå"}).length===0);
 check("reverse red onion edge explicit",candidates(d,{from:"ing-roedloeg",role:"aromatisk-base",method:"sautering"}).some(x=>x.item==="loeg"));
 check("shallot reverse not inferred",candidates(d,{...base,from:"ing-skalotteloeg"}).length===0);
 check("same aroma does not imply garlic replacement",!candidates(d,base).some(x=>["hvidloeg","ing-hvidloegspulver"].includes(x.item)));
 check("same family does not allow pasta to squash",candidates(d,{from:"pasta",role:"stivelsesbase",method:"kogning"}).length===0);
 check("fresh herb not automatically dried",candidates(d,{from:"basilikum",role:"frisk-urt",method:"afslutning"}).length===0);
 check("tomato sauce not raw topping",candidates(d,{from:"tomat",role:"rå-topping",method:"rå"}).length===0);
 check("unknown item offers no candidates",candidates(d,{...base,from:"unknown"}).length===0);
 check("candidate always requires review even in stock",candidates(d,{...base,inStock:["ing-roedloeg"]}).every(x=>x.requiresReview));
 check("wrong unit rejected",candidates({...d,profiles:d.profiles.map(p=>p.id==="ing-roedloeg"?{...p,unit:"stk"}:p)},base).every(x=>x.item!=="ing-roedloeg"));
 check("wrong form rejected",candidates({...d,profiles:d.profiles.map(p=>p.id==="ing-roedloeg"?{...p,form:"tør"}:p)},base).every(x=>x.item!=="ing-roedloeg"));
 return {passed:passed.length,tests:passed,scope:"Editorial candidate retrieval only; no automatic substitution, sensory validation, actual lot eligibility or production."};
}
const data=JSON.parse(readFileSync(new URL('./FLAVOR_PROFILE_PILOT.json',import.meta.url),'utf8'));
console.log(JSON.stringify(checks(data),null,2));
