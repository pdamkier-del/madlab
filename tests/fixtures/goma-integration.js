import {fixture,start} from './joint-basket.js';
import {applyCommand} from '../../src/household.js';
import {createGomaRunner} from '../../src/goma-runner.js';
import {mockGomaTransport} from '../../src/goma-ui.js';
export {start};
export const config={enabled:true,scheduledAllowed:false,onDemandAllowed:true,maxCallsPerWindow:4,windowSeconds:1000,windowAnchor:0,minIntervalSeconds:10,maxTransientRetries:2,retryBaseSeconds:20,retryMaxSeconds:100,leaseSeconds:60};
export function gomaFixture({physical=true,prices=[1000,500]}={}){
 const f=fixture();f.state.walking.stores[0].chain='Netto';f.state.walking.stores[1].chain='MENY';
 const registry=['x','y'].flatMap((item,i)=>['Netto','MENY'].map((chain,j)=>({chain,productId:'fixture-'+item+'-'+j,itemId:item,form:'synthetic',quantity:200,unit:'g',basis:'net',skuId:'goma-'+item+'-'+j,label:'Syntetisk '+item+' '+j})));
 const localEvidence=physical?registry.map((r,i)=>({id:'local-'+i,synthetic:true,chain:r.chain,productId:r.productId,storeId:r.chain==='Netto'?'a':'b',fetchedOn:start,priceOre:prices[r.itemId==='x'?0:1],from:start,to:'2027-01-01',freshUntil:start,entitlement:'eligible',multibuy:null,zone:'køl',useBy:'2027-01-01',litresPerPack:0.1,reference:'synthetic:physical-'+i})):[];
 let state=applyCommand(f.state,{id:'setup',date:start,kind:'goma-setup',expectedRevision:0,payload:{grantId:'mock-household-scope',configuration:config,registry,localEvidence,now:100}});
 state=applyCommand(state,{id:'enable',date:start,kind:'goma-enable',expectedRevision:state.revision,payload:{enabled:true}});
 return {...f,state,request:{...f.request,revision:state.revision},registry,localEvidence};
}
export function memoryService(initial){
 let durable=structuredClone(initial),seq=0,now=100,calls=0;
 const readCommitted=async()=>structuredClone(durable);
 const commit=async command=>{
  const replayed=durable.receipts.some(r=>r.id===command.id);
  durable=applyCommand(durable,command);
  return {state:structuredClone(durable),committed:true,replayed};
 };
 const runner=(transport=mockGomaTransport(durable.goma,start))=>createGomaRunner({readCommitted,commit,transport:{mode:'synthetic-only',call:async r=>{calls++;return transport.call(r);}},clock:()=>now,id:()=> 'mock-id-'+(++seq)});
 return {readCommitted,commit,runner,setNow:t=>{now=t;},get state(){return structuredClone(durable);},get calls(){return calls;}};
}
