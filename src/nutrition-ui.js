import {referenceOptions,referenceVariants,nutritionDeclaration,estimateReferenceNutrition,referenceNutrients} from './nutrition-reference.js';
import {nutritionReference} from './nutrition-reference-data.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={kcal:'kcal',protein:'g protein',fat:'g fedt',availableCarbs:'g tilgængeligt kulhydrat',fiber:'g fibre'};
const variantLabels={'DTU:305:pasta':'Almindelig tør hvedepasta, ikke fuldkorn', 'DTU:1812:kikaert':'Kikærter på dåse i vand, vejet efter dræning', 'DTU:1467:olie':'Olivenolie, hele den angivne mængde', 'DTU:417+556:salt':'Rent køkkensalt (natriumchlorid)', 'NOR:06.701:ing-kokosmaelk-konserves':'Normal kokosmælk på dåse, omrørt indhold', 'NOR:06.780:ing-kokosmaelk-konserves':'Fedtreduceret kokosmælk på dåse, omrørt indhold'};
export function selectedNutrition(meal,selections={}) {
 const declarations={};
 for(const input of meal.inputs){const id=selections[input.slotId];const p=referenceOptions(input).find(p=>p.profileId===id);if(!p)continue;
  if(input.unit==='g'||input.unit==='ml'&&id==='DTU:1467:olie')declarations[input.slotId]=nutritionDeclaration(input,id,referenceVariants[id]??{},input.unit==='ml'?'olive-oil-FAO-INFOODS-v2-p11':'weighed-edible-g');
 }
 return estimateReferenceNutrition(meal,declarations);
}
export function renderNutrition(meal,selections,catalog){
 const n=selectedNutrition(meal,selections), known=n.ingredients.some(i=>i.grams!==null&&i.grams>0);
 const values=referenceNutrients.map(k=>Math.round((n.complete?n.perServing:n.knownPerServing)[k])+' '+labels[k]).join(' · ');
 return '<section data-nutrition><p>'+(known?(n.complete?'Cirka pr. portion: ':'Ufuldstændig kendt del pr. portion: ')+esc(values):'Næringsestimat ukendt: vælg kun et grundlag, der passer til de spiselige mængder i opskriften.')+'</p>'+
 (!n.complete?'<p>Den fulde næring er ukendt. Manglende ingredienser er ikke nul og tæller ikke som opfyldte næringsmål.</p>':'<p>Referenceestimat, ikke en måling af det færdige måltid.</p>')+
 '<details><summary>Grundlag for næringsestimat</summary><p>Valgfrit, kun for denne visning. Vælg kun hvis opskriftens mængde er vejet spiselig del i den angivne form. Lager, indkøb og gemte planer ændres ikke. Ved ændrede portioner eller ingrediensvalg skal grundlaget vælges igen. Styk og ukendt volumen kan ikke omregnes.</p><form id="nutrition-reference" class="stack">'+
 meal.inputs.map(input=>{const ps=referenceOptions(input).filter(p=>input.unit==='g'||input.unit==='ml'&&p.profileId==='DTU:1467:olie');const name=catalog[input.item]?.name??input.item;
 return '<div><label>'+esc(name)+' · '+esc(input.quantity)+' '+esc(input.unit)+'<select name="'+esc(input.slotId)+'"><option value="">Ukendt / ikke valgt</option>'+ps.map(p=>'<option value="'+esc(p.profileId)+'"'+(selections[input.slotId]===p.profileId?' selected':'')+'>'+esc(variantLabels[p.profileId]??(name+' · '+input.form))+' · '+(p.referenceDecision==='conditional-estimate'?'betinget reference':'spiselig reference')+'</option>').join('')+'</select></label>'+ps.map(p=>'<details><summary>Betingelser · '+esc(p.profileId)+'</summary><p>'+esc(p.condition)+'</p>'+(p.analysedPart?'<p>'+esc(p.analysedPart)+'</p>':'')+'<p>Ved valg erklærer du, at denne konkrete reference og spiselige mængde passer. '+(input.unit==='ml'?'Kun olivenolie: reference 0,918 g/ml (FAO INFOODS v2, s.11).':'Ingen brutto-/drænfraktion antages.')+'</p></details>').join('')+'</div>';}).join('')+'<button>Vis næringsestimat</button></form></details>'+
 '<details><summary>Ingredienser og kilder</summary><ul>'+n.ingredients.map(i=>'<li>'+esc(catalog[i.item]?.name??i.item)+': '+referenceNutrients.map(k=>i.perServing[k]===null?'ukendt '+labels[k]:Math.round(i.perServing[k])+' '+labels[k]).join(' · ')+' pr. portion</li>').join('')+'</ul>'+Object.values(nutritionReference.sources).map(s=>'<p>'+esc(s.attribution)+' · CC BY 4.0.</p>').join('')+'<p>Madlab har udvalgt referencer og beregnet portionsestimater. Kildens nul-/sporværdier og afrunding bevares; nul er ikke bevis for præcis fravær.</p><a href="https://github.com/pdamkier-del/madlab/blob/471986568532b073c32ee7d4d09ac7c54d93ac3c/research/NUTRITION_EVERYDAY_HANDOFF.json">Versionslåst kildegrundlag og licenser</a></details></section>';
}
