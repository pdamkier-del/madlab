import {isRecord} from './contracts.js';
export const corpusCommit='9a348bea86a8766536cbdc0bd07477aa081cab51';
export const flavorCommit='6e328c863b544d3337a4a077883fe0f16a1d8814';
// Explicit adapter for the two published editorial source shapes. Never an approval.
export function adaptCorpus(source){
 if(!isRecord(source)||source.version!=='0.1'||source.task!=='MADLAB-043'||source.status!=='editorial-research-only'||!Array.isArray(source.cases)||source.cases.length!==40)throw Error('Unknown recipe source/version.');
 const adaptations=[],templates=structuredClone(source.cases);
 for(const t of templates){
  t.sourceVersion='corpus40@'+corpusCommit+'+adapter-v1';
  if(t.origin===undefined){if(!t.id.startsWith('ml-'))throw Error('Unknown missing origin.');t.origin='editorial:new';adaptations.push({id:t.id,field:'origin',from:null,to:'editorial:new',reason:'Corpus explicitly identifies these30 as Madlab originals.'});}
  if(isRecord(t.processWater)){
   if(t.components.length!==1||t.processWater.amount!==null||typeof t.processWater.basis!=='string')throw Error('Ambiguous process water.');
   adaptations.push({id:t.id,field:'processWater',from:structuredClone(t.processWater),reason:'Attach existing unknown cooking-water note to the sole immediate-serving component; no water quantity inferred.'});
   t.processWater=[{component:t.components[0].id,purpose:t.processWater.basis,amount:null,unit:'ml'}];
  }
  for(const [kind,components]of[['base',t.components],['alternative',t.alternatives.map(a=>a.component)]])for(const c of components){
   if(c.output?.kind==='immediate-serving'){if(c.output.yield!==null)throw Error('Unknown yield adapter.');adaptations.push({id:t.id,kind,component:c.id,field:'output.kind',from:'immediate-serving',to:'immediate-serving-component'});c.output.kind='immediate-serving-component';}
   for(const s of c.needs)if(s.id==='spidskommen'&&s.form==='tør'){adaptations.push({id:t.id,kind,component:c.id,item:s.id,field:'form',from:s.form,to:'stødt',reason:'Retain accepted legacy ground-cumin overlay; no whole-seed equivalence.'});s.form='stødt';}
  }
 }
 return {templates,adaptations};
}
