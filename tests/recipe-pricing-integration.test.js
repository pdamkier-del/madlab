import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,parseBackup,serializeBackup} from '../src/storage.js';
import {applyCommand} from '../src/household.js';
import {dish,cash} from '../src/domain.js';
import {catalog} from '../src/data.js';
import {shoppingRows} from '../src/shopping.js';
const date='2026-12-11';
const send=(s,kind,payload,id=kind+'-'+s.revision)=>applyCommand(s,{id,kind,payload,date,expectedRevision:s.revision});
const product=basis=>({id:'integration-passata-'+basis,item:'passata',label:'Synthetic500g',form:catalog.passata.form,unit:'g',net:{quantity:500,unit:'g'},drained:null,basis});
function price(s,basis,cents){const sku=product(basis);return send(s,'price-record',{sku,select:true,observation:{id:'quote-'+s.revision,skuId:sku.id,store:'Synthetic',priceCents:cents,currency:'DKK',observedOn:date,from:date,to:date,member:false,reference:'Synthetic integration fixture',sourceType:'manual'}});}
const select=(s,portions)=>send(s,'plan-confirm',{slots:[{id:'rigatoni',variant:'tomat',instanceId:'variant-meal',portions}]});
test('integrated variant/serving inputs drive whole packs and cost; actual cooking/retry/restore/undo conserves stock',()=>{
 let s=price(blank(),'net',1200);s=send(s,'manual-set',{item:'salt',quantity:1000,note:'keep-note',store:''});s=select(s,3);
 assert.deepEqual(s.plan.meals[0].inputs,dish('rigatoni',3,'tomat').inputs);assert.equal(s.plan.meals[0].need.passata,300);assert.equal(s.plan.basket.find(b=>b.item==='passata').count,1);assert.deepEqual(s.lots,[]);
 s=select(s,6);const line=s.plan.basket.find(b=>b.item==='passata');assert.equal(line.missing,600);assert.equal(line.pack,500);assert.equal(line.count,2);assert.equal(line.price,12);assert.equal(s.shopping.manual.salt.note,'keep-note');assert.deepEqual(s.lots,[]);
 s=send(s,'purchase',{lines:shoppingRows(s).map(r=>({item:r.item,quantity:r.quantity,zone:catalog[r.item]?.zone??'skab',price:r.cost}))});
 const before=structuredClone(s.lots),meal=s.plan.meals[0],c={id:'cook-integrated',kind:'cook',date,expectedRevision:s.revision,payload:{instanceId:meal.instanceId,portions:6,actual:meal.need,leftover:null}};
 s=applyCommand(s,c);assert.equal(s.lots.find(l=>l.item==='passata').quantity,400);assert.equal(s.history[0].meal.materializationVersion,1);assert.deepEqual(s.history[0].meal.inputs,meal.inputs);assert.deepEqual(applyCommand(s,c),s);
 const restored=parseBackup(serializeBackup(s));assert.deepEqual(restored,s);assert.deepEqual(applyCommand(restored,c),restored);
 s=send(restored,'undo-cook',{eventId:c.id});assert.deepEqual(s.lots,before);assert.equal(s.plan.meals[0].status,'active');
});
test('integrated unknown cost keeps physical packs; unknown basis stays explicitly unsized and old backups remain readable',()=>{
 for(const [basis,pack]of[['net',500],['unknown',600]]){
  const s=select(price(blank(),basis,null),6),line=s.plan.basket.find(b=>b.item==='passata');assert.equal(s.plan.meals[0].need.passata,600);assert.equal(line.pack,pack);assert.equal(line.price,null);assert.equal(cash(s.plan.basket),null);assert.deepEqual(parseBackup(serializeBackup(s)),s);
  if(basis==='unknown')assert.equal(line.skuId,undefined);else assert.equal(line.skuId,product(basis).id);
 }
 const old=blank();assert.equal(Object.hasOwn(parseBackup(serializeBackup(old)),'priceBook'),false);assert.deepEqual(old.lots,[]);
});
