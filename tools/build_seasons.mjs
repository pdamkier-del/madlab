import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {catalog,catalogRelease} from '../src/data.js';
import {validateSeasonData} from '../src/seasons.js';
const [cwd,flag]=process.argv.slice(2),commit='99297b90d4fa4799e96403337a686b5dea296c1d';
if(!cwd)throw Error('Usage: node tools/build_seasons.mjs PINNED_CHECKOUT [--check]');
const git=(...args)=>execFileSync('git',args,{cwd,maxBuffer:5000000});
if(git('rev-parse','HEAD').toString().trim()!==commit||git('status','--porcelain','--untracked-files=all').length)throw Error('Season source must be exact clean pinned checkout');
const bytes=git('show',commit+':research/SEASON_REVIEW.json');
if(git('rev-parse',commit+':research/SEASON_REVIEW.json').toString().trim()!=='422c1660d22a8410b0ed4e315fec84d4c6f0e4cb')throw Error('Unexpected season source blob');
const data=JSON.parse(bytes),counts=validateSeasonData(data,catalog);
if(counts.profiles!==44||counts.mapped!==49)throw Error('Unexpected season coverage');
const manifest={release:'madlab-season-candidate-v1',status:'changes-required-publication-hold',review:'https://github.com/pdamkier-del/madlab/pull/27#issuecomment-7617012117',runtimePublicationApproved:false,variantScope:'group estimates only; generic-to-specific evidence not yet accepted',sourceCommit:commit,sourceBlob:'422c1660d22a8410b0ed4e315fec84d4c6f0e4cb',sha256:createHash('sha256').update(bytes).digest('hex'),catalogRelease,...counts,matches:data.profiles.flatMap(p=>p.catalogIds.map(id=>({id,profile:p.id,family:catalog[id].family,form:catalog[id].form,treatment:catalog[id].treatment})))};
data.catalogRelease=catalogRelease;
data.bindings=Object.fromEntries(manifest.matches.map(({id,...match})=>[id,match]));
for(const [path,content]of[['src/season-data.js','// Review candidate, no production/publication acceptance implied.\nexport const seasonData='+JSON.stringify(data)+';\n'],['research/releases/season-candidate.manifest.json',JSON.stringify(manifest,null,2)+'\n']]) {
 const url=new URL('../'+path,import.meta.url);
 if(flag==='--check'){if((await readFile(url,'utf8')).replace(/\r\n/g,'\n')!==content)throw Error('Generated artifact differs: '+path);}else await writeFile(url,content);
}
console.log(JSON.stringify({...counts,check:flag==='--check',status:manifest.status}));
