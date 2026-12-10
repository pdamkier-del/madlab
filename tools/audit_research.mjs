import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

// Read-only audit of a separately checked-out, pinned research branch. No source
// artifact is copied into src or a runtime cache. No claim-level scientific review.
const [sourceArg,outputArg]=process.argv.slice(2);
if(!sourceArg||!outputArg)throw Error('Usage: node tools/audit_research.mjs SOURCE_CHECKOUT REPORT.json');
const source=resolve(sourceArg),expected='99297b90d4fa4799e96403337a686b5dea296c1d';
const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:source,encoding:'utf8'}).trim();
assert.equal(commit,expected,'Research head changed; review and deliberately repin.');
const dirty=execFileSync('git',['status','--porcelain','--untracked-files=all'],{cwd:source,encoding:'utf8'});
assert.equal(dirty,'','Pinned source must have no tracked changes or untracked files.');
const base=resolve(import.meta.dirname,'..');
const {catalog,recipes}=await import(pathToFileURL(join(base,'src/data.js')).href);
const json=name=>JSON.parse(readFileSync(join(source,'research',name),'utf8'));
const tsv=name=>{const [header,...lines]=readFileSync(join(source,'research',name),'utf8').trimEnd().split(/\r?\n/);const keys=header.split('\t');return lines.map(line=>{const v=line.split('\t');assert.equal(v.length,keys.length,name+' column count');return Object.fromEntries(keys.map((k,i)=>[k,v[i]]));});};
const checks=[],findings=[];const check=(label,fn)=>{try{fn();checks.push({label,passed:true});}catch(error){checks.push({label,passed:false});findings.push({check:label,detail:error.message});}};
const unique=(rows,label)=>assert.equal(new Set(rows.map(r=>r.id)).size,rows.length,label+' duplicate ID');
const candidates=tsv('INGREDIENT_CANDIDATES.tsv'),review=tsv('INGREDIENT_REVIEW.tsv');
const map=new Map(candidates.map(r=>[r.id,r]));
check('649 unique candidates and stable 649-row review overlay',()=>{assert.equal(candidates.length,649);assert.equal(review.length,649);unique(candidates,'candidate');unique(review,'review');for(const [i,row]of candidates.entries())for(const k of ['id','name','category','form','unit'])assert.equal(review[i][k],row[k]);});
check('All 22 current catalog IDs, names and units preserved',()=>{assert.equal(Object.keys(catalog).length,22);for(const[id,item]of Object.entries(catalog)){const row=map.get(id);assert.ok(row,id);for(const k of ['name','unit'])assert.equal(row[k],item[k],id+' '+k);assert.equal(row.existing,'true');}});
check('Legacy physical forms must match the current product baseline',()=>{const drift=Object.entries(catalog).flatMap(([id,item])=>map.get(id)?.form===item.form?[]:[{id,sourceForm:map.get(id)?.form,productForm:item.form}]);assert.deepEqual(drift,[],'Legacy form drift requires a reviewed overlay; no direct import.');});
check('Candidate units and distinct status/missingness are explicit',()=>{for(const r of candidates)assert.ok(r.name&&['g','ml','stk'].includes(r.unit));for(const r of review)assert.ok(['legacy_preserve','catalog_candidate','hold_clarification'].includes(r.status));assert.equal(review.filter(r=>r.status==='hold_clarification').length,21);for(const word of ['daikon','batat','katsuobushi'])assert.ok(candidates.some(r=>(r.name+' '+r.aliases).toLocaleLowerCase('da').includes(word)));});
const corpus=json('RECIPE_CORPUS_40.json'),variants=json('RECIPE_VARIANT_REVIEW.json');
function graph(components){unique(components,'component');const by=new Map(components.map(c=>[c.id,c]));const seen=new Set(),pending=new Set();function visit(id){assert.ok(by.has(id),'Unknown dependency '+id);assert.ok(!pending.has(id),'Cycle '+id);if(seen.has(id))return;pending.add(id);for(const d of by.get(id).dependsOn)visit(d);pending.delete(id);seen.add(id);}for(const c of components){visit(c.id);for(const n of c.needs){assert.ok(map.has(n.id),'Unknown ingredient '+n.id);assert.equal(n.unit,map.get(n.id).unit,n.id+' unit');assert.equal(n.form,map.get(n.id).form,n.id+' form');assert.ok(Number.isFinite(n.amount)&&n.amount>=0&&n.min<=n.amount&&n.amount<=n.max);}}}
check('40 base and alternative component graphs reference known IDs/forms/units and are acyclic',()=>{assert.equal(corpus.cases.length,40);unique(corpus.cases,'recipe');for(const c of corpus.cases){assert.match(c.approval,/research|not production/);graph(c.components);for(const a of c.alternatives){assert.ok(a.replace.every(id=>c.components.some(co=>co.id===id)));graph([...c.components.filter(co=>!a.replace.includes(co.id)),a.component]);assert.match(a.approval,/not production|research/);}}});
check('Six current recipe need totals preserved in the 40-case corpus',()=>{for(const r of recipes){const c=corpus.cases.find(c=>c.id===r.id);assert.ok(c,r.id);const need={};for(const co of c.components)for(const n of co.needs)need[n.id]=(need[n.id]??0)+n.amount;assert.deepEqual(need,r.need,r.id);}});
const season=json('SEASON_REVIEW.json'),pilot=json('SEASON_PILOT.json');
check('44 season profiles and 10 pilot profiles use known variants and valid unique months',()=>{assert.equal(season.profiles.length,44);unique(season.profiles,'season');for(const p of season.profiles){assert.equal(p.months.length,12);assert.equal(new Set(p.months.map(m=>m.month)).size,12);for(const id of p.catalogIds)assert.ok(map.has(id));for(const m of p.months){assert.ok(Number.isInteger(m.month)&&m.month>=1&&m.month<=12);for(const k of ['freshHarvest','storageAvailability','greenhouseHarvest','seasonUnclassified'])assert.ok(m[k]===null||typeof m[k]==='boolean');}for(const e of p.evidence)assert.ok(Object.hasOwn(season.sources,e.sourceId)&&e.locator);}assert.equal(pilot.profiles.length,10);unique(pilot.profiles,'pilot');for(const p of pilot.profiles)for(const field of ['freshMonths','storageMonths']){assert.equal(new Set(p[field]).size,p[field].length);assert.ok(p[field].every(m=>Number.isInteger(m)&&m>=1&&m<=12));}});
const tech=json('TECHNIQUE_REGISTER.json'),processes=json('COMPONENT_PROCESS_GRAPHS.json');
check('All 18 techniques and six process graphs remain unapproved education-only',()=>{assert.equal(tech.techniques.length,18);unique(tech.techniques,'technique');unique(tech.equipment,'equipment');const equipment=new Set(tech.equipment.map(e=>e.id));for(const t of tech.techniques){assert.equal(t.mode,'education-only');assert.equal(t.approved,false);assert.equal(t.validatedProcedure,null);for(const e of t.equipment)assert.ok(equipment.has(e));for(const r of [...t.evidence,...t.safetyEvidence])assert.ok(Object.hasOwn(tech.sources,r.sourceId)&&r.locator);}assert.equal(processes.graphs.length,6);unique(processes.graphs,'process');for(const p of processes.graphs){assert.equal(p.mode,'education-only');assert.equal(p.approved,false);assert.equal(p.validatedProcedure,null);}});
const flavor=json('FLAVOR_RULES.json');
check('Ten flavor rules have no invented scores and retain source/locator',()=>{assert.equal(flavor.rules.length,10);unique(flavor.rules,'flavor');for(const r of flavor.rules){assert.equal(r.score,null);assert.ok(Object.hasOwn(flavor.sources,r.source));assert.ok(r.locator&&r.limit&&r.negative);}});
const atlas=json('CUISINE_ATLAS.json'),corpusIds=new Set(corpus.cases.map(c=>c.id));
check('13 atlas families, regional sources and adaptation/fusion links reference the corpus',()=>{assert.equal(atlas.cuisines.length,13);unique(atlas.cuisines,'cuisine');unique(atlas.cuisines.flatMap(c=>c.regions),'region');for(const c of atlas.cuisines){for(const id of c.sources)assert.ok(Object.hasOwn(atlas.sources,id));for(const r of c.regions)for(const id of r.sources)assert.ok(Object.hasOwn(atlas.sources,id));for(const l of c.recipeLinks){assert.ok(corpusIds.has(l.recipeId));assert.ok(['adaptation','fusion'].includes(l.classification));}}});
const refs={};
for(const name of ['nutrition_reference.mjs','planning_reference.mjs','component_reference.mjs','gastrophysics_reference.mjs']){
 const stdout=execFileSync(process.execPath,[join(source,'research',name)],{encoding:'utf8'});
 if(name==='nutrition_reference.mjs'){const names=stdout.trim().replace(/^Passed:\s*/,'').split(', ');refs[name]={passed:names.length,tests:names};}
 else {const r=JSON.parse(stdout);refs[name]={passed:r.passed,tests:r.tests};}
}
const researchFiles=readdirSync(join(source,'research')).filter(n=>/\.(md|json|tsv|mjs)$/.test(n)).sort();
const artifacts=researchFiles.map(name=>{const path='research/'+name;const data=execFileSync('git',['show',commit+':'+path],{cwd:source,maxBuffer:10*1024*1024});return{path,gitBlob:execFileSync('git',['rev-parse',commit+':'+path],{cwd:source,encoding:'utf8'}).trim(),bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};});
const report={schemaVersion:1,sourceRepository:'pdamkier-del/madlab',sourcePr:2,sourceBranch:'research/seasonal-foundation',sourceCommit:commit,productBaseline:'catalog 22 / recipes 6; no imports',structuralChecks:checks,findings,references:refs,counts:{candidates:candidates.length,reviewRows:review.length,held:review.filter(r=>r.status==='hold_clarification').length,corpus:corpus.cases.length,variantExamples:variants.cases.length,season:season.profiles.length,pilot:pilot.profiles.length,techniques:tech.techniques.length,processes:processes.graphs.length,flavor:flavor.rules.length,cuisines:atlas.cuisines.length,regions:atlas.cuisines.flatMap(c=>c.regions).length},artifacts,productionActivated:false,sourceClaimsRevalidated:false,notes:'Technical structure and synthetic arithmetic only. No scientific, safety, legal or production approval. Source STATUS is historical and is not merged.'};
writeFileSync(resolve(outputArg),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({commit,checks:checks.length,failed:findings.length,findings,counts:report.counts,references:Object.fromEntries(Object.entries(refs).map(([k,v])=>[k,v.passed]))}));

process.exitCode=findings.length?2:0;
