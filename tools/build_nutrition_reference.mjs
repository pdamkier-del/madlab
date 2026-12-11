import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const ref='471986568532b073c32ee7d4d09ac7c54d93ac3c';
const path='research/NUTRITION_EVERYDAY_HANDOFF.json';
const blob='04717232ee44c55e8c3277e32348905f7bd02e36';
const bytes=execFileSync('git',['show',ref+':'+path],{maxBuffer:10*1024*1024});
if(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')!==blob)throw Error('Source blob mismatch');
const h=JSON.parse(bytes);
for(const [file,expected] of Object.entries(h.sourceFiles)){
 if(!/^[A-Z0-9_]+\.json$/.test(file)||execFileSync('git',['rev-parse',ref+':research/'+file],{encoding:'utf8'}).trim()!==expected)throw Error('Referenced source blob mismatch');
}
const fixtures=execFileSync('git',['show',ref+':research/NUTRITION_EDIBLE_CALCULATION_FIXTURES.json']);
if(readFileSync('tests/fixtures/nutrition_edible_calculation_fixtures.json','utf8').replace(/\r\n/g,'\n')!==fixtures.toString('utf8').replace(/\r\n/g,'\n'))throw Error('Research fixture changed');
if(h.rows.length!==628||new Set(h.rows.map(r=>r.catalogId)).size!==628)throw Error('Source membership mismatch');
const keys=['kcal','protein','fat','availableCarbs','fiber'];
for(const row of h.rows)for(const p of row.profiles){
 if(!['direct-reference','conditional-estimate'].includes(p.referenceDecision)||!h.sources[p.provider]||!p.profileId.startsWith(p.provider+':')||!p.condition||!p.basis||!p.locator||p.requiresExplicitEdibleInput!==true||p.runtimeMapping!==null||!keys.every(k=>Object.hasOwn(p.referencePer100g,k)&&(p.referencePer100g[k]===null||Number.isFinite(p.referencePer100g[k])&&p.referencePer100g[k]>=0)))throw Error('Invalid reference');
}
const out={release:'everyday-reference-v1',source:{ref,path,blob},sources:h.sources,sourceFiles:h.sourceFiles,summary:h.summary,rows:h.rows};
const text='// Generated from pinned licensed research. Reference composition is not stock conversion approval.\nconst freeze = x => { if(x && typeof x === "object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};\nexport const nutritionReference = freeze('+JSON.stringify(out)+');\n';
const target='src/nutrition-reference-data.js';
if(process.argv.includes('--check')){if(readFileSync(target,'utf8').replace(/\r\n/g,'\n')!==text)throw Error('Nutrition reference is stale');}else writeFileSync(target,text);
console.log('Pinned nutrition reference: 628 identities; explicit input match required.');
