import {mkdir,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,relative} from 'node:path';
import {execFileSync} from 'node:child_process';
// Only the public shell is published: no tests, source research, SQL or secrets.
const repo=fileURLToPath(new URL('../',import.meta.url));
const target=resolve(repo,'public');if(relative(repo,target)!=='public')throw Error('Invalid public build directory');
const out=new URL('../public/',import.meta.url);if(resolve(fileURLToPath(out))!==target)throw Error('Unexpected public build target');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const file of ['index.html','style.css','sw.js','manifest.webmanifest','src','assets'])await cp(new URL('../'+file,import.meta.url),new URL(file,out),{recursive:true});
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const sw=await readFile(new URL('sw.js',out),'utf8');await writeFile(new URL('sw.js',out),sw.replace('madlab-shell-v4','madlab-shell-'+commit));
await writeFile(new URL('version.json',out),JSON.stringify({commit}));
