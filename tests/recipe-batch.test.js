import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../src/data.js';
import {recipeBatch,previewBatch,searchBatch,validateBatch,equipmentLabels,familyPreviews,validateFamilyPreview} from '../src/recipe-batch.js';
import {blank,parseBackup,serializeBackup} from '../src/storage.js';
import {applyCommand} from '../src/household.js';
test('40 base identities and80 directed/base previews materialize independently without scientific promotion',()=>{
 assert.equal(recipeBatch.templates.length,40);assert.equal(new Set(recipeBatch.templates.map(t=>t.id)).size,40);assert.equal(recipeBatch.profiles.length,103);
 for(const t of recipeBatch.templates)for(const variantId of['',...t.alternatives.map(a=>a.id)]){
  const p=previewBatch(t.id,{variantId,portions:3});assert.equal(p.candidate.baseIdentity,t.id);assert.equal(p.validation.ok,true);assert.equal(p.candidate.actionable,false);assert.equal(p.candidate.certified,false);assert.deepEqual(p.candidate.steps,[]);assert.ok(Object.values(p.nutrition.perServing).every(x=>x===null));
 }
});
test('search is stable and equipment filters describe requirements rather than assuming ownership',()=>{
 const all=searchBatch();assert.equal(all.length,40);const result=searchBatch({equipment:'immersion-blender'});assert.ok(result.length>0&&result.length<40);assert.ok(result.every(t=>previewBatch(t.id).candidate.equipment.includes('immersion-blender')));assert.ok(equipmentLabels['immersion-blender']);assert.deepEqual(searchBatch({query:'definitely-unmatched'}),[]);
});
test('batch import rejects malformed identity, graph, source, form and profile evidence',()=>{
 for(const change of [b=>b.templates.pop(),b=>b.sources.O.url='https://example.com/changed',b=>b.manifest.sourceFiles[0].gitBlob='0'.repeat(40),b=>b.templates[0].alternatives[0].id='changed-release-variant']){const b=structuredClone(recipeBatch);change(b);assert.throws(()=>validateBatch(b,catalog));}
 for(const change of[b=>b.templates.push(structuredClone(b.templates[0])),b=>b.templates[0].sources.push('missing'),b=>b.templates[0].components[0].needs[0].form='wrong',b=>b.templates[0].components[0].dependsOn.push('missing'),b=>b.profiles[0].id='missing-profile',b=>b.sources.O.url='javascript:alert(1)',b=>b.manifest.corpusCommit='unknown',b=>b.templates[0].sourceVersion='future',b=>b.registry[0].anchors.push('nonexistent'),b=>b.registry[0].rawCombinationCount++]){const b=structuredClone(recipeBatch);change(b);assert.throws(()=>validateBatch(b,catalog));}
});
test('draft favorite uses command contract/backup but cannot become an unapproved plan or actual cooking command',()=>{
 let s=blank();const id='ml-potato-leek',send=(kind,payload)=>applyCommand(s,{id:kind+'-'+s.revision,kind,payload,date:'2026-12-11',expectedRevision:s.revision});s=send('favorite-set',{id,value:true});assert.ok(s.favorites.includes(id));assert.deepEqual(parseBackup(serializeBackup(s)),s);const before=serializeBackup(s);assert.throws(()=>send('plan-confirm',{slots:[{id,instanceId:'held-draft',portions:2}]}));assert.equal(serializeBackup(s),before);assert.deepEqual(s.lots,[]);
});

test('bounded family previews preserve fixed sauce anchors and reject forged input/need/review fields independently',()=>{
 let total=0;for(const entry of recipeBatch.registry){const list=familyPreviews(entry.baseIdentity,{limit:100,portions:3});total+=list.length;for(const c of list){assert.equal(validateFamilyPreview(entry,c,3).ok,true);for(const mutate of[m=>m.inputs[0].quantity++,m=>m.need[m.inputs[0].item]++,m=>m.actionable=true,m=>m.sourceVersion='wrong',m=>m.cuisine='unsupported',m=>m.certified=true]){const changed=structuredClone(c);mutate(changed);assert.equal(validateFamilyPreview(entry,changed,3).ok,false);}}}assert.equal(total,46);
});
test('source adapters preserve quantities and unknown yields/water; all transformations are explicit and unknown sources reject',async()=>{
 const {adaptCorpus}=await import('../src/recipe-batch-source.js');const {execFileSync}=await import('node:child_process');const raw=JSON.parse(execFileSync('git',['show','9a348bea86a8766536cbdc0bd07477aa081cab51:research/RECIPE_CORPUS_40.json']));const before=JSON.stringify(raw),out=adaptCorpus(raw);assert.equal(JSON.stringify(raw),before);assert.equal(out.adaptations.length,138);
 for(let i=0;i<raw.cases.length;i++){const a=raw.cases[i],b=out.templates[i];const amounts=t=>[...t.components,...t.alternatives.map(v=>v.component)].flatMap(c=>c.needs.map(s=>[s.id,s.amount,s.min,s.max,s.unit]));assert.deepEqual(amounts(a),amounts(b));assert.ok(b.components.every(c=>c.output.yield===null));if(!Array.isArray(a.processWater))assert.equal(b.processWater[0].amount,null);}
 assert.throws(()=>adaptCorpus({...raw,version:'future'}));assert.ok(searchBatch({favorites:['ml-potato-leek']}).every(t=>t.id==='ml-potato-leek'));
});
test('unknown flavors, nutrition and packages remain explicit after every serving/variant selection',()=>{
 const missing=new Set();for(const t of recipeBatch.templates)for(const a of t.alternatives){const p=previewBatch(t.id,{variantId:a.id,portions:4});p.missingProfiles.forEach(id=>missing.add(id));assert.equal(p.cost,null);assert.ok(Object.values(p.nutrition.perServing).every(x=>x===null));}assert.deepEqual([...missing].sort(),['ing-bladselleri','ing-blomkaal','ing-hokkaido','ing-kinakaal','ing-knoldselleri']);
});
