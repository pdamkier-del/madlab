import {shape,safeId,calendarDate,isRecord} from './contracts.js';
const fail=message=>{throw Error(message);};
const own=(o,k)=>Object.hasOwn(o,k);
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const canonical=v=>JSON.stringify(v,(_,x)=>isRecord(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const units={g:['mass',1],kg:['mass',1000],ml:['volume',1],l:['volume',1000],stk:['count',1]};
const quantum=n=>Number.isFinite(n)&&n>0&&n<=1e9&&n>=1e-6&&Math.abs(n*1e6-Math.round(n*1e6))<0.001;
export const emptyPriceBook=()=>({version:1,skus:{},observations:[],selected:{}});
export const priceBook=state=>state.priceBook===undefined?emptyPriceBook():state.priceBook;
export function centsFromInput(value){
 if(value==='')return null;
 if(typeof value!=='string'||!/^\d{1,10}(\.\d{1,2})?$/.test(value))fail('Angiv kroner med højst to decimaler, eller lad prisen være tom.');
 const [whole,fraction='']=value.split('.'),cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(cents)||cents>1e11)fail('Prisen er for stor.');return cents;
}
export function measurement(value){
 shape(value,['quantity','unit'],['quantity','unit']);
 if(typeof value.unit!=='string'||!own(units,value.unit)||!quantum(value.quantity))fail('Kontrollér pakningens mængde og enhed.');
 const [dimension,factor]=units[value.unit],quantity=Math.round(value.quantity*factor*1e6)/1e6;
 if(!quantum(quantity))fail('Pakningsmængden kan ikke repræsenteres.');
 return {dimension,quantity};
}
export function validateSku(sku,products){
 shape(sku,['id','item','label','form','unit','net','drained','basis'],['id','item','label','form','unit','net','drained','basis']);
 const item=own(products,sku.item)?products[sku.item]:null;
 if(!safeId(sku.id,160)||!safeId(sku.item)||!item||!text(sku.label,100)||sku.unit!==item.unit||sku.form!==(item.form??null)||!['net','drained','unknown'].includes(sku.basis))fail('Produktet passer ikke til råvarens registrerede form og enhed.');
 const net=measurement(sku.net),drained=sku.drained===null?null:measurement(sku.drained);
 if(drained&&drained.dimension!=='mass')fail('Drænet vægt skal angives som vægt.');
 if(drained&&net.dimension===drained.dimension&&drained.quantity>net.quantity)fail('Drænet vægt kan ikke være større end nettovægten.');
 if(sku.basis==='drained'&&(!drained||!String(item.form??'').includes('drænet')))fail('Vælg en drænet råvare og oplys den drænede vægt.');
 if(sku.basis==='net'&&drained&&String(item.form??'').includes('drænet'))fail('Brug den drænede vægt til denne råvare.');
 const usable=sku.basis==='net'?net:sku.basis==='drained'?drained:null;
 if(usable&&usable.dimension!==units[sku.unit]?.[0])fail('Enhederne kan ikke sammenlignes uden en dokumenteret omregning.');
 return sku;
}
export function validateObservation(o){
 shape(o,['id','skuId','store','priceCents','currency','observedOn','from','to','member','reference','sourceType','local'],['id','skuId','store','priceCents','currency','observedOn','from','to','member','reference','sourceType']);
 if(!safeId(o.id,160)||!safeId(o.skuId,160)||!text(o.store,200)||!(o.priceCents===null||Number.isSafeInteger(o.priceCents)&&o.priceCents>=0&&o.priceCents<=1e11)||o.currency!=='DKK'||![o.observedOn,o.from,o.to].every(calendarDate)||o.from>o.to||typeof o.member!=='boolean'||!text(o.reference,500)||o.sourceType!=='manual')fail('Kontrollér pris, datoer, medlemskab og manuel kilde.');
 if(o.local!==undefined){const l=o.local;shape(l,['storeId','zone','useBy','litresPerPack','multibuy'],['storeId','zone','useBy','litresPerPack']);if(!safeId(l.storeId,80)||!['køl','frys','skab'].includes(l.zone)||l.useBy!==''&&!calendarDate(l.useBy)||!(l.litresPerPack===null||Number.isFinite(l.litresPerPack)&&l.litresPerPack>=0&&l.litresPerPack<=1e6))fail('Kontrollér den fysiske butik og pakningsfakta.');if(l.multibuy!==undefined){shape(l.multibuy,['count','priceCents'],['count','priceCents']);if(!Number.isInteger(l.multibuy.count)||l.multibuy.count<2||l.multibuy.count>100||!Number.isSafeInteger(l.multibuy.priceCents)||l.multibuy.priceCents<0||l.multibuy.priceCents>1e11)fail('Kontrollér mængdetilbuddet.');}}
 return o;
}
export function validatePriceBook(book,products){
 if(book===undefined)return;
 shape(book,['version','skus','observations','selected'],['version','skus','observations','selected']);
 if(book.version!==1||!isRecord(book.skus)||!isRecord(book.selected)||!Array.isArray(book.observations)||Object.keys(book.skus).length>100||book.observations.length>1000)fail('Prisbogens format eller grænser er overskredet.');
 for(const [id,sku]of Object.entries(book.skus)){validateSku(sku,products);if(id!==sku.id)fail('Uoverensstemmende produkt-ID.');}
 const ids=new Set();for(const o of book.observations){validateObservation(o);if(ids.has(o.id)||!own(book.skus,o.skuId))fail('Gentagen pris eller ukendt produkt.');ids.add(o.id);}
 for(const [item,id]of Object.entries(book.selected))if(!safeId(item)||!safeId(id,160)||!own(book.skus,id)||book.skus[id].item!==item)fail('Ugyldigt produktvalg.');
}
export function validatePriceHistory(state,products){
 validatePriceBook(state.priceBook,products);
 const events=(state.events??[]).filter(e=>e.type==='price-observed'),book=priceBook(state);
 if(events.length!==book.observations.length)fail('Prishistorikken stemmer ikke med hændelserne.');
 for(const o of book.observations){const matches=events.filter(e=>e.observation?.id===o.id);if(matches.length!==1||canonical(matches[0].observation)!==canonical(o)||canonical(matches[0].sku)!==canonical(book.skus[o.skuId]))fail('En registreret pris eller pakning er ændret uden en ny observation.');}
}
export function applyPriceCommand(state,command,products){
 const book=structuredClone(priceBook(state));validatePriceBook(book,products);const p=command.payload;
 if(command.kind==='price-record'){
  shape(p,['sku','observation','select'],['sku','observation','select']);validateSku(p.sku,products);validateObservation(p.observation);
  if(typeof p.select!=='boolean'||p.observation.skuId!==p.sku.id||p.observation.observedOn>command.date)fail('Kontrollér produktvalg og observationsdato.');
  if(own(book.skus,p.sku.id)&&canonical(book.skus[p.sku.id])!==canonical(p.sku))fail('En eksisterende pakning kan ikke ændres. Opret et nyt produkt, så historikken bevares.');
  if(book.observations.some(o=>o.id===p.observation.id))fail('Pris-ID er allerede registreret.');
  if(!own(book.skus,p.sku.id)&&Object.keys(book.skus).length>=100||book.observations.length>=1000)fail('Prisbogens grænse er nået. Eksportér og afstem historikken før flere registreringer.');
  book.skus[p.sku.id]=structuredClone(p.sku);book.observations.push(structuredClone(p.observation));if(p.select)book.selected[p.sku.item]=p.sku.id;
  return {book,event:{id:command.id,type:'price-observed',date:command.date,sku:structuredClone(p.sku),observation:structuredClone(p.observation)}};
 }
 if(command.kind==='price-select'){
  shape(p,['item','skuId'],['item','skuId']);if(!safeId(p.item)||!own(products,p.item)||p.skuId!==null&&(!safeId(p.skuId,160)||!own(book.skus,p.skuId)||book.skus[p.skuId].item!==p.item))fail('Vælg et produkt til den samme råvare.');
  if(p.skuId===null)delete book.selected[p.item];else book.selected[p.item]=p.skuId;
  return {book,event:{id:command.id,type:'price-selected',date:command.date,item:p.item,skuId:p.skuId}};
 }
 fail('Ukendt prishændelse.');
}
export function usablePack(sku){
 if(sku.basis==='unknown')return null;
 return measurement(sku.basis==='drained'?sku.drained:sku.net);
}
export function unitPrice(sku,observation){
 validateObservation(observation);if(observation.skuId!==sku.id)fail('Prisen hører til et andet produkt.');
 const pack=usablePack(sku);if(!pack||observation.priceCents===null)return null;
 const factor=pack.dimension==='count'?1:1000,label=pack.dimension==='mass'?'kg':pack.dimension==='volume'?'l':'stk';
 return {value:observation.priceCents/100*factor/pack.quantity,unit:label,basis:sku.basis,quantity:pack.quantity};
}
export function compareUnitPrices(a,b){
 validateObservation(a.observation);validateObservation(b.observation);if(a.observation.skuId!==a.sku.id||b.observation.skuId!==b.sku.id)fail('Prisen hører til et andet produkt.');
 if(a.sku.item!==b.sku.item||a.sku.unit!==b.sku.unit||a.sku.form!==b.sku.form)return null;
 const pa=usablePack(a.sku),pb=usablePack(b.sku);if(!pa||!pb||pa.dimension!==pb.dimension||a.observation.priceCents===null||b.observation.priceCents===null)return null;
 const left=BigInt(a.observation.priceCents)*BigInt(Math.round(pb.quantity*1e6)),right=BigInt(b.observation.priceCents)*BigInt(Math.round(pa.quantity*1e6));return left<right?-1:left>right?1:0;
}
export function observationStatus(o,date,member){
 if(!calendarDate(date))fail('Ugyldig prisdato.');
 if(o.observedOn>date)return 'not-yet-observed';if(o.from>date)return 'future';if(o.to<date)return 'expired';if(o.member&&!member)return 'membership-required';if(o.priceCents===null)return 'unknown-price';return 'current';
}
export function currentObservation(book,skuId,date,member){
 let best=null;for(const o of book.observations)if(o.skuId===skuId&&['current','unknown-price'].includes(observationStatus(o,date,member))&&(!best||o.observedOn>=best.observedOn))best=o;return best;
}
export function manualPack(state,item,date){
 const book=priceBook(state),id=book.selected[item];if(!id)return {selected:false,pack:null};
 const sku=book.skus[id],o=currentObservation(book,id,date,state.member),usable=usablePack(sku);
 if(!usable)return {selected:true,pack:null};
 return {selected:true,pack:{item,pack:usable.quantity,price:o?.priceCents==null?null:o.priceCents/100,store:o?.store??'',source:o?'Manuel pris \u00b7 observeret '+o.observedOn:'Manuel pakning \u00b7 pris ukendt',skuId:sku.id,observationId:o?.id??null,priceBasis:sku.basis}};
}
