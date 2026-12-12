import {normalizeSeasonTags,seasonForDate,seasonPreference} from './recipe-household-helpers.js';

// Editorial meal suggestions, not agricultural/harvest data. Unmarked is intentional.
const seeds={
 rigatoni:['sommer'],linser:['foraar','efteraar'],pita:['foraar','sommer'],misoris:['efteraar','vinter'],ris:['helaar'],boenner:['sommer','efteraar'],
 'draft-gochujang-bowl':['helaar'],'draft-chickpea-salad':['sommer'],'draft-tofu-curry':['helaar'],'draft-salmon-potato':['foraar','sommer'],
 'ml-potato-leek':['efteraar','vinter'],'ml-root-chicken':['efteraar','vinter'],'ml-cod-mash':['vinter'],'ml-cabbage-hash':['efteraar','vinter'],
 'ml-beet-barley':['efteraar'],'ml-mackerel-rye':['foraar','sommer'],'ml-beef-patties':['helaar'],'ml-mushroom-barley':['efteraar'],
 'ml-lemon-chicken-bulgur':['foraar','sommer'],'ml-halloumi-pita':['sommer'],'ml-aubergine-chickpea':['sommer','efteraar'],
 'ml-chickpea-patties':['helaar'],'ml-korean-tofu':['helaar'],'ml-soba-tofu':['foraar'],'ml-pork-noodles':['helaar'],'ml-beef-broccoli':['helaar'],
 'ml-dal-carrot':['efteraar','vinter'],'ml-chana-spinach':['helaar'],'ml-paneer-pepper':['sommer'],'ml-green-chicken-curry':['helaar'],
 'ml-peanut-rice':['sommer'],'ml-black-bean-tacos':['sommer'],'ml-beef-chili':['efteraar','vinter'],'ml-cod-tacos':['sommer'],
 'ml-ricotta-pasta':['foraar'],'ml-lentil-spaghetti':['helaar'],'ml-ratatouille-beans':['sommer','efteraar'],'ml-mustard-chicken':['efteraar','vinter'],
 'ml-berbere-lentils':['vinter'],'ml-peru-chicken':['helaar']
};
for(const [id,tags] of Object.entries(seeds))Object.freeze(seeds[id]=normalizeSeasonTags(tags));Object.freeze(seeds);
export const seasonLabels=Object.freeze({foraar:'Forår',sommer:'Sommer',efteraar:'Efterår',vinter:'Vinter',helaar:'Helårsret'});
export function recipeSeasonTags(id,overrides={}){
 if(typeof id!=='string'||!overrides||typeof overrides!=='object'||Array.isArray(overrides))throw Error('Ugyldige opskriftsmærker.');
 return normalizeSeasonTags(Object.hasOwn(overrides,id)?overrides[id]:Object.hasOwn(seeds,id)?seeds[id]:[]);
}
export function recipeSeasonInfo(id,date,filter=false,overrides={}){
 const tags=recipeSeasonTags(id,overrides),info=seasonPreference(tags,date,filter);
 return {...info,tags,label:tags.length?tags.map(t=>seasonLabels[t]).join(' · '):'Ikke årstidsmærket'};
}
export function filterSeasonRecipes(rows,date,filter=false,overrides={}){
 if(!Array.isArray(rows))throw Error('Ugyldigt opskriftsudvalg.');
 return rows.filter(r=>recipeSeasonInfo(r.id,date,filter,overrides).eligible);
}
// Only a display preference. Does not mutate eligibility, scores, stock or baskets.
export function seasonPreferenceForSlot(date){return {seasons:[seasonForDate(date)]};}
export function seasonBadge(id,date,overrides={}){
 const s=recipeSeasonInfo(id,date,false,overrides);
 return '<small data-recipe-season class="'+(s.preferred?'eyebrow':'muted')+'">'+s.label+(s.preferred?' · Passer til årstiden':'')+'</small>';
}
export function renderSeasonFilter(date,enabled=false){
 const label=seasonLabels[seasonForDate(date)].toLocaleLowerCase('da-DK');
 return '<label class="check"><input type="checkbox" name="seasonOnly"'+(enabled?' checked':'')+'> Vis kun retter mærket '+label+' eller helår</label><small>Redaktionelle forslag til årstider – ikke oplysninger om høst eller oprindelse.</small>';
}
