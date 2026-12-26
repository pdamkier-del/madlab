import {runtimeFixture,date} from './runtime-joint.js';
import {applyCommand} from '../../src/household.js';
import {config} from './goma-integration.js';
import {runtimePlanningContext} from '../../src/week-planning-adapter.js';
export function runtimeGomaFixture(day=date){
 const fixture=runtimeFixture();let state=fixture.state;
 const send=(kind,payload)=>{state=applyCommand(state,{id:'goma-fixture-'+state.revision,kind,date:day,expectedRevision:state.revision,payload});};
 const walking=structuredClone(state.walking);walking.stores[0].chain='Netto';walking.stores[1].chain='MENY';send('walking-set',{profile:walking});
 const products=runtimePlanningContext(state).products;
 const skus=Object.values(state.priceBook.skus).filter(s=>s.basis==='net'&&s.form&&['g','ml','stk'].includes(s.unit));
 const registry=skus.flatMap((s,i)=>['Netto','MENY'].map((chain,j)=>({chain,productId:'runtime-fixture-'+i+'-'+j,itemId:s.item,form:products[s.item].form,quantity:s.net.quantity,unit:s.net.unit,basis:'net',skuId:'goma-runtime-'+i+'-'+j,label:'Syntetisk Goma '+i+' '+j})));
 const localEvidence=registry.map((r,i)=>({id:'runtime-local-'+i,synthetic:true,chain:r.chain,productId:r.productId,storeId:r.chain==='Netto'?'a':'b',fetchedOn:day,priceOre:r.chain==='Netto'?100:50,from:day,to:'2027-01-01',freshUntil:day,entitlement:'eligible',multibuy:null,zone:products[r.itemId].zone??'skab',useBy:'2027-01-01',litresPerPack:0,reference:'synthetic:runtime-local-'+i}));
 send('goma-setup',{grantId:'mock-household-scope',configuration:config,registry,localEvidence,now:Math.floor(Date.parse(day+'T00:00:00Z')/1000)});
 // Deliberately remains disabled. Browser and SQL tests must explicitly enable.
 return {state,request:{...fixture.request,start:day,revision:state.revision}};
}
