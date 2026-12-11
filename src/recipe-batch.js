import {validateBatch,validateFamilyEvidence} from './recipe-batch-contract.js';
import {recipeBatchData} from './recipe-batch-data.js';
import {catalog} from './data.js';
import {safeId,safeHref,isRecord} from './contracts.js';
import {materializeRecipe,enumerateCuisineCandidates} from './recipe-engine.js';
import {validateRecipeCandidate} from './recipe-validator.js';
import {packFor,cash} from './domain.js';
const fail=message=>{throw Error(message);};
const meaningful=s=>typeof s==='string'&&s.trim().length>0;
const unique=xs=>new Set(xs).size===xs.length;
export const equipmentLabels={bowl:'Skål',grater:'Rivejern','immersion-blender':'Stavblender',knife:'Kniv',oven:'Ovn','oven-safe-dish':'Ovnfast fad',pan:'Pande',pot:'Gryde',stove:'Komfur','stove-or-oven':'Komfur eller ovn',thermometer:'Stegetermometer'};
export {validateBatch} from './recipe-batch-contract.js';
function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
export const recipeBatch=freeze(validateBatch(recipeBatchData,catalog));
export const hasBatchRecipe=id=>recipeBatch.templates.some(t=>t.id===id);
export function searchBatch({query='',equipment='',favorites=null}={}){
 if(typeof query!=='string'||query.length>200||typeof equipment!=='string'||equipment&&!Object.hasOwn(equipmentLabels,equipment)||favorites!==null&&(!Array.isArray(favorites)||!favorites.every(id=>safeId(id))))fail('Invalid recipe filter.');
 const text=query.trim().toLocaleLowerCase('da-DK');
 return recipeBatch.templates.filter(t=>(!text||(t.name+' '+t.context+' '+t.identity).toLocaleLowerCase('da-DK').includes(text))&&(!favorites||favorites.includes(t.id))&&(!equipment||t.components.some(c=>c.equipment.includes(equipment))));
}
export function previewBatch(id,options={},state=null,date=null){
 const template=recipeBatch.templates.find(t=>t.id===id);if(!template)fail('Unknown draft recipe.');
 const candidate=materializeRecipe(template,catalog,options),validation=validateRecipeCandidate(template,candidate,catalog,options);if(!validation.ok)fail('Invalid materialized draft.');
 const basket=Object.entries(candidate.need).map(([item,q])=>{const pack=state&&date?packFor(item,state,date):null;return pack?{...pack,count:Math.ceil(q/pack.pack)}:{item,quantity:q,price:null,pack:null,count:null,source:'Unknown package/price'};});
 return {template,candidate,validation,basket,cost:cash(basket),nutrition:{perServing:{kcal:null,protein:null,fat:null,carbs:null},reason:'Verified edible-basis mappings await035/036.'},profiles:candidate.inputs.map(i=>recipeBatch.profiles.find(p=>p.id===i.item)??null),missingProfiles:candidate.inputs.filter(i=>!recipeBatch.profiles.some(p=>p.id===i.item)).map(i=>i.item),approval:'preview-only',actionable:false};
}
export function familyPreviews(id,{limit=8,portions=2}={}){
 const entry=recipeBatch.registry.find(e=>e.baseIdentity===id);if(!entry)return [];
 const list=[...enumerateCuisineCandidates(entry,catalog,recipeBatch.families,recipeBatch.profiles,{limit,portions})];
 for(const c of list){const v=validateFamilyPreview(entry,c,portions);if(!v.ok)fail('Invalid family preview.');}return list;
}

export function validateFamilyPreview(entry,candidate,portions){return validateFamilyEvidence(entry,candidate,portions,catalog,recipeBatch);}
