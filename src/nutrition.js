import {datasets} from './research.js';

export const nutrientKeys = ['kcal','protein','fat','carbs'];

export function fridaIndex(rows,catalog) {
  const result = {};
  for (const row of rows) {
    const item = Object.hasOwn(catalog,row.item) ? catalog[row.item] : null;
    if (!item || (item.kind==='nonfood'||item.food===false) || item.unit!=='g' || !item.form || row.form!==item.form || Object.hasOwn(result,row.item)
        || row.basis!=='edible-100g' || row.release!==datasets.frida.version || !/^\d+$/.test(row.foodId ?? '')
        || !row.per100g || !nutrientKeys.every(key=>Object.hasOwn(row.per100g,key)
          && (row.per100g[key]===null || (Number.isFinite(row.per100g[key]) && row.per100g[key]>=0)))) {
      throw Error('Frida-rækken mangler en entydig råvareform, et fødevare-id eller kontrollerede næringsfelter.');
    }
    result[row.item] = {dataset:'frida',release:row.release,foodId:String(row.foodId),basis:row.basis,
      per100g:Object.fromEntries(nutrientKeys.map(key=>[key,row.per100g[key]]))};
  }
  return result;
}

export function estimateNutrition(recipe,index) {
  const perServing = {};
  const missing = {};
  for (const nutrient of nutrientKeys) {
    let subtotal = 0;
    missing[nutrient] = [];
    for (const [ingredient,grams] of Object.entries(recipe.need)) {
      const value = index[ingredient]?.per100g[nutrient];
      if (value==null) missing[nutrient].push(ingredient);
      else subtotal += value * grams / 100;
    }
    perServing[nutrient] = missing[nutrient].length ? null : subtotal / recipe.portions;
  }
  return {perServing,missing};
}

// Populate only from reviewed, licensed mappings. An unreviewed download is never app data.
export const nutritionIndex = {};
