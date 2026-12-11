// Bounded edible reference declarations for exact reviewed base inputs, not stock conversions.
// Whole measured olive oil, pure salt and pure dried thyme inputs are edible as added.
// Untrimmed produce, generic rice, meat fat variants and unknown beans remain unknown.
const presets={
 'ml-beef-patties':{'meal:3':['olie','flydende','ml','DTU:1467:olie'],'meal:6':['salt','tør','g','DTU:417+556:salt']},
 'ml-beef-chili':{'meal:8':['olie','flydende','ml','DTU:1467:olie'],'meal:9':['salt','tør','g','DTU:417+556:salt']},
 'ml-ratatouille-beans':{'meal:6':['olie','flydende','ml','DTU:1467:olie'],'meal:7':['ing-timian-toerret','tør','g','NOR:06.172:ing-timian-toerret'],'meal:9':['salt','tør','g','DTU:417+556:salt']}
};
export function recipeNutritionSelections(meal){
 if(meal.sourceVersion!=='ordinary-base-v1'||meal.variant!==''||meal.activationReview!=='2aa5e6ee0e0e1785bb386892f57916eebc954ce2')return {};
 const rule=Object.hasOwn(presets,meal.id)?presets[meal.id]:{},selections={};
 for(const i of meal.inputs){const p=Object.hasOwn(rule,i.slotId)?rule[i.slotId]:null;if(p&&i.item===p[0]&&i.form===p[1]&&i.unit===p[2])selections[i.slotId]=p[3];}
 return selections;
}
