import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {catalog,recipes,catalogRelease} from '../src/data.js';import {legacyCatalog} from '../src/legacy-catalog.js';import {normalizeSearch,searchCatalog,suggestedCatalog} from '../src/catalog.js';import {blank,parseBackup,serializeBackup} from '../src/storage.js';import {applyCommand} from '../src/household.js';import {shoppingRows} from '../src/shopping.js';import {fridaIndex,nutritionIndex} from '../src/nutrition.js';import {packFor} from '../src/domain.js';import {parseTSV,compileCatalog} from '../tools/catalog-contract.mjs';
const date='2026-12-10',command=(s,id,kind,payload)=>({id,kind,date,expectedRevision:s.revision,payload});
test('628 reviewed catalog choices activate in18 pinned batches;21 held choices remain absent',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../research/releases/catalog-2026-12-10.manifest.json',import.meta.url)));
 assert.equal(Object.keys(catalog).length,628);assert.equal(manifest.batches.length,18);assert.equal(manifest.batches.reduce((n,b)=>n+b.active,0),628);assert.equal(manifest.held.length,21);for(const h of manifest.held)assert.equal(Object.hasOwn(catalog,h.id),false);
 assert.equal(Object.values(catalog).filter(p=>p.kind==='nonfood').length,18);
 for(const [id,p]of Object.entries(legacyCatalog)){for(const [key,value]of Object.entries(p))assert.deepEqual(catalog[id][key],value,id+':'+key);}
 assert.equal(catalog.spidskommen.form,'stødt');assert.equal(catalog.spidskommen.physical,'ground');assert.equal(catalog['ing-spidskommen-hel'].form,'tør');
});
test('new identities have no invented price, package, storage, nutrition, safety or substitution roles',()=>{
 for(const [id,p]of Object.entries(catalog)){if(Object.hasOwn(legacyCatalog,id))continue;for(const k of['pack','price','zone'])assert.equal(p[k],null);assert.deepEqual(p.roles,[]);assert.deepEqual(p.methods,[]);assert.equal(p.safetyStatus,undefined);assert.equal(packFor(id,blank(),date),null);}
 assert.deepEqual(nutritionIndex,{});assert.deepEqual(shoppingRows(blank()),[]);assert.equal(recipes.length,6);
});
test('search matches reviewed aliases and Danish text, returns ambiguous choices and filters categories',()=>{
 for(const [query,id]of[['daikon','ing-kinaradise'],['batat','ing-soed-kartoffel'],['katsuobushi','ing-bonitoflager'],['roede linser','linser']])assert.equal(searchCatalog(catalog,query)[0].id,id);
 assert.equal(normalizeSearch('Æ Ø Å É'),'ae oe aa e');assert.ok(searchCatalog(catalog,'',{category:'husholdning'}).every(p=>p.kind==='nonfood'));
 const ambiguous={a:{name:'A',aliases:['fælles']},b:{name:'B',aliases:['fælles']}};assert.equal(searchCatalog(ambiguous,'faelles').length,2);assert.equal(searchCatalog(catalog,'missing arbitrary name').length,0);
 assert.ok(suggestedCatalog(catalog,{legacyIds:Object.keys(legacyCatalog)}).length<40);
});
test('versioned backup keeps v1/v2 identities, lots, events and custom shadowing without auto-replenishment',()=>{
 const s=blank();s.custom['ing-kinaradise']={id:'ing-kinaradise',name:'Min egen vare',unit:'ml'};s.lots=[{id:'old-private',item:'ing-kinaradise',quantity:7,zone:'skab',acquired:date,useBy:''}];
 const restored=parseBackup(serializeBackup(s));assert.deepEqual(restored,s);assert.equal(JSON.parse(serializeBackup(s)).catalogRelease,catalogRelease);assert.throws(()=>parseBackup(JSON.stringify({...s,catalogRelease:'unreviewed-future'})));assert.deepEqual(parseBackup(JSON.stringify(s)),s);
 assert.equal(restored.custom['ing-kinaradise'].unit,'ml');assert.deepEqual(shoppingRows(restored),[]);assert.equal(parseBackup(JSON.stringify({...s,version:1})).lots[0].item,'ing-kinaradise');
 const newItem=applyCommand(blank(),command(blank(),'request','stock-status',{item:'ing-kinaradise',status:'Løbet tør'}));assert.equal(shoppingRows(newItem).length,1);assert.equal(shoppingRows(newItem)[0].quantity,null);
});
test('nonfood cannot become a nutrient match even with synthetic g/form fields',()=>{
 const p=Object.values(catalog).find(p=>p.kind==='nonfood');const fixture={...p,unit:'g'};assert.throws(()=>fridaIndex([{item:p.id,form:p.form,basis:'edible-100g',foodId:'1',release:'5.5',per100g:{kcal:1,protein:1,fat:1,carbs:1}}],{[p.id]:fixture}));
});
test('compiler rejects unknown schema, missing reviews, altered legacy identity and unit drift',()=>{
 assert.throws(()=>parseTSV('id\tunexpected\nx\ty'));const c=[{id:'old',name:'Old',category:'korn',form:'tør',unit:'g',aliases:'',existing:'true'}];const r=[{...c[0],family:'fam-old',status:'legacy_preserve',market:'general_unverified',treatment:'dry',physical:'unspecified',basis:'mass_basis_unverified',searchAliases:'',notes:''}];const old={old:{name:'Old',unit:'g',form:'tør'}};assert.equal(Object.keys(compileCatalog(c,r,old).legacyMetadata).length,1);assert.throws(()=>compileCatalog(c,[],old));assert.throws(()=>compileCatalog(c,[{...r[0],unit:'ml'}],old));assert.throws(()=>compileCatalog(c,r,{old:{...old.old,form:'rå'}}));
});

test('compiler rejects duplicate identities and unknown review axes before activation',()=>{
 const c={id:'new',name:'New',category:'korn',form:'tør',unit:'g',aliases:'',existing:'false'},r={...c,family:'fam-new',status:'catalog_candidate',market:'general_unverified',treatment:'dry',physical:'unspecified',basis:'mass_basis_unverified',searchAliases:'',notes:''};
 assert.throws(()=>compileCatalog([c,c],[r,r],{}));assert.throws(()=>compileCatalog([c],[{...r,treatment:'invented'}],{}));assert.throws(()=>compileCatalog([c],[{...r,basis:'invented'}],{}));
});
