import {readFile,readdir,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const normalize=s=>s.replace(/\r\n/g,'\n');const file=new URL('../supabase/functions/household/index.ts',import.meta.url);
const source=normalize(await readFile(file,'utf8')).replace(/^const runtimeFingerprint=.*?;\n/,'');
let input=source+'\n';for(const name of(await readdir(new URL('../src/',import.meta.url))).filter(n=>n.endsWith('.js')).sort())input+='src/'+name+'\n'+normalize(await readFile(new URL('../src/'+name,import.meta.url),'utf8'));
const fingerprint='sha256:'+createHash('sha256').update(input).digest('hex');if(process.argv.includes('--check')){if(!normalize(await readFile(file,'utf8')).startsWith("const runtimeFingerprint='"+fingerprint+"';\n"))throw Error('Backend fingerprint is stale; regenerate before deployment. Expected '+fingerprint);}else await writeFile(file,"const runtimeFingerprint='"+fingerprint+"';\n"+source);console.log(fingerprint);
