import {hosted} from './hosted-fixture.mjs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {parseBackup,serializeBackup} from '../../src/storage.js';
let fixture;
try{
 if(!process.env.MADLAB_TEST_PREVIOUS_SOURCE)throw Error('Explicit pinned previous source directory required');
 const old=await import(pathToFileURL(process.env.MADLAB_TEST_PREVIOUS_SOURCE+'/src/storage.js').href);
 fixture=await hosted();const {a,read,command}=fixture;
 await command(a,'recipe-save',{input:JSON.stringify({version:1,recipes:[{name:'Synthetic rollback recipe',basePortions:2,ingredients:[{item:'pasta',amount:100,unit:'g'}],steps:['Synthetic ordinary preparation.']}]}),expectedVersion:0,approval:'approved'},'rollback-save');
 await command(a,'plan-confirm',{slots:[{id:'private-rollback-save-0',instanceId:'rollback-meal',portions:2,recipeVersion:1}],manualRecipeAcknowledged:true},'rollback-plan');
 const state=await read(a),original=JSON.stringify(state);let rejected=false;
 try{old.parseBackup(original);}catch{rejected=true;}
 assert.equal(rejected,true,'Old deployed parser unexpectedly accepts new private recipe plan; investigate compatibility');
 assert.deepEqual(parseBackup(serializeBackup(state)),state);assert.deepEqual(await read(a),state);
 const report={verifiedAt:new Date().toISOString(),frontendCommit:process.env.MADLAB_TEST_EXPECTED_FRONTEND,previousCommit:'d637343a9bccb20043d65f83f628e2fff760c3fb',backendRuntimeVersion:process.env.MADLAB_TEST_FUNCTION_VERSION,passed:3,checks:['pinned previous deployed parser rejects new private recipe plan copy','accepted parser preserves exact newer authoritative state','actual HTTPS authoritative source is unchanged by local rollback probe'],rollbackToPreviousCompatible:false,previousVersionDeployed:false,newStateSha256:createHash('sha256').update(original).digest('hex'),scope:'Read-only compatibility probe on disposable actual HTTPS synthetic state copy; no server downgrade, no production failover or provider Auth restore.',privateDataUsed:false};await writeFile(new URL('118-rollback-report.json',import.meta.url),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}catch(error){console.error(fixture?fixture.secrets.reduce((m,s)=>s?m.replaceAll(s,'[REDACTED]'):m,error.message):error.message);process.exitCode=1;}finally{await fixture?.cleanup();}
