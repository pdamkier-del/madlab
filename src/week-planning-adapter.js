import {recipeSeasonTags} from './recipe-seasons.js';
import {catalog,recipes} from './data.js';
import {dish,packFor} from './domain.js';
import {eligibleBatchIds,requiredEquipment,equipmentNames} from './recipe-eligibility.js';
import {recipeNutritionSelections} from './recipe-nutrition-presets.js';
import {estimateReferenceNutrition,nutritionDeclaration,referenceVariants} from './nutrition-reference.js';
const legacy=new Set(recipes.map(r=>r.id));
// Only accepted ordinary bases and their already-reviewed legacy swaps; never raw batch previews.
export function runtimePlanningContext(state){
 const entries=[...recipes.flatMap(r=>['',...Object.keys(r.swap??{})].map(variant=>({id:r.id+(variant?'--'+variant:''),baseId:r.id,variant}))),...eligibleBatchIds.map(id=>({id,baseId:id,variant:''}))].map(e=>{
  const base=dish(e.baseId,2,e.variant),equipment=legacy.has(e.baseId)?null:requiredEquipment(e.baseId).map(k=>equipmentNames[k]);
  return {...e,technicalEligible:true,metadata:{cuisines:[base.region],equipment,techniques:null,activeMinutes:null,elapsedMinutes:null,leadMinutes:null,mealTypes:['dinner'],ambitions:null,seasons:recipeSeasonTags(e.baseId)},materialize:portions=>{
   const meal=dish(e.baseId,portions,e.variant),selected=recipeNutritionSelections(meal),declarations={};
   for(const i of meal.inputs)if(Object.hasOwn(selected,i.slotId)){const profile=selected[i.slotId];declarations[i.slotId]=nutritionDeclaration(i,profile,referenceVariants[profile]??{},i.unit==='ml'?'olive-oil-FAO-INFOODS-v2-p11':'weighed-edible-g');}
   const nutrition=estimateReferenceNutrition(meal,declarations);
   return {...meal,meatG:(meal.need['ing-hakket-oksekoed-8-12']??0),nutrition:nutrition.total,knownNutritionSubtotal:nutrition.knownSubtotal,missingNutritionSlots:nutrition.missing};
  }};
 });
 return {version:'accepted-nine-bases-v1',meatDefinition:'Raw terrestrial-meat inputs in dinners; current accepted set contains beef only, not milk/cheese.',products:Object.fromEntries(Object.entries({...catalog,...state.custom}).map(([id,p])=>[id,{...p,edibleGrams:false}])),entries,pack:(item,start)=>{
  const p=packFor(item,state,start);if(!p)return null;
  const raw=p.price==null?null:p.price*100,cents=raw!==null&&Number.isFinite(raw)&&Number.isSafeInteger(Math.round(raw))&&Math.abs(raw-Math.round(raw))<1e-6?Math.round(raw):null;
  return {...p,unit:catalog[item]?.unit??state.custom[item]?.unit,priceOre:cents,priceVerified:cents!==null&&p.source!=='Illustrativ pris',zone:catalog[item]?.zone??null};
 }};
}
