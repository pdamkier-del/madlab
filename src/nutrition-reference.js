import {nutritionReference} from './nutrition-reference-data.js';

export const referenceNutrients = Object.freeze(['kcal','protein','fat','availableCarbs','fiber']);
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const finite = n => Number.isFinite(n) && n >= 0 && n <= 1e9;
const fail = () => { throw Error('Ugyldigt næringsgrundlag eller ingrediensvalg.'); };

// Typed, bounded selections. The research prose is displayed, never parsed as permission.
export const referenceVariants = Object.freeze({
  'DTU:305:pasta': {formulation:'ordinary-wheat',processing:'dry'},
  'DTU:1812:kikaert': {formulation:'canned-in-water',processing:'drained'},
  'DTU:1467:olie': {formulation:'olive-oil',processing:'whole-oil'},
  'DTU:417+556:salt': {formulation:'pure-sodium-chloride',processing:'dry'},
  'NOR:06.701:ing-kokosmaelk-konserves': {formulation:'regular-canned-coconut-milk',processing:'homogenized-whole-contents'},
  'NOR:06.780:ing-kokosmaelk-konserves': {formulation:'reduced-fat-canned-coconut-milk',processing:'homogenized-whole-contents'}
});

export function referenceOptions(input) {
  const row=nutritionReference.rows.find(r=>r.catalogId===input.item && r.form===input.form);
  return row?.profiles.filter(p=>p.referenceDecision==='direct-reference'||Object.hasOwn(referenceVariants,p.profileId))??[];
}

// A declaration is scoped to the exact materialized slot/item/form/quantity/unit/basis.
// It describes the prepared edible input; it never converts or edits household stock.
export function nutritionDeclaration(input, profileId, facts, method='weighed-edible-g') {
  return {input:{...input},profileId,facts:{...facts},method};
}

export function estimateReferenceNutrition(meal,declarations={}) {
  if(!record(meal)||!Array.isArray(meal.inputs)||meal.inputs.length>1000||!Number.isInteger(meal.portions)||meal.portions<1||meal.portions>20||!record(declarations))fail();
  const ids=new Set(), totals=Object.fromEntries(referenceNutrients.map(k=>[k,0])), missing=Object.fromEntries(referenceNutrients.map(k=>[k,[]]));
  const ingredients=[];
  for(const input of meal.inputs) {
    if(!record(input)||typeof input.slotId!=='string'||!input.slotId||ids.has(input.slotId)||typeof input.item!=='string'||typeof input.form!=='string'||typeof input.basis!=='string'||!finite(input.quantity)||!['g','ml','stk'].includes(input.unit))fail();
    ids.add(input.slotId);
    const declaration=Object.hasOwn(declarations,input.slotId)?declarations[input.slotId]:null;
    const p=referenceOptions(input).find(p=>p.profileId===declaration?.profileId);
    let grams=null, reason='matching-edible-input-not-declared';
    if(input.quantity===0){grams=0;reason=null;}
    else if(p && record(declaration?.input) && Object.keys(input).every(k=>declaration.input[k]===input[k]) && Object.keys(declaration.input).length===Object.keys(input).length) {
      const required=referenceVariants[p.profileId];
      const matched=!required || record(declaration.facts)&&Object.keys(declaration.facts).length===Object.keys(required).length&&Object.entries(required).every(([k,v])=>declaration.facts[k]===v);
      if(matched && input.unit==='g' && ['declared','mass_basis_unverified','gross_or_edible_unknown','drained_mass','edible-g','drained-g'].includes(input.basis) && declaration.method==='weighed-edible-g'){grams=input.quantity;reason=null;}
      else if(matched && input.unit==='ml' && ['declared','volume_needs_density','edible-ml'].includes(input.basis) && p.profileId==='DTU:1467:olie' && declaration.method==='olive-oil-FAO-INFOODS-v2-p11'){grams=input.quantity*0.918;reason=null;}
      else reason=matched?'conversion-unknown':'variant-not-matched';
    }
    const values={},perServing={};
    for(const k of referenceNutrients){
      const v=grams===0?0:grams!==null&&p?.referencePer100g[k]!=null?p.referencePer100g[k]*grams/100:null;
      if(v!==null && !finite(v))fail();
      values[k]=v;perServing[k]=v===null?null:v/meal.portions;
      if(v===null)missing[k].push(input.slotId);else totals[k]+=v;
      if(!finite(totals[k]))fail();
    }
    ingredients.push({slotId:input.slotId,item:input.item,grams,profileId:grams!==null&&p?p.profileId:null,reason,total:values,perServing,estimate:p?.referenceDecision==='conditional-estimate',qualifiers:p?.qualifiers??p?.evidence??null});
  }
  if(Object.keys(declarations).some(id=>!ids.has(id)))fail();
  const total={},perServing={},knownPerServing={};
  for(const k of referenceNutrients){total[k]=missing[k].length?null:totals[k];perServing[k]=total[k]===null?null:total[k]/meal.portions;knownPerServing[k]=totals[k]/meal.portions;}
  return {release:nutritionReference.release,ingredients,total,perServing,knownSubtotal:totals,knownPerServing,missing,complete:referenceNutrients.every(k=>missing[k].length===0),certified:false};
}
