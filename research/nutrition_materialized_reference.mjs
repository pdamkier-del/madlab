// MADLAB-035 reference supplement. All fixture data synthetic; no production nutrition.
function nutritionReference(meal, catalog, profiles, conversions) {
 const nutrients=['kcal','protein','fat','availableCarbs','fiber'];
 if(!Number.isInteger(meal.portions)||meal.portions<1||!Array.isArray(meal.inputs)||!meal.inputs.length)throw Error('invalid materialized meal');
 const totals=Object.fromEntries(nutrients.map(n=>[n,0])),missing=Object.fromEntries(nutrients.map(n=>[n,[]]));
 const seen=new Set(),details=[];
 for(const line of meal.inputs){
  const {slotId,item,form,unit,basis,quantity}=line;
  if(typeof slotId!=='string'||!slotId||seen.has(slotId))throw Error('duplicate/invalid slot');
  seen.add(slotId);
  const c=Object.hasOwn(catalog,item)?catalog[item]:null;
  if(!c||!c.food||c.form!==form||c.unit!==unit||c.basis!==basis||!Number.isFinite(quantity)||quantity<0)throw Error('invalid food/form/unit/basis/quantity');
  if(quantity===0)continue;
  const p=Object.hasOwn(profiles,item)?profiles[item]:null;
  const v=Object.hasOwn(conversions,item)?conversions[item]:null;
  const factor=unit==='g'&&basis==='edible'?1:v?.reviewed===true&&v.form===form&&v.unit===unit&&v.basis===basis&&v.target==='edible-g'&&typeof v.source==='string'&&v.source.trim()&&Number.isFinite(v.factor)&&v.factor>0&&(unit!=='g'||v.factor<=1)?v.factor:null;
  const mass=factor===null?null:quantity*factor;
  const matched=p?.reviewed===true&&p.item===item&&p.form===form&&p.basis==='edible-100g'&&typeof p.source==='string'&&p.source.trim()&&typeof p.release==='string'&&p.release.trim()&&p.per100g;
  if(mass!==null&&!Number.isFinite(mass))throw Error('mass overflow');
  if(matched&&nutrients.some(n=>p.per100g[n]!==null&&p.per100g[n]!==undefined&&(!Number.isFinite(p.per100g[n])||p.per100g[n]<0)))throw Error('invalid nutrient value');
  details.push({slotId,item,quantity,unit,form,basis,edibleGrams:mass,profileSource:matched?p.source:null});
  for(const n of nutrients){
   const value=matched?p.per100g[n]:null;
   if(mass===null||value==null){missing[n].push({slotId,item,reason:mass===null?'conversion-unverified':!matched?'profile-unverified':'nutrient-missing'});continue;}
   totals[n]+=mass*value/100;
   if(!Number.isFinite(totals[n]))throw Error('nutrient overflow');
  }
 }
 if(!details.length)throw Error('empty materialized meal');
 return {portionAssumption:'equal portions; input sum, retention/yield not estimated',details,wholeDish:Object.fromEntries(nutrients.map(n=>[n,missing[n].length?null:totals[n]])),perServing:Object.fromEntries(nutrients.map(n=>[n,missing[n].length?null:totals[n]/meal.portions])),knownSubtotal:Object.fromEntries(nutrients.map(n=>[n,totals[n]])),missing};
}

function runNutritionFixtures(){
 const C={a:{food:true,form:'raw',unit:'g',basis:'edible'},b:{food:true,form:'raw',unit:'g',basis:'edible'},oil:{food:true,form:'liquid',unit:'ml',basis:'as-used'},egg:{food:true,form:'raw',unit:'stk',basis:'whole'},gross:{food:true,form:'raw',unit:'g',basis:'gross'},soap:{food:false,form:'solid',unit:'stk',basis:'whole'}};
 const profile=(item,form,per100g)=>({item,form,reviewed:true,basis:'edible-100g',source:'SYNTHETIC',release:'fixture-1',per100g});
 const A={kcal:100,protein:10,fat:2,availableCarbs:8,fiber:3},B={kcal:200,protein:20,fat:4,availableCarbs:16,fiber:0};
 const P={a:profile('a','raw',A),b:profile('b','raw',B),oil:profile('oil','liquid',{kcal:900,protein:0,fat:100,availableCarbs:0,fiber:0}),egg:profile('egg','raw',A),gross:profile('gross','raw',A)};
 const cv=(item,factor)=>({reviewed:true,source:'SYNTHETIC',form:C[item].form,unit:C[item].unit,basis:C[item].basis,target:'edible-g',factor});
 const V={oil:cv('oil',.9),egg:cv('egg',50),gross:cv('gross',.8)};
 const line=(slotId,item,quantity)=>({slotId,item,quantity,form:C[item].form,unit:C[item].unit,basis:C[item].basis});
 const calc=(inputs,portions=2,p=P,v=V)=>nutritionReference({portions,inputs},C,p,v);
 const results=[];function check(name,ok){if(!ok)throw Error(name);results.push(name)}
 function rejects(name,fn){let failed=false;try{fn()}catch{failed=true}check(name,failed)}
 const base=[line('main','a',200),line('fat','oil',10)];
 const r=calc(base);
 check('base sum and equal portion',r.wholeDish.kcal===281&&r.perServing.kcal===140.5);
 check('protein scales independently',r.wholeDish.protein===20&&r.perServing.protein===10);
 check('ml conversion explicit',r.details[1].edibleGrams===9);
 check('replace with validated materialized line, not stale recipe values',calc([line('main','b',160),base[1]]).wholeDish.kcal===401);
 check('replacement changes protein and fibre',calc([line('main','b',160),base[1]]).wholeDish.protein===32&&calc([line('main','b',160),base[1]]).wholeDish.fiber===0);
 check('portion change with same actual input',calc(base,4).perServing.kcal===70.25);
 check('scaled quantities and portions retain per-portion values',calc(base.map(x=>({...x,quantity:x.quantity*2})),4).perServing.kcal===140.5);
 check('verified piece conversion',calc([line('e','egg',2)]).wholeDish.kcal===100);
 check('gross mass edible fraction',calc([line('g','gross',125)]).wholeDish.kcal===100);
 check('missing density stays unknown with known subtotal',calc(base,2,P,{}).wholeDish.kcal===null&&calc(base,2,P,{}).knownSubtotal.kcal===200);
 check('unreviewed conversion not used',calc(base,2,P,{oil:{...V.oil,reviewed:false}}).wholeDish.kcal===null);
 check('wrong conversion source form not used',calc(base,2,P,{oil:{...V.oil,form:'solid'}}).wholeDish.kcal===null);
 check('profile missing one nutrient only affects that nutrient',calc(base,2,{...P,a:{...P.a,per100g:{...A,fiber:null}}}).wholeDish.fiber===null&&calc(base,2,{...P,a:{...P.a,per100g:{...A,fiber:null}}}).wholeDish.kcal===281);
 check('numeric zero remains known',calc([line('b','b',100)]).wholeDish.fiber===0);
 check('missing profile does not invent zero',calc([line('a','a',100)],2,{}).wholeDish.kcal===null);
 check('unreviewed match not used',calc([line('a','a',100)],2,{a:{...P.a,reviewed:false}}).wholeDish.kcal===null);
 check('wrong profile form not used',calc([line('a','a',100)],2,{a:{...P.a,form:'cooked'}}).wholeDish.kcal===null);
 check('total carbohydrate cannot substitute available carbs',calc([line('a','a',100)],2,{a:{...P.a,per100g:{kcal:100,protein:10,fat:2,totalCarbs:9,fiber:3}}}).wholeDish.availableCarbs===null);
 check('zero optional input contributes no missing value',calc([line('a','a',100),line('b','b',0)],2,{a:P.a}).wholeDish.kcal===100);
 check('two independent slots of same ingredient summed exactly once each',calc([line('x','a',100),line('y','a',100)]).wholeDish.kcal===200);
 rejects('duplicate slot rejected',()=>calc([line('x','a',100),line('x','a',100)]));
 rejects('raw/cooked mismatch rejected',()=>calc([{...line('a','a',100),form:'cooked'}]));
 rejects('unit mismatch rejected',()=>calc([{...line('a','a',100),unit:'ml'}]));
 rejects('basis mismatch rejected',()=>calc([{...line('a','a',100),basis:'gross'}]));
 rejects('negative amount rejected',()=>calc([line('a','a',-1)]));
 rejects('non-food input rejected',()=>calc([line('s','soap',1)]));
 rejects('invalid portions rejected',()=>calc(base,0));
 rejects('negative nutrient rejected',()=>calc([line('a','a',100)],2,{a:{...P.a,per100g:{...A,kcal:-1}}}));
 rejects('empty meal rejected',()=>calc([line('a','a',0)]));
 check('inputs untouched',base[0].quantity===200&&base[1].quantity===10&&P.a.per100g.kcal===100);
 return {passed:results.length,tests:results,syntheticBase:r.wholeDish,syntheticReplacement:calc([line('main','b',160),base[1]]).wholeDish,scope:'Standalone synthetic materialized-input aggregation; no source data or culinary validation, no app integration or Node/CI'};
}

console.log(JSON.stringify(runNutritionFixtures(),null,2));
