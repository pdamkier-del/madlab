import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {shoppingRows} from '../../src/shopping.js';
import {catalog} from '../../src/data.js';
export async function catalogApi({edge,a,b,c,check}){
 const name='Synthetic catalogue API';const created=await edge(a,{action:'create',name});assert.equal(created.status,200);const householdId=created.data.id;
 try{
 const invitation=await edge(a,{action:'invite',householdId,email:b.email});assert.equal((await edge(b,{action:'join',token:invitation.data.token})).status,200);
 const read=async user=>{const r=await edge(user,{action:'read',householdId});assert.equal(r.status,200);return r.data.state;};let state=await read(a);
 const command=(kind,payload)=>({id:randomUUID(),date:'2026-12-10',kind,payload,expectedRevision:state.revision});
 const send=async(user,cmd)=>{const r=await edge(user,{action:'command',householdId,command:cmd});assert.equal(r.status,200);state=r.data.state;return r;};
 check('catalogue activation does not automatically request or purchase inactive items',()=>{assert.equal(shoppingRows(state).length,0);assert.equal(state.lots.length,0);});
 const request=command('manual-set',{item:'ing-kinaradise',quantity:100,note:'synthetic shared daikon',store:''});await send(a,request);
 check('second authenticated member sees reviewed new catalogue demand without physical stock mutation',()=>assert.equal(state.lots.length,0));assert.equal((await read(b)).shopping.manual['ing-kinaradise'].quantity,100);
 assert.equal((await edge(c,{action:'read',householdId})).status,403);check('new catalogue state remains household isolated',()=>assert.ok(true));
 const buy=command('purchase',{lines:[{item:'ing-kinaradise',quantity:40,zone:'køl',price:null}]});await send(b,buy);const after=await read(a);
 check('new catalogue partial purchase shares exact actual lot, remaining demand and server actor',()=>{assert.equal(after.lots[0].item,'ing-kinaradise');assert.equal(after.lots[0].quantity,40);assert.equal(shoppingRows(after)[0].quantity,60);assert.equal(after.events.at(-1).actor,b.id);});
 const repeated=await send(a,buy);check('new catalogue purchase retry is idempotent across authenticated identities',()=>{assert.equal(repeated.data.replayed,true);assert.equal(state.lots.length,1);assert.equal(state.lots[0].quantity,40);});
 const nonfood=Object.entries(catalog).find(([,x])=>x.kind!=='food');assert.ok(nonfood);await send(a,command('manual-set',{item:nonfood[0],quantity:1,note:'synthetic nonfood',store:''}));
 check('reviewed nonfood shares without inventing nutrition or food identity',()=>{assert.equal(catalog[nonfood[0]].kind,'nonfood');assert.equal(state.shopping.manual[nonfood[0]].quantity,1);});
 const exported=await edge(a,{action:'export',householdId});assert.equal(exported.status,200);check('actual owner export tags catalogue version and all nine source migrations',()=>{assert.equal(exported.data.catalogRelease,'madlab-catalog-2026-12-10-v1');assert.equal(exported.data.schemaVersions.length,9);assert.equal(exported.data.household.state.lots[0].item,'ing-kinaradise');});
 }finally{assert.equal((await edge(a,{action:'delete',householdId,confirmation:name})).status,200);}
}
