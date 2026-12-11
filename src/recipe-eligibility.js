import {recipeBatch} from './recipe-batch-core.js';
import {materializeRecipe} from './recipe-engine.js';
import {validateRecipeCandidate} from './recipe-validator.js';
import {catalog} from './data.js';

export const eligibilityVersion='ordinary-base-v1';
export const activationReview='2aa5e6ee0e0e1785bb386892f57916eebc954ce2';
const heat='https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/fem-raad-til-god-koekkenhygiejne/varm-mad-ordentligt-op';
const wash='https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/fem-raad-til-god-koekkenhygiejne/skyl-frugt-og-groent';
const basis='Mængderne er træk fra lageret på den viste rå eller drænede basis, ikke et beregnet spiseligt udbytte. Vej rå grøntsager før trimning; vej færdigkogte dåsebønner efter dræning. Ret det faktiske lagertræk ved tilberedning, hvis din vare har en anden basis. Ingen omregning fra dåsens totalvægt.';
const prepare='Vask hænder og brug rene redskaber. Skyl grøntsager før de skæres. Hold råt kød adskilt fra færdig mad. Følg varernes opbevaring, sidste anvendelsesdato og pakningsanvisninger.';
const entries={
 'ml-beef-patties':{description:'Hakkebøffer, bløde løg og bagte kartofler med en frisk sennepsdressing.',equipment:['oven','pan','stove','thermometer'],allergens:'Mælk og sennep; kontrollér produkternes deklarationer.',steps:[
  'Skyl kartoflerne og skær dem i både. Vend dem med en del af den angivne olie og salt. Bag ved 200 °C almindelig ovn til møre; ovnvarmen er kulinarisk vejledning, ikke en sikkerhedsgaranti.',
  'Skær løgene og sautér dem i noget af olien på en ren pande. Fordel den samlede olie mellem kartofler, løg og kød uden at tilføje en ekstra antaget mængde.',
  'Form bøffer efter det valgte portionsantal. Gennemsteg på panden, og mål mindst 75 °C i midten af hver bøf med stegetermometer. Brug rene redskaber til det færdige kød.',
  'Rør yoghurt og sennep med rene redskaber. Servér bøfferne med kartofler, løg og sennepsyoghurt.'
 ]},
 'ml-beef-chili':{description:'Varmende chili med oksekød, kidneybønner og ris.',equipment:['pot','pan','stove','thermometer'],allergens:'Kontrollér færdigprodukters deklarationer; ingen allergenfri garanti.',steps:[
  'Kog den angivne tørre ris efter pakningens anvisning i en separat gryde. Vand er procesvand efter behov, ikke et beregnet lagertræk eller udbytte.',
  'Hak løg og skyllet peberfrugt. Gennemsteg den rå oksefars i olien på panden; findel og vend den undervejs, så hele farsen bliver gennemstegt, før tomat og grøntsager tilsættes. Råt kød må ikke blot lunes i den færdige sauce.',
  'Tilsæt løg, peberfrugt, spidskommen, røget paprika og salt. Tilsæt passata, og lad grøntsagerne blive møre under omrøring.',
  'Brug kun færdigkogte kidneybønner fra dåse eller karton; vej den angivne mængde efter dræning. Tilsæt dem, og varm hele gryden igennem, så den er rygende varm. Servér med ris. Tørre kidneybønner er ikke en godkendt udskiftning.'
 ]},
 'ml-ratatouille-beans':{description:'Ovnbagte grøntsager i tomatsauce med hvide bønner og brød ved siden af.',equipment:['oven','pot','stove'],allergens:'Hvede/rug (gluten) afhængigt af brødet; kontrollér deklarationer.',steps:[
  'Skyl aubergine, squash og peberfrugt og skær dem i stykker. Vend med den angivne olie, timian og salt. Bag ved 200 °C almindelig ovn til grøntsagerne er møre; tiden afhænger af stykkerne og ovnen.',
  'Hak hvidløget og lad det simre med passata i en gryde. Brug færdigkogte hvide bønner fra dåse eller karton; vej mængden efter dræning. Tørre bønner er ikke en godkendt udskiftning.',
  'Vend bønner og bagte grøntsager i tomatsaucen. Varm hele retten igennem til rygende varm og servér med den angivne mængde brød.'
 ]}
};
for(const e of Object.values(entries)){Object.freeze(e.steps);Object.freeze(e.equipment);Object.freeze(e);}Object.freeze(entries);
export const eligibleBatchIds=Object.freeze(Object.keys(entries));
export const isEligibleBatch=(id,variant='')=>variant===''&&Object.hasOwn(entries,id);
export const requiredEquipment=id=>entries[id]?.equipment??[];
export const equipmentNames={oven:'Ovn',pan:'Pande',pot:'Gryde',stove:'Komfur',thermometer:'Stegetermometer'};
export function assertRecipeEquipment(state,meal){
 if(!isEligibleBatch(meal.id,meal.variant??''))return;
 const missing=requiredEquipment(meal.id).filter(k=>!state.equipment.includes(equipmentNames[k]));
 if(missing.length)throw Error('Bekræft dit køkkenudstyr i indstillinger: '+missing.map(k=>equipmentNames[k]).join(', ')+'.');
}
export function eligibleBatchDish(id,portions=2,variant='',sourceVersion){
 if(!isEligibleBatch(id,variant)||sourceVersion!==undefined&&sourceVersion!==eligibilityVersion)throw Error('Opskriften eller varianten er ikke frigivet i denne version.');
 const template=recipeBatch.templates.find(t=>t.id===id),entry=entries[id];
 const options={portions,equipment:entry.equipment},candidate=materializeRecipe(template,catalog,options);
 if(!validateRecipeCandidate(template,candidate,catalog,options).ok)throw Error('Opskriftens materialisering passer ikke.');
 return {...candidate,id,variant:'',materializationVersion:1,sourceVersion:eligibilityVersion,corpusSourceVersion:candidate.sourceVersion,eligibilityVersion,activationReview,region:template.context,label:'Fra køkkenbogen',description:entry.description,time:null,steps:[prepare,...entry.steps],allergenNote:entry.allergens,inputBasisText:basis,equipment:[...entry.equipment],safetySources:[heat,wash],inputBasisPolicy:'raw-withdrawal-v1',actionable:true,approval:'bounded-ordinary-base',certified:false};
}
export function eligibleBatchRecipes(){return eligibleBatchIds.map(id=>eligibleBatchDish(id));}
