import {validateBatch} from '../src/recipe-batch-contract.js';
import {catalog} from '../src/data.js';
import {execFileSync} from 'node:child_process';
import {writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {adaptCorpus,corpusCommit,flavorCommit} from '../src/recipe-batch-source.js';
const sources=[];
function get(commit,path){const bytes=execFileSync('git',['show',commit+':'+path],{maxBuffer:5000000});sources.push({commit,path,gitBlob:execFileSync('git',['rev-parse',commit+':'+path]).toString().trim(),sha256:createHash('sha256').update(bytes).digest('hex')});return JSON.parse(bytes);}
const raw=get(corpusCommit,'research/RECIPE_CORPUS_40.json'),adapted=adaptCorpus(raw),pilot=get(flavorCommit,'research/FLAVOR_PROFILE_PILOT.json');
const profiles=[...pilot.profiles,...get(flavorCommit,'research/FLAVOR_PROFILE_BATCH_B.json').profiles,...get(flavorCommit,'research/FLAVOR_PROFILE_BATCH_C.json').profiles];
const families=get(flavorCommit,'research/INGREDIENT_FAMILIES.json'),registry=get(flavorCommit,'research/CUISINE_FAMILY_RECIPE_REGISTRY.json');
for(const e of registry.entries){e.sourceVersion='cuisine-family@'+flavorCommit+'+legacy-ground-cumin-v1';for(const s of e.slots)if(s.item==='spidskommen'&&s.form==='tør'){s.sourceForm=s.form;s.form='stødt';}}
const refs=structuredClone(raw.sources);for(const r of Object.values(refs))if(!r.url.startsWith('https://'))r.url='https://github.com/pdamkier-del/madlab/blob/'+corpusCommit+'/'+r.url;
const bundle={version:1,status:'editorial-preview-only',...adapted,sources:refs,profiles,families:families.families,registry:registry.entries,edges:pilot.edges,manifest:{sourceFiles:sources,corpusCommit,flavorCommit,activation:'held; requires independent batch/safety review',nutrition:'not activated',season:'not activated',photos:[]}};
validateBatch(bundle,catalog);
const content='// Generated from pinned Madlab-original editorial sources; never an activation.\nexport const recipeBatchData='+JSON.stringify(bundle)+';\n';
const path=new URL('../src/recipe-batch-data.js',import.meta.url);
if(process.argv.includes('--check')){if((await readFile(path,'utf8')).replace(/\r\n/g,'\n')!==content)throw Error('Recipe batch differs from pinned sources.');}else await writeFile(path,content);
console.log(JSON.stringify({templates:bundle.templates.length,profiles:profiles.length,adaptations:adapted.adaptations.length,previewOnly:true}));
