import {calendarDate} from './contracts.js';
import {applyCommand} from './household.js';
import {zones} from './domain.js';

export function parseStock(text){
 const lines=text.split(/\r\n?|\n/).filter(s=>s.trim());
 if(!lines.length||lines.length>50)throw Error('Indsæt 1–50 linjer ad gangen.');
 return lines.map((line,i)=>{
  const fields=line.split('\t').map(s=>s.trim());
  if(!fields[0]||fields.length>7)throw Error('Linje '+(i+1)+': Angiv navn og højst syv felter.');
  return fields;
 });
}

// Validate the entire sequence against a private projection before submitting anything.
export function prepareStock(rows,state,products,date){
 const seen=new Set();
 return rows.map(({item,quantity,unit,zone,acquired,useBy,bestBefore,checked},i)=>{
  try{
   if(!Object.hasOwn(products,item))throw Error('Vælg en vare fra listen.');
   if(seen.has(item))throw Error('Samme vare står to gange. Registrér særskilte partier manuelt.');
   seen.add(item);
   if(state.lots.some(l=>l.item===item)||Object.hasOwn(state.shopping.statuses,item)||state.shopping.suppressed.includes(item))
    throw Error('Varen findes allerede. Kontrollér den i Mit køkken.');
   const c={id:crypto.randomUUID(),date,expectedRevision:state.revision};
   if(!quantity){
    if(unit||zone||acquired||useBy||bestBefore||checked)throw Error('Uden mængde gemmes kun status. Ryd de øvrige felter.');
    c.kind='stock-status';c.payload={item,status:'På lager'};
   }else{
    if(!/^\d+(?:[.,]\d{1,6})?$/.test(quantity)||!(Number(quantity.replace(',','.'))>0))throw Error('Angiv en positiv mængde med højst seks decimaler.');
    if(unit!==products[item].unit)throw Error('Angiv enheden '+products[item].unit+' uden omregning.');
    if(!Object.hasOwn(zones,zone))throw Error('Vælg opbevaring.');
    if([acquired,useBy,bestBefore].some(d=>d&&!calendarDate(d))||acquired>date||[useBy,bestBefore].some(d=>d&&d<acquired))
     throw Error('Kontrollér datoerne og deres rækkefølge.');
    c.kind='lot-set';
    c.payload={lot:{id:crypto.randomUUID(),item,quantity:Number(quantity.replace(',','.')),unit,zone,acquired,useBy,bestBefore,
     unitPrice:null,litresPerUnit:null,...(checked?{}:{safetyStatus:'unverified'})}};
   }
   state=applyCommand(state,c);
   return c;
  }catch(error){throw Error('Linje '+(i+1)+': '+error.message);}
 });
}

export async function submitStock(batch,send,progress){
 while(batch.done<batch.commands.length){
  await send(batch.commands[batch.done]);
  batch.done++;
  progress(batch.done);
 }
}
