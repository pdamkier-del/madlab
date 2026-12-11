import {readFileSync} from 'node:fs';
function expand(t,families,profiles){
 const p=new Map(profiles.map(x=>[x.id,x]));
 let results=[[]];
 for(const s of t.slots){
  const f=families.find(x=>x.id===s.family&&x.level==="near");
  const ids=(s.fixed?[s.fixed]:f?.members??[]).filter(id=>{const x=p.get(id);return x&&x.roles.includes(s.role)&&x.methods.includes(s.method)&&x.form===s.form&&x.unit===s.unit});
  results=results.flatMap(prefix=>ids.map(item=>[...prefix,{slot:s.id,item,unit:s.unit,amount:s.amount}]));
 }
 return results.map(inputs=>({base:t.id,inputs}));
}

function fixture(){
 const stock=[
 ["red","ing-roedloeg","g",100,2],["black","ing-sorte-boenner-draenet","g",240,2],["port","ing-portobello","g",250,4],["rice","ing-jasminris","g",300,90],
 ["tomato","passata","g",250,2],["spinach","spinat","g",75,4],["oil","olie","ml",50,90],["salt","salt","g",10,90],["cumin","spidskommen","g",10,90],["miso","miso","g",24,4],["sesame","sesam","g",10,90]
 ].map(([id,item,unit,quantity,lastDay])=>({id,item,unit,quantity,lastDay,eligible:true}));
 const packs=Object.fromEntries([
 ["loeg","g",100,300,8],["ing-roedloeg","g",100,400,8],["ing-skalotteloeg","g",100,500,8],
 ["kikaert","g",240,800,2],["boenne","g",240,800,2],["ing-sorte-boenner-draenet","g",240,800,2],["ing-kidneyboenner-draenet","g",240,800,2],
 ["ris","g",500,1000,90],["ing-basmatiris","g",500,1200,90],["ing-jasminris","g",500,1100,90],
 ["svamp","g",250,1000,4],["ing-portobello","g",250,1400,4]
 ].map(([item,unit,quantity,cents,lastDay])=>[item,{unit,quantity,cents,lastDay}]));
 return {stock,packs,days:[1,3],horizon:7};
}

function evaluate(meals,fx){
 if(new Set(meals.map(m=>m.base)).size!==meals.length)return {ok:false,why:"duplicate-base"};
 if(fx.stock.some(l=>l.eligible!==true||!Number.isFinite(l.quantity)||l.quantity<0||!Number.isInteger(l.lastDay)))return {ok:false,why:"unverified-stock"};
 if(new Set(fx.stock.map(l=>l.id)).size!==fx.stock.length)return {ok:false,why:"duplicate-lot"};
 const lots=fx.stock.map(l=>({...l})),purchases={},consumed={},initial=JSON.stringify(fx.stock);
 let cash=0;
 for(let i=0;i<meals.length;i++){
  const day=fx.days[i];
  for(const n of meals[i].inputs){
   let need=n.amount;
   for(const l of lots.filter(l=>l.item===n.item&&l.unit===n.unit&&l.lastDay>=day).sort((a,b)=>a.lastDay-b.lastDay||a.id.localeCompare(b.id))){
    const q=Math.min(need,l.quantity); l.quantity-=q;need-=q;
   }
   if(need>0){
    const p=fx.packs[n.item];
    if(!p||p.unit!==n.unit||!Number.isFinite(p.cents)||p.cents<0||!Number.isFinite(p.quantity)||p.quantity<=0||!Number.isInteger(p.lastDay)||p.lastDay<day)return {ok:false,why:"unknown-or-unusable-pack"};
    const count=Math.ceil(need/p.quantity),quantity=count*p.quantity;
    cash+=count*p.cents;purchases[n.item]=(purchases[n.item]??0)+count;
    lots.push({id:"pack-"+i+"-"+n.slot,item:n.item,unit:n.unit,quantity:quantity-need,lastDay:p.lastDay,eligible:true});
   }
   const key=n.item+"|"+n.unit;consumed[key]=(consumed[key]??0)+n.amount;
  }
 }
 const waste={},terminal={};
 for(const l of lots){const target=l.lastDay<=fx.horizon?waste:terminal;target[l.unit]=(target[l.unit]??0)+l.quantity;}
 return {ok:true,cash,waste,terminal,purchases,consumed,lots,initial,previewOnly:true};
}

function select(a,b,fx){
 let best=null,checked=0,feasible=0;
 for(const x of a)for(const y of b){
  checked++;const result=evaluate([x,y],fx);if(!result.ok)continue;
  feasible++;
  // Fixture ranks only when non-mass waste is zero; never add grams to milliliters.
  if((result.waste.ml??0)!==0)continue;
  const key=[result.waste.g??0,result.cash];
  if(!best||key[0]<best.key[0]||(key[0]===best.key[0]&&key[1]<best.key[1]))best={key,meals:[x,y],result};
 }
 return {checked,feasible,best};
}

function run(fam,templates,profiles){
 const a=expand(templates[0],fam.families,profiles),b=expand(templates[1],fam.families,profiles),fx=fixture();let tests=0;const ck=(x,msg)=>{if(!x)throw Error(msg);tests++};
 ck(a.length===36&&b.length===6,"candidate count");
 const r=select(a,b,fx),best=r.best;ck(r.checked===216&&r.feasible===216,"exhaustive fixture");ck(best.key[0]===0&&best.key[1]===0,"nonnegative lower bound attained");ck(best.result.previewOnly===true,"preview only");ck(Object.keys(best.result.purchases).length===0,"no purchases");
 ck(best.meals[0].inputs.some(x=>x.item==="ing-roedloeg"),"red onion used");ck(best.meals[0].inputs.some(x=>x.item==="ing-sorte-boenner-draenet"),"black beans used");ck(best.meals[1].inputs.some(x=>x.item==="ing-portobello"),"portobello used");
 ck(best.meals.every(m=>m.inputs.some(x=>x.item==="ing-jasminris")),"shared rice");
 ck(best.result.terminal.ml===20&&best.result.terminal.g===15,"durable residual not waste");
 const base=evaluate([a[0],b[0]],fx);ck(base.ok&&base.cash>0&&base.waste.g>0,"baseline worse");ck(JSON.stringify(fx.stock)===best.result.initial,"stock immutable");
 ck(!evaluate([a[0],a[1]],fx).ok,"same identity rejected");
 ck(!evaluate([a[0],b[0]],{...fx,stock:fx.stock.map(l=>l.id==="red"?{...l,eligible:false}:l)}).ok,"unknown eligibility fails");
 ck(!evaluate([a[0],b[0]],{...fx,packs:{}}).ok,"missing pack not free");
 const half={...fx,stock:fx.stock.map(l=>l.id==="rice"?{...l,quantity:150}:l)};const hr=evaluate(best.meals,half);ck(hr.ok&&hr.purchases["ing-jasminris"]===1&&hr.cash===1100,"shared shortage buys one pack");
 ck(hr.terminal.g===365,"unused rice durable");
 const exp={...fx,stock:fx.stock.map(l=>l.id==="port"?{...l,lastDay:2}:l)};const er=evaluate(best.meals,exp);ck(er.ok&&er.purchases["ing-portobello"]===1&&er.waste.g===250,"expiry before second meal");
 const wrong={...fx,packs:{...fx.packs,"ing-jasminris":{...fx.packs["ing-jasminris"],unit:"ml"}}};ck(!evaluate(best.meals,{...wrong,stock:half.stock}).ok,"unit mismatch");
 for(const [key,q] of Object.entries(best.result.consumed)){const [item,unit]=key.split("|"),before=fx.stock.filter(l=>l.item===item&&l.unit===unit).reduce((n,l)=>n+l.quantity,0),after=best.result.lots.filter(l=>l.item===item&&l.unit===unit).reduce((n,l)=>n+l.quantity,0);ck(before===q+after,"mass balance "+key)}
 return {tests,enumerated:r.checked,feasible:r.feasible,best:{wasteGrams:best.key[0],cashCents:best.key[1],purchases:best.result.purchases,choices:best.meals.map(m=>({base:m.base,items:m.inputs.map(n=>n.item)})),terminal:best.result.terminal},fixedFirstBaseline:{cashCents:base.cash,wasteGrams:base.waste.g},scope:"synthetic preview only; integer inputs, one SKU per item, no actual safety/stock, nutrition, capacity, real prices or production approval"};
}
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const profiles=['FLAVOR_PROFILE_PILOT.json','FLAVOR_PROFILE_BATCH_B.json','FLAVOR_PROFILE_BATCH_C.json'].flatMap(n=>read(n).profiles);
console.log(JSON.stringify(run(read('INGREDIENT_FAMILIES.json'),read('FAMILY_RECIPE_TEMPLATES.json').templates,profiles),null,2));
