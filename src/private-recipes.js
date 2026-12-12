import {shape,safeId,isRecord,calendarDate} from './contracts.js';
import {parseRecipeDrafts,prepareRecipeImport,setRecipeApproval} from './recipe-household-helpers.js';
import {catalog} from './data.js';
import {hasBatchRecipe} from './recipe-batch.js';
import {materializeInputs} from './recipe-engine.js';

export const emptyRecipeBook=()=>({version:1,recipes:{},approvals:{}});
export const isPrivateRecipe=id=>typeof id==='string'&&id.startsWith('private-');
const products=state=>({...catalog,...state.custom});
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export const householdApprovals=state=>Object.fromEntries(Object.entries(state.recipeBook?.approvals??{}).map(([id,a])=>[id,a.status]));
export function privateRecipes(state){return Object.values(state.recipeBook?.recipes??{}).map(r=>({id:r.id,version:r.version,archived:r.archived,...r.versions.at(-1).draft,...r.versions.at(-1).timing}));}
function timing(value){
 if(value===null||value===undefined)return {activeMinutes:null,elapsedMinutes:null,leadMinutes:null};
 shape(value,['activeMinutes','elapsedMinutes','leadMinutes']);const result={};for(const k of ['activeMinutes','elapsedMinutes','leadMinutes']){const n=value[k]??null;if(n!==null&&(!Number.isInteger(n)||n<0||n>10080))throw Error('Ugyldig tidsangivelse.');result[k]=n;}
 if(result.activeMinutes!==null&&result.elapsedMinutes!==null&&result.activeMinutes>result.elapsedMinutes)throw Error('Aktiv tid overstiger samlet tid.');return result;
}
export function recipeDraftInput(drafts){return JSON.stringify({version:1,recipes:drafts.map(d=>({name:d.name,basePortions:d.basePortions,ingredients:d.ingredients.map(i=>({item:i.item,amount:i.amount,unit:i.unit,...(i.form?{form:i.form}:{}),...(i.item===null?{name:i.name}:{})})),steps:d.steps,...(d.cuisine?{cuisine:d.cuisine}:{}),seasons:d.seasons??[],equipment:d.equipment??[]}))});}
export function validateRecipeBook(state){
 if(state.recipeBook===undefined)return;
 const book=shape(state.recipeBook,['version','recipes','approvals'],['version','recipes','approvals']);if(book.version!==1||!isRecord(book.recipes)||!isRecord(book.approvals)||Object.keys(book.recipes).length>200||JSON.stringify(book).length>500000)throw Error('Ugyldig eller for stor privat kogebog.');
 for(const [id,r]of Object.entries(book.recipes)){
  shape(r,['id','version','archived','versions'],['id','version','archived','versions']);if(!safeId(id,160)||!isPrivateRecipe(id)||r.id!==id||typeof r.archived!=='boolean'||!Array.isArray(r.versions)||!r.versions.length||r.versions.length>30||r.version!==r.versions.length)throw Error('Ugyldig opskriftsversion.');
  r.versions.forEach((v,index)=>{shape(v,['version','draft','timing','eventId','date'],['version','draft','timing','eventId','date']);if(v.version!==index+1||!safeId(v.eventId,160)||!calendarDate(v.date))throw Error('Ugyldig opskriftshistorik.');const parsed=parseRecipeDrafts(recipeDraftInput([v.draft]),products(state),[]);if(!parsed.canSave||canonical(parsed.drafts[0])!==canonical(v.draft)||canonical(timing(v.timing))!==canonical(v.timing))throw Error('Opskriftens kilde eller råvaregrundlag er ændret.');});
 }
 for(const [id,a]of Object.entries(book.approvals)){shape(a,['status','revision','eventId','date'],['status','revision','eventId','date']);if(!safeId(id,160)||!Object.hasOwn(book.recipes,id)&&!hasBatchRecipe(id)||!['approved','rejected','pending'].includes(a.status)||!Number.isSafeInteger(a.revision)||a.revision<1||a.revision>state.revision||!safeId(a.eventId,160)||!calendarDate(a.date))throw Error('Ugyldig fælles opskriftsstatus.');}
}
export function applyRecipeCommand(state,c){
 const book=structuredClone(state.recipeBook??emptyRecipeBook()),p=c.payload;state.recipeBook=book;
 const changes=[];const setApproval=(id,status)=>{book.approvals[id]={status,revision:state.revision+1,eventId:c.id,date:c.date};};
 if(c.kind==='recipe-save'){
  const existing=privateRecipes(state),editing=p.id??null,r=editing?book.recipes[editing]:null;if(editing&&(!r||p.expectedVersion!==r.version)||!editing&&p.expectedVersion!==0)throw Error('Opskriften er ændret. Kontrollér kladden igen.');
  const drafts=prepareRecipeImport(p.input,products(state),existing.filter(x=>x.id!==editing),true),times=timing(p.timing);
  if(editing&&drafts.length!==1)throw Error('Ret kun én opskrift ad gangen.');if(p.approval!==undefined&&!['approved','pending'].includes(p.approval))throw Error('Ugyldigt valg ved gem.');
  drafts.forEach((draft,i)=>{const id=editing??'private-'+c.id+'-'+i;if(!safeId(id,160)||!editing&&Object.hasOwn(book.recipes,id))throw Error('Opskrifts-ID findes allerede eller er for langt.');const prior=book.recipes[id],version=(prior?.version??0)+1;book.recipes[id]={id,version,archived:prior?.archived??false,versions:[...(prior?.versions??[]),{version,draft,timing:times,eventId:c.id,date:c.date}]};setApproval(id,editing?'pending':p.approval??'pending');changes.push({id,version,approval:book.approvals[id].status});});
 }else if(c.kind==='recipe-archive'){
  const r=book.recipes[p.id];if(!r||r.version!==p.expectedVersion)throw Error('Opskriften er ændret. Genindlæs først.');r.archived=p.archived;changes.push({id:p.id,version:r.version,archived:p.archived});
 }else if(c.kind==='recipe-approval'){
  const known=[...Object.keys(book.recipes),...(hasBatchRecipe(p.id)?[p.id]:[])];setRecipeApproval(householdApprovals(state),p.id,p.status,known);setApproval(p.id,p.status);changes.push({id:p.id,approval:p.status});
 }else throw Error('Ukendt opskriftshandling.');
 state.events.push({id:c.id,type:c.kind,date:c.date,recipeId:p.id??null,changes});return state;
}
export function privateDish(state,id,portions,version){
 const r=state.recipeBook?.recipes[id],v=r?.versions.find(v=>v.version===(version??r.version));if(!v||!Number.isInteger(portions)||portions<1||portions>20)throw Error('Ukendt privat opskrift eller version.');
 const d=v.draft,materialized=materializeInputs(d.ingredients.map((i,n)=>({slotId:'private:'+n,componentId:'main',item:i.item,form:i.form,unit:i.unit,basis:i.basis,quantity:Math.round(i.amount*portions/d.basePortions*1e6)/1e6})),products(state));
 if(materialized.inputs.length!==d.ingredients.length)throw Error('Den skalerede mængde er for lille.');
 return {id,name:d.name,baseIdentity:id,portions,variant:'',recipeVersion:v.version,sourceVersion:'private-recipes-v1:'+v.version,materializationVersion:1,classification:'private-unreviewed',label:'Egen opskrift',description:'Privat opskrift · ikke fagligt kontrolleret',region:d.cuisine??'Eget køkken',steps:[...d.steps],equipment:[...d.equipment],seasons:[...d.seasons],time:v.timing.elapsedMinutes,...v.timing,...materialized};
}
export function assertPrivateSelection(state,slot,acknowledged){
 const r=state.recipeBook?.recipes[slot.id];if(!r||r.archived||slot.recipeVersion!==r.version||householdApprovals(state)[slot.id]!=='approved'||acknowledged!==true)throw Error('Bekræft den aktuelle egen opskrift og dens fremgangsmåde før manuel planlægning.');
 const required=r.versions.at(-1).draft.equipment;if(required.some(e=>!state.equipment.includes(e)))throw Error('Afstem opskriftens udstyr i husstandsindstillingerne.');
}
