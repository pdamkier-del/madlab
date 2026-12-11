import {priceBook,currentObservation,unitPrice,observationStatus} from './pricing.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=new Intl.NumberFormat('da-DK',{maximumFractionDigits:6}),money=new Intl.NumberFormat('da-DK',{minimumFractionDigits:2,maximumFractionDigits:2});
const statuses={current:'Gyldig manuel pris',future:'Gælder senere',expired:'Udløbet','membership-required':'Kræver medlemskab','unknown-price':'Ukendt pris','not-yet-observed':'Endnu ikke observeret'};
const units=(values)=>values.map(v=>'<option>'+v+'</option>').join('');
const measurement=v=>fmt.format(v.quantity)+' '+esc(v.unit);
export function priceObservationFields(date){
 return `<div class="row"><label>Butik<input name="store" maxlength="200" required></label><label>Pakkepris (kr.)<input type="number" name="price" min="0" max="1000000000" step=".01"></label></div>
 <p>En tom pris betyder ukendt, ikke gratis. Prisen er din egen registrering, ikke et live tilbud.</p>
 <label>Kilde eller note<input name="reference" maxlength="500" required></label>
 <details><summary>Datoer og medlemskab</summary><div class="row"><label>Observeret<input type="date" name="observedOn" value="${esc(date)}" required></label><label>Fra<input type="date" name="from" value="${esc(date)}" required></label><label>Til og med<input type="date" name="to" value="${esc(date)}" required></label></div>
 <label class="check"><input type="checkbox" name="member"> Kræver medlemskab</label></details>`;
}
function quote(sku,o,date,member){
 const rate=unitPrice(sku,o),status=statuses[observationStatus(o,date,member)];
 return '<p>'+esc(o.store)+' · '+(o.priceCents===null?'Ukendt pris':money.format(o.priceCents/100)+' kr.')+' · '+esc(status)+'</p><p>'+(rate?money.format(rate.value)+' kr./'+rate.unit+(sku.basis==='drained'?' · beregnet af drænet vægt':' · beregnet af den registrerede nettomængde'):'Enhedspris ukendt')+'</p><small>Observeret '+esc(o.observedOn)+' · '+esc(o.from)+' til '+esc(o.to)+' · '+esc(o.reference)+'</small>';
}
export function renderPriceBook(state,products,date,picker){
 const book=priceBook(state);
 return `<p>Priserne her vises for ${esc(date)}.${state.plan?' Din gemte plan bruger prisdatoen '+esc(state.plan.demandStart??state.plan.start)+'. En prisregistrering flytter ikke planens periode.':''}</p><form id="price-sku" class="panel stack"><h2>Registrér produkt og pris</h2><p>Vælg den råvare og form, som pakken faktisk indeholder. En ny pakningsstørrelse oprettes som et nyt produkt, så gamle priser bevares.</p>
 <div class="row">${picker}<label>Produktnavn eller pakning<input name="label" maxlength="100" required></label></div>
 <div class="row"><label>Nettomængde<input type="number" name="netQuantity" min=".000001" max="1000000000" step=".000001" required></label><label>Enhed på pakken<select name="netUnit">${units(['g','kg','ml','l','stk'])}</select></label></div>
 <details><summary>Drænet vægt og sammenlignelig mængde</summary><div class="row"><label>Drænet vægt, hvis oplyst<input type="number" name="drainedQuantity" min=".000001" max="1000000000" step=".000001"></label><label>Enhed for drænet vægt<select name="drainedUnit">${units(['g','kg'])}</select></label></div>
 <label>Mængde til beregning<select name="basis"><option value="net">Nettomængden svarer til råvarens form</option><option value="drained">Brug drænet vægt</option><option value="unknown">Ukendt · kan ikke sammenlignes endnu</option></select></label><p>Dåsevæske tæller ikke som drænede bønner. Vægt, rumfang og antal omregnes ikke til hinanden.</p></details>
 ${priceObservationFields(date)}<label class="check"><input type="checkbox" name="select" checked> Brug produktet til indkøbsberegning</label><div><button>Gem produkt og pris</button></div></form>
 <section class="stack"><h2>Produkter og prishistorik</h2>${Object.values(book.skus).map(s=>{
  const selected=book.selected[s.item]===s.id,observations=book.observations.filter(o=>o.skuId===s.id),current=currentObservation(book,s.id,date,state.member);
  return '<article class="panel stack" data-price-sku="'+esc(s.id)+'"><h3>'+esc(s.label)+'</h3><p>'+esc(products[s.item].name)+(s.form?' · '+esc(s.form):'')+' · '+measurement(s.net)+' netto'+(s.drained?' · '+measurement(s.drained)+' drænet':'')+'</p>'
  +(selected?'<p>Valgt til indkøbsberegning.</p>':'')+(current?quote(s,current,date,state.member):'<p>Ingen anvendelig pris i dag. Tidligere og kommende priser findes i historikken.</p>')
  +(selected&&(!current||current.priceCents===null||s.basis==='unknown')?'<p>Indkøbsprisen er ukendt. Der bruges ikke en illustrativ pris i stedet.</p>':'')
  +'<div class="actions"><button type="button" class="secondary" data-action="'+(selected?'price-clear':'price-use')+'" data-id="'+esc(s.id)+'">'+(selected?'Fjern produktvalg':'Brug produktet')+'</button></div>'
  +'<details data-price-history><summary>Prishistorik ('+observations.length+')</summary>'+observations.slice().reverse().map(o=>'<div class="item">'+quote(s,o,date,state.member)+'</div>').join('')+'</details>'
  +'<details><summary>Tilføj en prisobservation</summary><form data-price-observation class="stack"><input type="hidden" name="skuId" value="'+esc(s.id)+'">'+priceObservationFields(date)+'<div><button>Gem ny pris</button></div></form></details></article>';
 }).join('')||'<p>Du har endnu ikke registreret produkter med pakningsdetaljer.</p>'}</section>`;
}
