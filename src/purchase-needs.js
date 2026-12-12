import {additionalNeeds} from './recurring.js';
// Proposal construction only; independent validation still allocates all actual demand.
export function combinedShoppingNeeds(state,meals,start){
 const projection=additionalNeeds(state,meals,start,7),missing={...projection.missing};
 for(const [item,m]of Object.entries(state.shopping.manual))if(m.quantity!==null)missing[item]=Math.max(missing[item]??0,Math.max(0,m.quantity-((state.shopping.fulfilled[item]??0)-(m.fulfilledBaseline??0))));
 return {...projection,missing,reasons:{...projection.reasons,...Object.fromEntries(Object.keys(missing).filter(k=>!projection.reasons[k]).map(k=>[k,['Manuelt']]))}};
}
