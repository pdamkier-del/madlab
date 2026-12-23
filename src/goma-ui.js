import {gomaView} from './goma-evidence.js';
import {createGomaRunner} from './goma-runner.js';
import {catalog} from './data.js';
import {today} from './domain.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export function renderGoma(state){
 if(!state.goma)return '<details><summary>Tilbud</summary><p>Automatiske tilbud er ikke tilkoblet. Dine manuelle priser kan stadig bruges.</p></details>';
 const g=state.goma,date=today(),view=gomaView(state,date,{...catalog,...state.custom});
 return '<details data-goma><summary>Syntetisk tilbudsprøve · '+(g.enabled?'til':'fra')+'</summary><p>Kun opdigtede prøvedata. Ingen forbindelse til Goma.</p><button type="button" data-goma-enable="'+!g.enabled+'">'+(g.enabled?'Slå prøven fra':'Slå syntetisk prøve til')+'</button>'+(g.enabled?'<button type="button" data-goma-refresh>Opdatér prøvedata</button>':'')+'<p data-goma-status role="status">'+(view.status==='conflict'?'Priserne er i konflikt og bruges ikke.':view.candidates.length+' kædeindikationer · lokal dækning og aktuelle priser er ikke bekræftet.')+'</p><ul>'+view.candidates.map(c=>'<li>'+esc(c.skuProposal.label)+' · '+esc(c.chain)+' · '+(c.priceOre===null?'ukendt pris':esc(c.priceOre/100)+' kr.')+' · hentet '+esc(c.fetchedOn)+' · '+esc(c.from??'ukendt start')+' til '+esc(c.to??'ukendt slut')+'</li>').join('')+'</ul></details>';
}
// Entirely invented response generated from the explicitly synthetic fixture.
// It is not a request adapter and contains no fetch/discovery/OAuth implementation.
export function mockGomaTransport(g,date){return {mode:'synthetic-only',async call(request){
 const rows=g.registry.map(r=>{const a=g.localEvidence.find(a=>a.productId===r.productId&&a.chain===r.chain);return {productId:r.productId,name:r.label,storeName:r.chain,amount:r.quantity,unit:r.unit,price:a?.priceOre==null?null:a.priceOre/100,isOnSale:true,normalPrice:null,url:'https://goma.gg/dagligvarer/'+r.productId+'/synthetic/fixture',validFrom:a?.from??date,validTo:a?.to??date};});
 return {results:request.arguments.queries.map(query=>({query,totalCount:rows.length,products:rows}))};
}};}
export function bindGoma(root,{getState,readCommitted,commit,onChanged}){
 let busy=false;
 const click=async e=>{
  const toggle=e.target.closest('[data-goma-enable]'),refresh=e.target.closest('[data-goma-refresh]');if(!toggle&&!refresh)return;
  e.preventDefault();e.stopPropagation();if(busy)return;busy=true;
  const box=root.querySelector('[data-goma-status]');
  try{
   const current=await readCommitted();
   if(toggle)await commit({id:crypto.randomUUID(),date:today(),kind:'goma-enable',expectedRevision:current.revision,payload:{enabled:toggle.dataset.gomaEnable==='true'}});
   else await createGomaRunner({readCommitted,commit,transport:mockGomaTransport(current.goma,today()),clock:()=>Math.floor(Date.now()/1000),id:()=>crypto.randomUUID()}).refresh({mode:'prices',queries:['synthetic'],date:today()});
   onChanged();
  }catch(error){if(box)box.textContent=error.message;}finally{busy=false;}
 };
 root.addEventListener('click',click);return ()=>root.removeEventListener('click',click);
}
