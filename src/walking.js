import {shape,safeId,calendarDate} from './contracts.js';
export const HOME='home';
// Matrix keys are data, including valid Object.prototype names. Never inherit edges.
export const walkingRow=(profile,from)=>Object.hasOwn(profile.metres,from)?profile.metres[from]:{};
export const walkingMetres=(profile,from,to)=>{const row=walkingRow(profile,from);return Object.hasOwn(row,to)?row[to]:null;};
const fail=()=>{throw Error('Kontrollér gangafstande, butikker og matrixformat.');};
const text=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
export const emptyWalking=()=>({version:1,mode:'walking',home:{label:'Hjem',address:''},stores:[],metres:{},source:'',verifiedOn:null});
export function validateWalking(p){
 if(p===undefined)return;
 shape(p,['version','mode','home','stores','metres','source','verifiedOn'],['version','mode','home','stores','metres','source','verifiedOn']);
 if(p.version!==1||p.mode!=='walking'||!Array.isArray(p.stores)||p.stores.length>20||!text(p.source,500)||!(p.verifiedOn===null||calendarDate(p.verifiedOn))||p.verifiedOn!==null&&!p.source.trim())fail();
 shape(p.home,['label','address'],['label','address']);if(!text(p.home.label,80)||!p.home.label.trim()||!text(p.home.address,300))fail();
 const ids=new Set([HOME]);
 for(const s of p.stores){shape(s,['id','label','chain','address'],['id','label','chain','address']);if(!safeId(s.id,80)||ids.has(s.id)||!text(s.label,80)||!s.label.trim()||!text(s.chain,80)||!text(s.address,300))fail();ids.add(s.id);}
 shape(p.metres,[...ids]);
 for(const [from,row]of Object.entries(p.metres)){shape(row,[...ids]);for(const[to,m]of Object.entries(row))if(from===to||!(m===null||Number.isSafeInteger(m)&&m>=0&&m<=10000000))fail();}
 return p;
}
export function walkingRoute(profile,order){
 validateWalking(profile);if(!profile||!Array.isArray(order)||order.length<1||order.length>2||new Set(order).size!==order.length||!order.every(id=>profile.stores.some(s=>s.id===id)))fail();
 const nodes=[HOME,...order,HOME],legs=nodes.slice(1).map((to,i)=>({from:nodes[i],to,metres:walkingMetres(profile,nodes[i],to)})),missingEdges=legs.filter(l=>l.metres===null).map(l=>({from:l.from,to:l.to}));
 const knownMetres=legs.reduce((n,l)=>n+(l.metres??0),0),complete=missingEdges.length===0;
 return {storeIds:[...order],nodes,legs,knownMetres,totalMetres:complete?knownMetres:null,status:!complete?'incomplete':profile.verifiedOn===null?'unverified':'user-confirmed',verifiedOn:profile.verifiedOn,missingEdges};
}
export function walkingRoutes(profile){
 validateWalking(profile);if(!profile)return [];
 const ids=profile.stores.map(s=>s.id).sort(),routes=[];
 for(const a of ids){routes.push(walkingRoute(profile,[a]));for(const b of ids)if(a!==b)routes.push(walkingRoute(profile,[a,b]));}
 return routes.sort((a,b)=>(a.status==='user-confirmed'?0:a.totalMetres!==null?1:2)-(b.status==='user-confirmed'?0:b.totalMetres!==null?1:2)||(a.totalMetres??Infinity)-(b.totalMetres??Infinity)||a.storeIds.join('|').localeCompare(b.storeIds.join('|')));
}
