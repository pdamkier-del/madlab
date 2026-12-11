import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),cwd=root,check=process.argv.includes('--check'),sources=[];
function read(commit,path){const bytes=execFileSync('git',['show',commit+':'+path],{cwd,maxBuffer:5000000});sources.push({commit,path,gitBlob:execFileSync('git',['rev-parse',commit+':'+path],{cwd}).toString().trim(),sha256:createHash('sha256').update(bytes).digest('hex')});return JSON.parse(bytes);}
const r04='99297b90d4fa4799e96403337a686b5dea296c1d',flavor='6e328c863b544d3337a4a077883fe0f16a1d8814';
const cases=read(r04,'research/RECIPE_VARIANT_REVIEW.json');
const compatibilityOverrides=[];
for(const c of cases.cases){
 c.sourceVersion='r04-'+cases.version+'@'+r04+'+legacy-ground-cumin-v1';
 for(const [kind,components]of [['base',c.components],['alternative',c.alternatives.map(a=>a.component)]])for(const comp of components)for(const slot of comp.needs)if(slot.id==='spidskommen'&&slot.form==='tør'){
  slot.sourceForm='tør';slot.form='stødt';compatibilityOverrides.push({recipe:c.id,kind,component:comp.id,item:slot.id,sourceForm:'tør',effectiveForm:'stødt',reason:'Preserve existing ground legacy identity; dry treatment does not establish whole-seed physical form.'});
 }
}
const profiles=['FLAVOR_PROFILE_PILOT.json','FLAVOR_PROFILE_BATCH_B.json','FLAVOR_PROFILE_BATCH_C.json'].flatMap(n=>read(flavor,'research/'+n).profiles),families=read(flavor,'research/INGREDIENT_FAMILIES.json'),templates=read(flavor,'research/FAMILY_RECIPE_TEMPLATES.json');
const registry=read(flavor,'research/CUISINE_FAMILY_RECIPE_REGISTRY.json');
for(const e of registry.entries){e.sourceVersion='cuisine-family@'+flavor+'+legacy-ground-cumin-v1';for(const s of e.slots)if(s.item==='spidskommen'&&s.form==='tør'){s.sourceForm='tør';s.form='stødt';compatibilityOverrides.push({recipe:e.baseIdentity,kind:'registry-slot',slot:s.slotId,sourceForm:'tør',effectiveForm:'stødt',reason:'Preserve existing ground legacy identity.'});}}
if(cases.cases.length!==10||profiles.length!==103||families.families.length!==43||templates.templates.length!==2)throw Error('Unexpected research fixture set');
await mkdir(new URL('../tests/fixtures/',import.meta.url),{recursive:true});
for(const [name,data]of [['recipe-cases.json',cases],['recipe-family-candidates.json',{profiles,families,templates,registry}],['recipe-source.manifest.json',{status:'test-only editorial research; no runtime promotion',sources,compatibilityOverrides}]]){
 const url=new URL('../tests/fixtures/'+name,import.meta.url),content=JSON.stringify(data,null,2)+'\n';
 if(check){if((await readFile(url,'utf8')).replace(/\r\n/g,'\n')!==content)throw Error('Fixture differs: '+name);}else await writeFile(url,content);
}
console.log(JSON.stringify({cases:10,profiles:103,families:43,familyTemplates:2,check,runtimePromotion:false}));
