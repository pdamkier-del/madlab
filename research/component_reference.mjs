// MADLAB-082 synthetic accounting reference. No validated food procedure. No real household data.
export function allocateBatch(input, streams, options={}) {
 const tol=1e-8, near=(a,b)=>Math.abs(a-b)<=tol, finite=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
 const known=x=>x!==null&&finite(x);
 if(!finite(input.mass)||input.mass<=0||!finite(input.waterGain)||!finite(input.externalLoss)||!Array.isArray(streams)||!streams.length||new Set(streams.map(s=>s.id)).size!==streams.length||streams.some(s=>!finite(s.mass)||!["component","byproduct","waste","loss"].includes(s.kind)||!finite(s.valueFraction)))throw Error("bad-basis");
 if(!near(input.mass+input.waterGain,streams.reduce((a,s)=>a+s.mass,0)+input.externalLoss))throw Error("mass-balance");
 if(!near(streams.reduce((a,s)=>a+s.valueFraction,0),1))throw Error("value-allocation");
 if(input.cost!==null&&!finite(input.cost))throw Error("cost");
 const keys=Object.keys(input.nutrients??{}); const fractions=options.nutrientFractions??{};
 for(const k of keys){if(input.nutrients[k]!==null&&!finite(input.nutrients[k]))throw Error("nutrient");if(fractions[k]!==undefined){const f=fractions[k];if(streams.some(s=>!finite(f[s.id]))||!finite(f.untrackedLoss)||!near(streams.reduce((a,s)=>a+f[s.id],0)+f.untrackedLoss,1))throw Error("nutrient-allocation");}}
 return streams.map(s=>({...s,cost:known(input.cost)?input.cost*s.valueFraction:null,nutrients:Object.fromEntries(keys.map(k=>[k,known(input.nutrients[k])&&fractions[k]!==undefined?input.nutrients[k]*fractions[k][s.id]:null]))}));
}

export function releaseDecision(run) {
 if(run.mode!=="approved-procedure"||run.approved!==true||run.procedureVersion==null||run.reviewValid!==true||run.officialScopeVerified!==true||run.equipmentVerified!==true||run.actualConfirmed!==true||run.criticalMeasurementsComplete!==true||run.deviationResolved!==true||run.ledgerRevisionValid!==true||run.outputBasisVerified!==true||run.storageRulesVerified!==true)return "blocked";
 return "eligible-for-atomic-commit";
}

function suite(){
 const tests=[],test=(name,fn)=>{if(!fn())throw Error(name);tests.push(name)},reject=fn=>{try{fn();return false}catch{return true}};
 const input={mass:500,waterGain:0,externalLoss:0,cost:20,nutrients:{protein:40,fat:10,carbs:null}};
 const streams=[{id:"main",kind:"component",mass:300,valueFraction:0.8},{id:"side",kind:"byproduct",mass:180,valueFraction:0.15},{id:"waste",kind:"waste",mass:20,valueFraction:0.05}];
 const fractions={protein:{main:0.65,side:0.3,waste:0.05,untrackedLoss:0}};
 const b=allocateBatch(input,streams,{nutrientFractions:fractions});
 test("material balance",()=>b.reduce((a,s)=>a+s.mass,0)===500);
 test("known value allocated once",()=>b.reduce((a,s)=>a+s.cost,0)===20&&b[0].cost===16);
 test("nutrient distinct distribution",()=>b[0].nutrients.protein===26&&b[1].nutrients.protein===12&&b[2].nutrients.protein===2);
 test("unmeasured nutrient allocation unknown",()=>b.every(s=>s.nutrients.fat===null&&s.nutrients.carbs===null));
 test("unknown cost preserved",()=>allocateBatch({...input,cost:null},streams).every(s=>s.cost===null));
 test("bad mass balance rejected",()=>reject(()=>allocateBatch(input,[...streams.slice(0,2),{...streams[2],mass:10}])));
 test("duplicate stream rejected",()=>reject(()=>allocateBatch(input,[...streams.slice(0,2),{...streams[2],id:"main"}])));
 test("double allocated value rejected",()=>reject(()=>allocateBatch(input,[{...streams[0],valueFraction:1},...streams.slice(1)])));
 test("double allocated nutrient rejected",()=>reject(()=>allocateBatch(input,streams,{nutrientFractions:{protein:{...fractions.protein,side:0.7}}})));
 test("water and evaporation separately",()=>allocateBatch({mass:100,waterGain:50,externalLoss:20,cost:3,nutrients:{}},[{id:"out",kind:"component",mass:130,valueFraction:1}])[0].mass===130);
 const consumed=b[0].cost*(150/b[0].mass); const terminal=b[0].cost-consumed+b[1].cost;
 test("only served share consumed; separate waste and terminal",()=>consumed===8&&terminal===11&&consumed+terminal+b[2].cost===input.cost);
 const yes={mode:"approved-procedure",approved:true,procedureVersion:"synthetic",reviewValid:true,officialScopeVerified:true,equipmentVerified:true,actualConfirmed:true,criticalMeasurementsComplete:true,deviationResolved:true,ledgerRevisionValid:true,outputBasisVerified:true,storageRulesVerified:true};
 test("synthetic complete record eligible",()=>releaseDecision(yes)==="eligible-for-atomic-commit");
 test("education-only cannot release",()=>releaseDecision({...yes,mode:"education-only"})==="blocked");
 for(const k of Object.keys(yes).filter(k=>!["mode","procedureVersion"].includes(k)))test("missing gate "+k,()=>releaseDecision({...yes,[k]:false})==="blocked");
 test("missing procedure version",()=>releaseDecision({...yes,procedureVersion:null})==="blocked");
 return {passed:tests.length,tests,fixture:{input,streams,allocated:b,consumed,terminal,wasteValue:b[2].cost},notes:"synthetic arithmetic, not a food procedure or production validator"};
}

console.log(JSON.stringify(suite(),null,2));
