// R03 research reference only. Fixtures are synthetic, not DTU observations.
export function nutritionReference(lines, portions, index, release) {
  if (!Number.isFinite(portions)||portions<=0) throw Error("positive portions required");
  const keys=["kcal","protein","fat","carbs","fiber"];
  const total=Object.fromEntries(keys.map(k=>[k,0])), missing=Object.fromEntries(keys.map(k=>[k,[]]));
  for (const [i,line] of lines.entries()) {
    if(line.nonFood===true) throw Error("nonfood in recipe");
    if(!Number.isFinite(line.amount)||line.amount<0||!["g","ml","stk"].includes(line.unit))throw Error("bad amount/unit");
    if(line.amount===0)continue;
    const label=line.id+"#"+i;
    const match=Object.hasOwn(index,line.id)?index[line.id]:null;
    let grams=null;
    if(line.unit==="g"&&line.basis==="edible") grams=line.amount;
    else if(line.conversion?.verified===true&&typeof line.conversion.source==="string"&&line.conversion.source.trim()&&line.conversion.fromUnit===line.unit&&line.conversion.fromBasis===line.basis&&line.conversion.toBasis==="edible-g"&&Number.isFinite(line.conversion.factor)&&line.conversion.factor>0) grams=line.amount*line.conversion.factor;
    if(!Number.isFinite(grams))grams=null;
    const accepted=match?.status==="approved"&&match.release===release&&match.form===line.form&&match.basis==="edible-100g";
    for(const k of keys){
      const v=accepted?match.per100g?.[k]:null;
      if(grams===null||typeof v!=="number"||!Number.isFinite(v)||v<0)missing[k].push(label);
      else total[k]+=grams*v/100;
    }
  }
  return {knownSubtotal:total,perPortion:Object.fromEntries(keys.map(k=>[k,missing[k].length?null:total[k]/portions])),missing};
}

function selfTest(fn){
  const idx={a:{status:"approved",release:"synthetic-v1",form:"raw",basis:"edible-100g",per100g:{kcal:100,protein:10,fat:2,carbs:12,fiber:null}},oil:{status:"approved",release:"synthetic-v1",form:"liquid",basis:"edible-100g",per100g:{kcal:900,protein:0,fat:100,carbs:0,fiber:0}}};
  const a={id:"a",form:"raw",amount:200,unit:"g",basis:"edible"},oil={id:"oil",form:"liquid",amount:10,unit:"ml",basis:"edible"};
  const run=(l,p=2,r="synthetic-v1")=>fn(l,p,idx,r);
  const tests=[
    ["scaling",()=>run([a]).perPortion.kcal===100],
    ["missing fiber",()=>run([a]).perPortion.fiber===null],
    ["missing ingredient",()=>run([a,{...a,id:"missing"}]).perPortion.protein===null],
    ["ml not g",()=>run([a,oil]).perPortion.kcal===null],
    ["conversion",()=>run([a,{...oil,conversion:{verified:true,source:"synthetic fixture only",fromUnit:"ml",fromBasis:"edible",toBasis:"edible-g",factor:0.9}}]).perPortion.kcal===140.5],
    ["form mismatch",()=>run([{...a,form:"cooked"}]).perPortion.kcal===null],
    ["release mismatch",()=>run([a],2,"wrong").perPortion.kcal===null],
    ["unverified gross basis",()=>run([{...a,basis:"gross"}]).perPortion.kcal===null],
    ["zero optional ingredient",()=>run([a,{...a,id:"missing",amount:0}]).perPortion.kcal===100],
    ["nonfood",()=>{try{run([{...a,nonFood:true}]);return false}catch{return true}}],
    ["zero portions",()=>{try{run([a],0);return false}catch{return true}}],
    ["unknown is not zero",()=>run([a,oil]).knownSubtotal.kcal===200&&run([a,oil]).perPortion.kcal===null]
  ];
  for(const [name,test] of tests) if(!test())throw Error(name);
  return tests.map(t=>t[0]);
}

console.log('Passed:', selfTest(nutritionReference).join(', '));
