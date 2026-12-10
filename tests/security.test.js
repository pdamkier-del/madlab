import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,parseBackup} from '../src/storage.js';
import {applyCommand,materializePlan} from '../src/household.js';
import {eligible} from '../src/domain.js';
import {setManual} from '../src/shopping.js';
import {safeId,safeHref,routeParts,validateCommand} from '../src/contracts.js';
const date='2026-12-10';
const command=(s,id,kind,payload)=>({id,kind,date,expectedRevision:s.revision,payload});
const purchase=s=>command(s,'purchase-1','purchase',{lines:[{item:'pasta',quantity:100,zone:'skab',price:null}]});
test('R01: executable identities and client meal metadata cannot enter a confirmed plan',()=>{
 const s=blank();const before=structuredClone(s);
 for(const id of ['x\" autofocus onfocus=alert(1) x=\"','javascript:alert(1)','x/<svg>','__proto__','constructor']){
  assert.equal(safeId(id),false);
  assert.throws(()=>applyCommand(s,command(s,'plan','plan-confirm',{slots:[{id:'rigatoni',instanceId:id,portions:2}]})));
 }
 assert.throws(()=>applyCommand(s,command(s,'plan','plan-confirm',{slots:[{id:'rigatoni',instanceId:'slot',portions:2,name:'injected',need:{}}]})));
 const p=materializePlan(s,[{id:'rigatoni',instanceId:'safe-slot',portions:2,name:'injected',need:{}}],'safe-plan',date);
 assert.notEqual(p.meals[0].name,'injected');assert.ok(Object.keys(p.meals[0].need).length);assert.deepEqual(s,before);
});
test('R01: unsafe backup identities reject without mutating input; legacy identifiers and inert notes roundtrip',()=>{
 const s=blank();s.custom.soap={id:'soap',name:'<img src=x onerror=alert(1)>',unit:'stk'};
 s.lots=[{id:'purchase-1:soap',item:'soap',quantity:1,zone:'skab',acquired:date,useBy:'',unitPrice:null,litresPerUnit:null}];
 const raw=JSON.stringify(s);assert.deepEqual(parseBackup(raw),s);
 const bad=structuredClone(s);bad.lots[0].id='x\" onclick=alert(1)';const input=JSON.stringify(bad);
 assert.throws(()=>parseBackup(input));assert.equal(JSON.stringify(bad),input);assert.equal(JSON.stringify(s),raw);
 assert.equal(safeHref('javascript:alert(1)'),'#madplan');assert.equal(safeHref('https://example.org/\"'),'https://example.org/%22');
 assert.deepEqual(routeParts('#cook/purchase-1%3Asoap'),['cook','purchase-1:soap']);assert.deepEqual(routeParts('#cook/%XX'),['madplan']);
});
test('R04: envelope and nested injection reject atomically; canonical purchase identity/date survives replay',()=>{
 const s=setManual(blank(),'pasta',100),before=structuredClone(s),c=purchase(s);
 for(const field of ['id','date','actor','state']){
  assert.throws(()=>applyCommand(s,{...c,payload:{...c.payload,[field]:'injected'}}));
  assert.throws(()=>applyCommand(s,{...c,payload:{lines:[{...c.payload.lines[0],[field]:'injected'}]}}));
 }
 for(const field of ['actor','state','householdId'])assert.throws(()=>validateCommand({...c,[field]:'injected'}));
 assert.deepEqual(s,before);const next=applyCommand(s,c);assert.equal(next.lots[0].id,'purchase-1:pasta');assert.equal(next.lots[0].acquired,date);assert.strictEqual(applyCommand(next,c),next);
});
test('R02: legacy frozen stock cannot become eligible through an ordinary lot form edit',()=>{
 const s=blank();const lot={id:'legacy-frozen',item:'pasta',quantity:100,zone:'frys',acquired:date,useBy:'2026-12-15',unitPrice:null,litresPerUnit:null};s.lots=[lot];
 const next=applyCommand(s,command(s,'edit','lot-set',{lot:{...lot,zone:'køl'}}));
 assert.equal(next.lots[0].phase,'thawed');assert.equal(next.lots[0].safetyStatus,'unverified');assert.equal(next.lots[0].useBy,lot.useBy);assert.equal(eligible(next.lots[0],date),false);assert.equal(s.lots[0].zone,'frys');
 const again=applyCommand(next,command(next,'quantity','lot-set',{lot:{...next.lots[0],quantity:90}}));assert.equal(eligible(again.lots[0],date),false);
});

test('R02: extending or replacing label dates through correction cannot grant allocation eligibility',()=>{
 const s=blank();const lot={id:'labelled',item:'pasta',quantity:100,zone:'skab',acquired:date,useBy:'2026-12-11',unitPrice:null,litresPerUnit:null};s.lots=[lot];
 for(const change of [{useBy:'2030-12-11'},{acquired:'2026-12-09'},{bestBefore:'2030-12-11'},{item:'ris'}]){
  const next=applyCommand(s,command(s,'correct-label','lot-set',{lot:{...lot,...change}}));assert.equal(next.lots[0].safetyStatus,'unverified');assert.equal(eligible(next.lots[0],date),false);assert.equal(s.lots[0].useBy,lot.useBy);
 }
});

test('R02: empty legacy optional date fields are not a physical or date-label transition',()=>{
 const s=blank();const lot={id:'legacy-label',item:'pasta',quantity:100,zone:'skab',acquired:date,useBy:'',unitPrice:null,litresPerUnit:null};s.lots=[lot];
 const next=applyCommand(s,command(s,'quantity-only','lot-set',{lot:{...lot,quantity:50,bestBefore:'',qualityCheckedOn:''}}));assert.equal(next.lots[0].safetyStatus,undefined);assert.equal(eligible(next.lots[0],date),true);
});
