import {parseStock,prepareStock,submitStock} from './start-stock.js';
import {renderGoma,bindGoma} from './goma-ui.js';
import {mountWalkingSettings} from './walking-ui.js';
import {mountRecipeWorkspace} from './recipe-editor-ui.js';
import {privateRecipes,householdApprovals,recipeDraftInput,isPrivateRecipe,privateDish} from './private-recipes.js';
import {approvalStatus,eligibleRecipeIds} from './recipe-household-helpers.js';
import {recipeBatch} from './recipe-batch.js';
import {mountWeeklyPlanner} from './weekly-ui.js';
import {seasonBadge} from './recipe-seasons.js';
import {renderBatchLibrary,renderBatchDetail,batchHref} from './recipe-batch-ui.js';
import {renderPriceBook} from './pricing-ui.js';
import {priceBook,centsFromInput} from './pricing.js';
import {dailyDemands,emptyRoutines} from './recurring.js';
import {legacyCatalog} from './legacy-catalog.js';
import {searchCatalog,suggestedCatalog,catalogCategories,matchesCatalog} from './catalog.js';
import {safeHref,routeParts} from './contracts.js';
import {volumeAt} from './inventory.js';
import {createSync} from './sync.js';
import {renderAccountPanel,setAccountCallbacks} from './auth-ui.js';
import {activeMeals,lockedActiveMeals,materializePlan,applyCommand,refreshPlan} from './household.js';
import {catalog,recipes as legacyRecipes,cuisines} from './data.js';
import {eligibleBatchRecipes} from './recipe-eligibility.js';
const recipes=[...legacyRecipes,...eligibleBatchRecipes()];
import {today,dateOffset,dish,zones,take,cash,basketLots,validatePlan} from './domain.js';
import {load,save,parseBackup,serializeBackup} from './storage.js';
import {availableLots,confirmLotQuantity,stockStatuses,shoppingRows,setStockStatus,setManual,removeShopping,checkShopping} from './shopping.js';
import {sources,evidence,rules,techniques,datasets} from './research.js';
import {renderNutrition} from './nutrition-ui.js';
import {recipeNutritionSelections} from './recipe-nutrition-presets.js';
let nutritionSelections={};
let nutritionSignature='';

const main = document.querySelector('main');
let state = load();
let shared=null,formDirty=false,remoteWaiting=false,mutating=false;
let alternatives = [];
let lastUndo = null;
let message = '';
let error = false;
let recipeKey = '';
let portions = state?.portions ?? 2;
let swap = '';
let filter = '';
let batchEquipment='',favoritesOnly=false,seasonOnly=false;
let kitchenQuery=''; let kitchenZone=''; let kitchenStatus='';
let draft=[]; let preview=null; let disposeWorkspace=null;
const equipment = ['Ovn','Komfur','Gryde','Pande','Airfryer','Vakuumpakker','Stavblender','Fermenteringsglas','Køkkenbrænder','Sous vide','Blender','Foodprocessor','Stegetermometer','pH-meter','Pastamaskine','Espressomaskine'];
const esc = value => String(value ?? '').replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const fmt = new Intl.NumberFormat('da-DK',{maximumFractionDigits:2});
const money = value => value==null?'Ukendt pris':fmt.format(value) + ' kr.';
const day = date => new Intl.DateTimeFormat('da-DK',{weekday:'long',day:'numeric',month:'short'}).format(new Date(date+'T12:00:00'));
const products = () => ({...catalog,...state.custom});
const product = id => products()[id];
const amount = (id,q) => fmt.format(q) + ' ' + product(id).unit;
const href = (id,variant='',servings='',version='') => isPrivateRecipe(id)?'#egen-ret/'+encodeURIComponent(id)+'/'+encodeURIComponent(servings||state.portions)+'/'+encodeURIComponent(version):'#opskrift/' + encodeURIComponent(id) + (variant || servings ? '/' + encodeURIComponent(variant) + '/' + encodeURIComponent(servings) : '');
const option = (value,label,selected=false) => '<option value="' + esc(value) + '"' + (selected ? ' selected' : '') + '>' + esc(label) + '</option>';
const suggestions=selected=>suggestedCatalog(products(),{legacyIds:Object.keys(legacyCatalog),customIds:Object.keys(state.custom),usedIds:[...state.lots.map(l=>l.item),...Object.keys(state.shopping.statuses),...Object.keys(state.staples)],selected});
const itemOptions=rows=>rows.map(item=>option(item.id,item.name+' ('+item.unit+')')).join('');
const itemPicker=label=>'<div data-catalog-picker class="stack"><label>Søg på navn eller alias<input type="search" data-catalog-query placeholder="Fx daikon eller batat" autocomplete="off"></label><label>'+label+'<select name="item" required>'+itemOptions(suggestions(''))+'</select></label><details><summary>Afgræns kategori</summary><label>Kategori<select data-catalog-category>'+option('','Alle')+Object.entries(catalogCategories).map(([id,name])=>option(id,name)).join('')+option('egne','Egne varer')+'</select></label></details><small data-catalog-result aria-live="polite">Søg efter flere varer.</small></div>';
function filterPicker(box){
 const query=box.querySelector('[data-catalog-query]').value,category=box.querySelector('[data-catalog-category]').value,select=box.querySelector('select[name=item]'),previous=select.value;
 const rows=query.trim()||category?searchCatalog(products(),query,{category,customIds:Object.keys(state.custom),limit:30}):suggestions(previous);
 select.innerHTML=option('','Vælg vare')+itemOptions(rows);select.value=rows.some(p=>p.id===previous)?previous:'';
 box.querySelector('[data-catalog-result]').textContent=rows.length?(query.trim()||category?rows.length===1?'1 vare fundet':rows.length+' varer fundet · skriv mere for at afgrænse':'Søg efter flere varer.'):'Ingen match. Ret søgningen, eller opret din egen vare i Mit køkken.';
}
const action = (name,label,data='',style='') => '<button type="button" class="'+style+'" data-action="'+name+'" data-id="'+esc(data)+'">'+esc(label)+'</button>';
const link = (url,label,style='') => '<a class="button '+style+'" href="'+esc(safeHref(url))+'">'+esc(label)+'</a>';
const page = (title,intro,body) => '<div class="page"><h1>'+title+'</h1><p>'+intro+'</p>'+body+'</div>';
const status = () => '<div id="status" role="status">'+(state?.routines?.anchor&&state.routines.anchor<today()?'<p class="notice">Daglige behov er beregnet fra '+esc(state.routines.anchor)+'. Opdatér perioden før du bruger restbehovet som aktuelt. '+action('roll-routines','Opdatér syvdagesperioden','','secondary')+'</p>':'')+(message ? '<p class="notice '+(error?'error':'')+'">'+esc(message)+'</p>' : '')+(lastUndo ? action('undo-shopping','Fortryd seneste listeændring','','secondary') : '')+'</div>';
const card = recipe => cookbookCard(recipe);
function cookbookCard(recipe,controls='',url=href(recipe.id)){
  return `<article class="card"><p class="eyebrow">${esc(recipe.label)}</p>
    <h3><a href="${url}">${esc(recipe.name)}</a></h3>
    <p>${esc(recipe.description)}</p><small>${recipe.time==null?'Tid ikke angivet':esc(recipe.time)+' min.'}</small>${controls}</article>`;
}
const selectedRecipes=()=>eligibleRecipeIds(recipes.map(r=>r.id),householdApprovals(state));

function home() {
  const meal = state.plan?.meals.find(entry => entry.date === today() && !state.cooked.includes(entry.id));
  const hero = meal ? dish(meal.id,meal.portions,meal.variant) : recipes[0];
  return `<section class="hero">
    <div><p class="eyebrow">${meal?'På menuen i dag':'Fra køkkenbogen'}</p><h1>Hvad skal vi <em>spise?</em></h1>
    <p>${meal ? esc(hero.name)+' står på menuen. Find råvarerne frem og åbn opskriften.' : 'Find en ret, du har lyst til. Brug det, du allerede har i køkkenet, og saml ugens måltider på én indkøbsliste.'}</p>
    <div class="actions">${meal ? link(href(hero.id,hero.variant,hero.portions),'Åbn dagens opskrift') : link('#madplan','Lav en madplan')}${link('#opskrifter','Se opskrifter','secondary')}</div></div>
    <figure><a href="${href('rigatoni')}"><img src="./assets/rigatoni.webp" width="1260" height="840" alt="Rigatoni med bagte tomater, parmesan og frisk basilikum"></a>
    <figcaption><a href="${href('rigatoni')}">Rigatoni med bagte tomater</a><span>35 min.</span></figcaption></figure>
  </section><section class="band"><div class="row spread"><h2>Til dit middagsbord</h2><a href="#opskrifter">Se hele kogebogen →</a></div>
  <div class="cards">${recipes.slice(1,4).map(card).join('')}</div></section>`;
}
function library() {
  return page('Opskrifter &amp; køkkener','Vælg en eksisterende ret eller se de nye udkast.',
    `<div class="actions">${link('#kogebog','Vores kogebog','secondary')}${link('#egen-opskrift','Opret egen opskrift')}</div>${renderBatchLibrary({query:filter,equipment:batchEquipment,favoritesOnly,seasonOnly,date:today(),state,legacy:recipes,card})}
    <section class="band"><h2>Verdens køkkener</h2><div class="stack">${cuisines.map(([region,title,description]) => {
      const dishes = recipes.filter(recipe=>recipe.region===region);
      const ready = dishes.filter(recipe => ['',...Object.keys(recipe.swap ?? {})].some(alternative =>
        !Object.keys(take(availableLots(state),dish(recipe.id,state.portions,alternative).need,today()).missing).length));
      return '<details class="panel"><summary>'+region+' · '+title+'</summary><p>'+description+'</p><p>'+ready.length+' af '+dishes.length+' retter kan laves med dit registrerede lager i dag.</p><ul>'+dishes.map(recipe=>'<li><a href="'+href(recipe.id)+'">'+recipe.name+'</a></li>').join('')+'</ul></details>';
    }).join('')}</div></section>`);
}
function explainRule(id) {
  const rule = rules[id];
  const label = {documented:'Dokumenteret viden',hypothesis:'Kulinarisk hypotese',editorial:'Kulinarisk praksis',model:'Idealiseret model'}[rule.kind];
  return '<p>'+label+(evidence[rule.evidence]!==label?' · '+evidence[rule.evidence]:'')+'</p><p>'+rule.scope+'. '+rule.limits+'</p>'
    +(rule.rationale?'<p>'+rule.rationale+'</p>':'')
    +rule.sources.map(id=>'<p><a href="'+esc(safeHref(sources[id].url))+'">'+sources[id].title+'</a><br><small>'+sources[id].access+'</small></p>').join('');
}
function recipePage(id,givenSwap,givenPortions) {
  const template = recipes.find(entry => entry.id === id);
  if (!template) return page('Opskriften findes ikke','',link('#opskrifter','Til kogebogen'));
  if (recipeKey !== location.hash) {
    recipeKey = location.hash;
    portions = Number(givenPortions) || state.portions;
    if (!Number.isInteger(portions) || portions < 1 || portions > 20) portions = state.portions;
    swap = Object.hasOwn(template.swap ?? {},givenSwap) ? givenSwap : '';
  }
  const meal = dish(id,portions,swap);
  const favorite = state.favorites.includes(id);
  const signature=JSON.stringify([meal.id,meal.sourceVersion,meal.variant,meal.portions,meal.inputs]);
  if(nutritionSignature!==signature){nutritionSelections=recipeNutritionSelections(meal);nutritionSignature=signature;}
  const reserve = take(take(availableLots(state),state.staples,dateOffset(today(),6)).lots,meal.need,today());
  return page(esc(meal.name),meal.description,`
    <p class="meta">${meal.label} · ${meal.time==null?'Tid ikke angivet':meal.time+' min.'} · Original Madlab-opskrift${swap?' · Tilpasset variant':''}</p>
    ${seasonBadge(id,today())}
    ${id === 'rigatoni' && !swap ? '<img class="recipe-photo" src="./assets/rigatoni.webp" alt="Rigatoni med tomater, parmesan og basilikum">' : ''}
    <form id="recipe" class="row"><label>Portioner<input name="portions" type="number" min="1" max="20" required value="${portions}"></label>
    ${Object.keys(template.swap??{}).length ? '<label>Ingrediensvalg<select name="swap">'+option('','Som i opskriften',!swap)+Object.entries(template.swap).map(([key,rule])=>option(key,product(rule.id).name+' i stedet for '+product(key).name.toLowerCase(),swap===key)).join('')+'</select></label>' : ''}
    <button>Tilpas opskrift</button>${action('favorite',favorite?'Fjern favorit':'Gem favorit',id,'secondary')}</form>
    <section class="recipe-grid"><div><h2>Ingredienser</h2><ul>${Object.entries(meal.need).map(([ingredient,q])=>'<li>'+amount(ingredient,q)+' '+product(ingredient).name.toLowerCase()+'</li>').join('')}</ul></div>
    <div><h2>Sådan gør du</h2><ol>${meal.steps.map(step=>'<li>'+esc(step)+'</li>').join('')}</ol></div></section>
    <details class="panel"><summary>Lager og næring</summary><p>${Object.keys(reserve.missing).length ? 'Mangler på lageret: '+Object.entries(reserve.missing).map(([item,q])=>amount(item,q)+' '+product(item).name.toLowerCase()).join(', ') : 'Der er registreret nok til retten efter reservation af faste varer.'}</p>${renderNutrition(meal,nutritionSelections,products())}</details>
    <p><a href="${batchHref(id,'',portions)}">Se komponentudkast og flere redaktionelle variationer</a></p>
    ${meal.inputBasisPolicy?'<p>'+esc(meal.allergenNote)+'</p><details class="panel"><summary>Udstyr og ingrediensgrundlag</summary><p>'+esc(meal.inputBasisText)+'</p><p>Krævet udstyr skal bekræftes i husstandsindstillinger før plan og tilberedning: '+meal.equipment.map(k=>esc(({oven:'Ovn',pan:'Pande',pot:'Gryde',stove:'Komfur',thermometer:'Stegetermometer'})[k]??k)).join(', ')+'.</p><p>Almindelig hjemmetilberedning, ikke lavtemperatur, sous vide eller sikkerhedscertificering. Allergener kontrolleres på varerne.</p><ul>'+meal.safetySources.map(url=>'<li><a href="'+esc(safeHref(url))+'">Fødevarestyrelsens tilberednings-/hygiejneråd</a></li>').join('')+'</ul></details>':''}
    ${meal.researchRule?'<details class="panel"><summary>Hvorfor passer udskiftningen her?</summary>'+explainRule(meal.researchRule)+'</details>':''}
    <section>${activeMeals(state).filter(m=>m.id===id && m.portions===portions && m.variant===swap).map(m=>link('#maaltid/'+encodeURIComponent(m.instanceId),'Retten er lavet')).join('') || link('#madplan','Vælg retten i en ugeplan')}</section>`);
}
function advancedWeek(){return page('Ugens forslag','Automatiske forslag bruger fælles godkendelser og den uafhængige ugevalidator. Den tidligere automatiske fælles-kurv-visning er lukket, indtil den har samme kontrol.',link('#ugeforslag','Find ugens retter'));}
function week() {
  const remaining=activeMeals(state),needsChoice=!selectedRecipes().length;
  return page('Ugeplan',remaining.length?remaining.length+' retter tilbage · '+remaining.reduce((n,m)=>n+m.portions,0)+' portioner':needsChoice?'Ingen frigivne retter er godkendt endnu. Godkend retter i kogebogen for at få forslag.':'Vælg de retter, I vil lave.',`<div class="everyday-page">
    <div class="row spread everyday-toolbar">${needsChoice?link('#kogebog',remaining.length?'Gennemgå opskriftsvalg':'Vælg jeres første retter'):link('#ugeforslag','Planlæg retter')}${link('#opskrifter','Kogebog','secondary')}</div>
    ${remaining.length?'<section class="cards">'+remaining.map(m=>'<article class="card" data-meal="'+esc(m.instanceId)+'"><p class="eyebrow">'+m.portions+' portioner · '+(m.time==null?'Tid ukendt':esc(m.time)+' min.')+'</p><h2><a href="'+href(m.id,m.variant,m.portions,m.recipeVersion)+'">'+esc(m.name)+'</a></h2><p>'+esc(m.description)+'</p><div class="actions">'+link('#maaltid/'+encodeURIComponent(m.instanceId),'Retten er lavet')+'</div><details class="meal-options"><summary>Flere valg'+(lockedActiveMeals(state).some(l=>l.instanceId===m.instanceId)?' · Låst':'')+'</summary><label class="check"><input type="checkbox" data-lock="'+esc(m.instanceId)+'"'+(lockedActiveMeals(state).some(l=>l.instanceId===m.instanceId)?' checked':'')+'> Behold retten ved genplanlægning</label>'+action('skip-meal','Fjern uden tilberedning',m.instanceId,'secondary')+'</details></article>').join('')+'</section>':''}
    <details class="panel" id="manual-week" ${draft.length||preview?'open':''}><summary>Vælg retter manuelt (inkl. egne opskrifter)</summary>
      <p>Vælg antal retter og dernæst en opskrift og portioner til hver. Det ændrer ikke lageret. Egne godkendte opskrifter kan vælges manuelt. Find ugens retter giver forslag med ønsker og fælles indkøb.</p>
      <form id="slot-count" class="row"><label>Antal retter<input name="count" type="number" min="1" max="20" required value="${draft.length||4}"></label><button>Vælg retter</button></form>
      ${draft.length?'<form id="slot-plan" class="stack">'+draft.map((m,i)=>'<fieldset><legend>Ret '+(i+1)+'</legend><input name="slot" type="hidden" value="'+esc(m.instanceId)+'"><div class="row"><label>Opskrift '+(i+1)+'<select name="recipe">'+[...recipes,...privateRecipes(state).filter(r=>!r.archived&&householdApprovals(state)[r.id]==='approved')].map(r=>option(r.id,r.name+(isPrivateRecipe(r.id)?' · egen, ikke fagligt kontrolleret':''),r.id===m.id)).join('')+'</select></label><label>Portioner '+(i+1)+'<input name="servings" type="number" min="1" max="20" required value="'+m.portions+'"></label></div></fieldset>').join('')+'<button>Se samlet indkøbsbehov</button></form>':''}
      ${preview?'<section class="panel" id="plan-preview"><h3>'+preview.meals.length+' retter · '+preview.meals.reduce((n,m)=>n+m.portions,0)+' portioner</h3><p>Behovet er samlet med faste varer. Lageret tæller kun én gang. Uden maddato regnes kun med lager, der kan bruges gennem de næste syv dage.</p><ul>'+preview.basket.map(l=>'<li>'+amount(l.item,l.pack*l.count)+' '+esc(product(l.item).name)+' · '+esc(l.source)+'</li>').join('')+'</ul><p>Illustrative standardpriser er ikke aktuelle butikspriser. Kapacitet kan ikke bekræftes uden volumen på de faktiske køb.</p>'+(preview.meals.some(m=>isPrivateRecipe(m.id))?'<label class="check"><input id="private-plan-ack" type="checkbox"> Jeg har selv kontrolleret egne opskrifters ingredienser, mængder, udstyr og tilberedning. De er ikke fagligt frigivet af Madlab.</label>':'')+action('confirm-plan','Bekræft ugeplan')+'</section>':''}
    </details>
    <details class="panel"><summary>Historik</summary>${state.history.map(e=>'<div class="item"><strong>'+esc(e.meal?.name??e.recipe??'Tidligere måltid')+'</strong><p>'+esc(e.date)+' · '+(e.undoneBy?'Fortrudt':e.legacy?'Tidligere registrering':'Tilberedt · '+e.portions+' portioner')+'</p>'+(!e.legacy&&!e.undoneBy?action('undo-cook','Fortryd tilberedning',e.id,'secondary'):'')+'</div>').join('')||'<p>Ingen tilberedninger registreret endnu.</p>'}</details>
    <details class="panel"><summary>Avanceret</summary><p>${link('#optimering','Avancerede menuer og fælles kurv','secondary')}</p><p>${link('#opskrifter','Gennemse opskriftsbibliotek','secondary')}</p></details></div>`);
}
function cookingPage(instanceId) {
  const m=activeMeals(state).find(m=>m.instanceId===instanceId);
  if (!m) return page('Måltidet er ikke aktivt','Se resterende retter eller historikken.',link('#madplan','Til ugeplan'));
  return page(esc(m.name),'Bekræft det, I faktisk brugte. Lager og historik gemmes samlet.',`
    <p>${link(href(m.id,m.variant,m.portions,m.recipeVersion),'Læs opskriften','secondary')}</p>
    <form id="cook-confirm" class="panel stack"><input type="hidden" name="instance" value="${esc(instanceId)}"><input type="hidden" name="commandId" value="${crypto.randomUUID()}">
      <label>Faktiske portioner<input name="portions" type="number" required min="1" max="20" value="${m.portions}"></label><p>Ingredienserne nedenfor er planens mængder. Ret dem til det faktiske forbrug; et ændret portionsantal ændrer ikke dine indtastede mængder.</p>
      ${m.inputBasisText?'<p>'+esc(m.inputBasisText)+'</p>':''}
      <div class="row">${Object.entries(m.need).map(([id,q])=>'<label>'+esc(product(id).name)+' ('+product(id).unit+')<input name="actual-'+esc(id)+'" type="number" required min="0" max="1000000000" step="any" value="'+q+'"></label>').join('')}</div>
      <details><summary>Registrér rester</summary><p>Rester registreres særskilt og afventer lagerrettelse før brug i nye retter. Appen tildeler ingen holdbarhed eller sikkerhedsstatus.</p><div class="row"><label>Restportioner<input name="leftovers" type="number" min="0" step=".5" value="0"></label><label>Resternes opbevaring<select name="leftoverZone"><option value="køl">Køleskab</option><option value="frys">Fryser</option></select></label></div></details>
      ${m.inputBasisPolicy||isPrivateRecipe(m.id)?'<label class="check"><input type="checkbox" name="basisConfirmed" required> Jeg har afstemt faktisk lagertræk på opskriftens rå/drænede grundlag. Ingen brutto-/saft-/udbytteomregning er antaget.</label>':''}
      <button>Bekræft faktisk tilberedning</button></form>`);
}
function startStock(){
 const dialog=main.querySelector('#start-stock');
 const initial=state,engine=shared;
 let batch,busy=false;
 dialog.innerHTML=`<h2>Registrér startlager</h2>
 <div id="paste"><label>Én vare pr. linje · højst 50
 <textarea rows="6" placeholder="Indsæt din afskrift her"></textarea></label>
 <p>Brug navn alene eller adskil felterne med tabulator i denne rækkefølge.</p>
 <small>Navn · mængde · enhed · køl/frys/skab · købsdato · sidste anvendelsesdato · bedst før. Brug ÅÅÅÅ-MM-DD og tomme felter for ukendte værdier.</small>
 <button type="button" id="review">Gennemgå listen</button></div>
 <div id="review-list"></div>
 <p role="alert"></p><div class="actions"><button id="commit-stock" hidden>Godkend samlet</button><button class="secondary" id="stop-stock">Annuller</button></div>`;
 const find=s=>dialog.querySelector(s),list=find('#review-list'),alert=find('[role=alert]'),save=find('#commit-stock'),stop=find('#stop-stock');
 const report=text=>{alert.textContent=text;alert.scrollIntoView({block:'nearest'});};
 // Keep this draft mounted independently of the manual forms' dirty flag.
 const count=()=>batch?batch.done+' af '+batch.commands.length+' gemt på enheden. ':'';
 function syncNotice(){
  if(!engine)return false;
  const snap=engine.snapshot;
  const conflict=snap.status==='conflict';
  const stale=remoteWaiting||snap.state?.revision!==initial.revision+(batch?.done??0);
  if(conflict||stale){
   save.disabled=true;
   report(count()+(conflict?'Konflikt i synkroniseringskøen. ':'Fælles lager er ændret. ')+
    'Luk listen og kontrollér fælles ændringer og køen, før du registrerer resten.');
   return true;
  }
  if(snap.pending||snap.status==='pending'){
   save.disabled=true;
   report(count()+'Afventer fælles bekræftelse. Køen sender automatisk igen.');
   return true;
  }
  if(save.disabled){
   save.disabled=false;
   report(count()+'Synkroniseret. Du kan fortsætte.');
  }
  return false;
 }
 dialog.addEventListener('stock-sync',syncNotice);
 function close(){
  if(busy)return;
  dialog.removeEventListener('stock-sync',syncNotice);
  if(engine&&shared===engine&&(remoteWaiting||engine.snapshot.status==='conflict')){
   state=engine.snapshot.state;remoteWaiting=false;lastUndo=null;
  }
  dialog.close();dialog.replaceChildren();formDirty=false;
  if(batch||engine)render();
 }
 stop.onclick=close;
 dialog.oncancel=e=>{e.preventDefault();close();};
 find('#review').onclick=()=>{
  try{
   const lines=parseStock(find('textarea').value);
   list.innerHTML=`<p>Vælg varen på hver linje. Tom mængde giver kun “På lager” uden enhed, placering eller datoer. Ukendte datoer kan stå tomme.</p>
   <p>Gemmes én ad gangen. Ved stop forbliver gemte varer på lager. Prøv igen her, før du lukker. Efter lukning skal du kontrollere lageret og eventuelle ventende ændringer.</p>`;
   for(const [i,fields] of lines.entries()){
    const [name,q,unit,zone,bought,use,best]=fields;
    const field=(label,key,value='',mode='text')=>`<label>${label}<input name="${key}" inputmode="${mode}" value="${esc(value)}"></label>`;
    const box=document.createElement('fieldset');
    box.className='stack';
    box.innerHTML=`<legend>${i+1} · ${esc(name)}</legend>${itemPicker('Vælg vare')}
     <div class="stock-fields">${field('Mængde','quantity',q,'decimal')}${field('Enhed','unit',unit)}
     <label>Opbevaring<select name="zone">${option('','Vælg')}${Object.entries(zones).map(([id,label])=>option(id,label,id===zone)).join('')}${zone&&!Object.hasOwn(zones,zone)?option(zone,'Ukendt · '+zone,true):''}</select></label>
     ${field('Købsdato','acquired',bought)}${field('Sidste anvendelsesdato','useBy',use)}${field('Bedst før','bestBefore',best)}</div>
     <label><input type="checkbox" name="checked"> Jeg har vurderet varen til brug i planen. Ellers holdes partiet uden for planen.</label>
     <button type="button" class="secondary">Fjern linje</button>`;
    list.append(box);
    box.querySelector('[data-catalog-query]').value=name;
    box.querySelector('select[name=item]').value='';
    filterPicker(box);
    box.querySelector('button').onclick=()=>{box.remove();save.hidden=!list.querySelector('fieldset');};
   }
   find('#paste').hidden=true;save.hidden=false;alert.textContent='';dialog.scrollTop=0;
  }catch(e){report(e.message);}
 };
 save.onclick=async()=>{
  if(busy)return;
  busy=true;
  const progress=()=>report(batch.done+' af '+batch.commands.length+' gemt på enheden.');
  try{
   if(!batch){
    const rows=[...list.querySelectorAll('fieldset')].map(box=>Object.fromEntries([...box.querySelectorAll('[name]')].map(x=>[x.name,x.type==='checkbox'?x.checked:x.value.trim()])));
    const commands=prepareStock(rows,initial,products(),today());
    batch={commands,done:0};
    for(const box of list.querySelectorAll('fieldset'))box.disabled=true;
    stop.textContent='Luk uden flere ændringer';
   }
   progress();
   await submitStock(batch,async c=>{
    if(!dialog.isConnected||shared!==engine||remoteWaiting||state?.revision!==c.expectedRevision||
      shared&&(shared.snapshot.pending||['pending','locked','conflict'].includes(shared.snapshot.status)))
      throw Error('Kontrollér fælles ændringer og afvent synkronisering.');
    await runCommand(c);
   },progress);
   if(syncNotice())return;
   notify(batch.done+' varer registreret.');busy=false;close();
  }catch(e){
   if(batch)save.textContent='Prøv igen';
   if(!syncNotice())report(count()+e.message);
  }finally{busy=false;}
 };
 dialog.showModal();
}

function kitchen() {
  const volume=volumeAt(state.lots,state.capacity,state.containers);
  const containers=state.containers??{};
  const matches = lot => (!kitchenZone||lot.zone===kitchenZone) && (!kitchenStatus||(state.shopping.statuses[lot.item]??'På lager')===kitchenStatus) && matchesCatalog(product(lot.item),kitchenQuery);
  return page('Mit køkken','Dine råvarer fordelt på opbevaring.',
    `<div class="everyday-page"><button data-action="start-stock">Registrér startlager fra liste</button><dialog id="start-stock" aria-label="Registrér startlager"></dialog><form id="kitchen-search" class="stack"><div class="row"><label class="grow">Søg i dit lager<input name="query" type="search" value="${esc(kitchenQuery)}" placeholder="Fx mælk eller ris"></label><button>Find</button></div><div class="row"><label>Vis opbevaring<select name="zone">${option('','Alle')}${Object.entries(zones).map(([id,n])=>option(id,n,kitchenZone===id)).join('')}</select></label><details ${kitchenStatus?'open':''}><summary>Flere filtre</summary><label>Vis status<select name="status">${option('','Alle')}${stockStatuses.map(n=>option(n,n,kitchenStatus===n)).join('')}</select></label></details></div></form>
    <details class="panel" id="lot-panel" ${state.lots.length?'':'open'}><summary id="lot-heading">＋ Tilføj råvare</summary><form id="lot" class="stack"><input type="hidden" name="lotId">
    <div class="row">${itemPicker('Råvare')}
    <label>Mængde<input name="quantity" type="number" min=".01" step="any" required></label>
    <label>Opbevaring<select name="zone" required>${option('','Vælg opbevaring')}${Object.entries(zones).map(([id,name])=>option(id,name,id==='køl')).join('')}</select></label>
    <label>Sidste anvendelsesdato<input type="date" name="useBy"></label></div>
    <details><summary>Pakke og datoer</summary><div class="row"><label>Købsdato<input type="date" name="acquired" value="${today()}"></label>
    <label>Samlet pris (kr.)<input name="price" type="number" min="0" step=".01"></label>
    <label>Indholdets variable plads (liter)<input name="litres" type="number" min="0" step="any"></label>
    <label>Fast emballage ud over indhold (liter)<input name="fixedLitres" type="number" min="0" step="any"></label><label>Volumengrundlag<input name="volumeSource" maxlength="200"></label>
    <label>Delt beholder<select name="containerId"><option value="">Ingen delt beholder</option>${Object.entries(containers).map(([id,c])=>option(id,c.label??id)).join('')}</select></label>
    <label>Bedst før (kvalitetsdato)<input name="bestBefore" type="date"></label><label>Seneste egen kvalitetsvurdering<input name="qualityCheckedOn" type="date"></label><p>Bedst før er ikke det samme som sidste anvendelse. En kvalitetsvurdering forlænger aldrig en sidste anvendelsesdato. Åbning/frysning/optøning giver ikke automatisk ny holdbarhed eller godkendelse til automatisk planbrug.</p></div></details>
    <div><button id="lot-submit">Tilføj til lager</button></div></form></details>
    <section class="stack stock-list">${Object.entries(zones).filter(([zone])=>!kitchenZone||zone===kitchenZone).map(([zone,label])=>{
      const lots=state.lots.filter(lot=>lot.zone===zone&&matches(lot));
      const ids=[...new Set(lots.map(l=>l.item))].sort((a,b)=>product(a).name.localeCompare(product(b).name,'da'));
      return '<div class="panel stock-zone"><h3>'+esc(label)+'</h3>'+(ids.length?ids.map(id=>{
        const parts=lots.filter(l=>l.item===id),total=parts.reduce((n,l)=>n+l.quantity,0),unconfirmed=parts.some(l=>state.shopping.unconfirmedLots.includes(l.id)||['unverified','excluded'].includes(l.safetyStatus)),dates=parts.map(l=>l.useBy).filter(Boolean).sort(),status=state.shopping.statuses[id]??'På lager';
        return '<details class="stock-item" data-stock-item="'+esc(id)+'"><summary><span><strong>'+esc(product(id).name)+'</strong><small>'+amount(id,total)+' registreret · '+esc(status)+(unconfirmed?' · Afventer afstemning':'')+'</small>'+(dates.length?'<small>Brug senest '+esc(dates[0])+'</small>':'')+'</span></summary><div class="actions stock-actions">'+stockStatuses.map((label,i)=>action('stock-'+i,label,id,'secondary')).join('')+'</div>'+parts.map(lot=>'<div class="item"><p>'+esc(product(lot.item).name)+' · '+amount(lot.item,lot.quantity)+(state.shopping.unconfirmedLots.includes(lot.id)?' · Afventer lagerrettelse':'')+(lot.useBy?' · Brug senest '+esc(lot.useBy):'')+(lot.bestBefore?' · Bedst før '+esc(lot.bestBefore):'')+(lot.opened?' · Åbnet '+esc(lot.opened):'')+(['unverified','excluded'].includes(lot.safetyStatus)?' · Afventer vurdering af tilstand':'')+'</p><div class="actions">'+action('edit','Ret parti',lot.id,'secondary')+(lot.containerId?'':action('transfer',zone==='frys'?'Registrér optøning':'Registrér frysning',lot.id,'secondary'))+(lot.opened?'':action('open-lot','Registrér åbning',lot.id,'secondary'))+action('discard','Kassér parti',lot.id,'secondary')+'</div></div>').join('')+'</details>';
      }).join(''):'<p>Ingen registrerede varer.</p>')+'</div>';
    }).join('')}</section>
    <details class="panel" id="quick-stock-panel"><summary>Hurtig lagerstatus</summary><p>Status er et overblik, ikke en præcis mængde til madplanen. Gamle partier, der er markeret tomme, kræver en bekræftet lagerrettelse før brug igen.</p>
    <form id="quick-stock" class="stack">${itemPicker('Vælg vare')}
    <div class="actions">${stockStatuses.map(label=>'<button name="stock-status" value="'+label+'">'+label+'</button>').join('')}</div></form>
    ${Object.keys(state.shopping.statuses).filter(id=>!state.lots.some(l=>l.item===id)&&matchesCatalog(product(id),kitchenQuery)&&(!kitchenStatus||state.shopping.statuses[id]===kitchenStatus)&&!kitchenZone).map(id=>'<details class="item"><summary>'+esc(product(id).name)+' · '+esc(state.shopping.statuses[id])+'</summary><div class="actions">'+stockStatuses.map((label,i)=>action('stock-'+i,label,id,'secondary')).join('')+'</div></details>').join('')}</details>
    <details class="panel"><summary>Plads og beholdere</summary><p>Kendt plads vises separat fra ukendt. En delt beholder tælles én gang og fylder også, når den er tom. Estimater er ikke præcise målinger.</p>
    <ul>${Object.entries(zones).map(([z,label])=>'<li>'+label+': '+fmt.format(volume.known[z])+' liter kendt'+(state.capacity[z]?' af '+fmt.format(state.capacity[z])+' liter':' · ingen grænse angivet')+(volume.unknown[z].length?' · '+volume.unknown[z].length+' ukendte volumener':'')+(volume.exceeded.includes(z)?' · Overskredet':'')+'</li>').join('')}</ul><p>${volume.certified?'Kendt volumen holder sig inden for dine angivne grænser.':'Den samlede kapacitet kan ikke bekræftes. Afklar ukendt volumen eller manglende grænser i Husstand.'}</p>
    <form id="container" class="stack"><input name="containerId" type="hidden"><div class="row"><label>Beholderens navn<input name="label" maxlength="80" required></label><label>Zone<select name="zone">${Object.entries(zones).map(([z,n])=>option(z,n)).join('')}</select></label><label>Ydre plads (liter, tomt felt = ukendt)<input name="litres" type="number" min="0" step="any"></label><label>Grundlag, fx egen måling eller estimat<input name="source" maxlength="200" required></label></div><button>Gem beholder</button></form>
    ${Object.entries(containers).map(([id,c])=>'<div class="item"><strong>'+esc(c.label??id)+'</strong><p>'+esc(zones[c.zone])+' · '+(c.litres===null?'ukendt plads':fmt.format(c.litres)+' liter')+' · '+esc(c.source)+'</p>'+action('edit-container','Ret eller flyt beholder',id,'secondary')+(state.lots.some(l=>l.containerId===id)?'':action('remove-container','Fjern tom beholder',id,'secondary'))+'</div>').join('')}</details>
    <details class="panel"><summary>Opret egen råvare</summary><form id="custom" class="row"><label>Navn<input name="name" maxlength="80" required></label><label>Enhed<select name="unit"><option>g</option><option>ml</option><option>stk</option></select></label><label>Type<select name="food"><option value="">Ukendt</option><option value="true">Madvare</option><option value="false">Husholdningsvare uden næring</option></select></label><button>Opret</button></form></details></div>`);
}
function jointShopping(){const w=state.plan?.weekly;if(!w?.joint)return '';if(w.changed)return '<p>Butiksfordelingen fra ugeforslaget er historisk. Beregn en ny butikskurv til den aktuelle liste.</p>';return '<details class="panel" data-joint-shopping open><summary>Indkøb fordelt på butikker</summary><p>'+w.joint.route.totalMetres+' m samlet gang · '+(w.joint.details.some(d=>d.source.startsWith('synthetic:'))?'syntetisk Goma-prøve, ikke live':'manuelle lokale pakningspriser')+'. Afkrydsning ændrer ikke lager.</p>'+w.joint.route.storeIds.map(id=>'<h3>'+esc(state.walking?.stores.find(s=>s.id===id)?.label??id)+'</h3><ul>'+w.joint.details.filter(d=>d.storeId===id).map(d=>'<li>'+d.count+' × '+esc(d.label)+' · '+d.pack+' '+esc(product(d.item)?.unit)+' · '+(d.cashOre===null?'ukendt pris':(d.cashOre/100).toLocaleString('da-DK')+' kr.')+'</li>').join('')+'</ul>').join('')+'</details>';}
function shopping() {
  const rows = shoppingRows(state);
  return page('Indkøb',rows.length?rows.length+' varer på listen':'Indkøbslisten er tom.',
    `<div class="everyday-page">${jointShopping()}${state.plan?.weekly?'<p class="notice" data-controlled-shopping>'+(state.plan.weekly.changed?'Indkøbsbehovet er ændret siden ugeforslaget. Listen er genberegnet; tidligere budget-, kapacitets- og datokontrol gælder ikke denne nye beregning. Kontrollér et nyt ugeforslag før planlagt samlet køb.':'Standardmængder følger den bekræftede kurv i hele pakker. Manuelle ønsker og noter er bevaret. Brug delkøb for bevidst at købe mindre.')+'</p>':''}<details class="panel" ${rows.length?'':'open'}><summary>＋ Tilføj en vare</summary><form id="manual-add" class="stack"><p>${state.plan?.weekly?'En angivet mængde er et manuelt ønske. Ugeplanens samlede behov og hele pakker bestemmer standardkøbet; vælg bevidst delkøb for mindre mængder.':'En angivet mængde erstatter varens samlede restbehov.'} Tom mængde betyder, at den skal afklares.</p>
    <div class="row">${itemPicker('Vare')}<label>Ønsket mængde<input name="quantity" type="number" min=".01" max="1000000000" step="any"></label>
    <label>Note<input name="note" maxlength="500"></label><label>Butik<input name="store" maxlength="80"></label></div><div><button>Gem på listen</button></div></form></details>
    <section class="shopping-list">${rows.map(row=>'<article class="shopping-line" data-shopping-row="'+esc(row.item)+'"><strong>'+esc(product(row.item).name)+'</strong>'
      +'<label class="check"><input type="checkbox" data-purchase="'+esc(row.item)+'"'+(row.checked?' checked':'')+'> Afkrydset · '+(row.quantity===null?'Vælg mængde ved køb':amount(row.item,row.quantity))+'</label>'
      +'<p>'+esc(row.reasons.join(' · '))+(row.store?' · '+esc(row.store):'')+'</p>'+(row.note?'<p>'+esc(row.note)+'</p>':'')
      +(row.manual?.quantity!==null && row.manual?.quantity!==undefined && row.quantity<row.calculatedRemaining?'<p>Madplanens beregnede restbehov er '+amount(row.item,row.calculatedRemaining)+'. Dit manuelle valg dækker ikke hele behovet.</p>':'')
      +'<details class="shopping-options"><summary>Flere valg</summary>'+(row.controlled&&row.manual?'<p>Manuelt ønske: '+(row.manual.quantity===null?'ukendt mængde':amount(row.item,row.manual.quantity))+'. Standardkøbet følger den samlede kurv. Delkøb ændrer kun det faktisk købte.</p>':'')+'<details><summary>Ret mængde og note</summary><form id="manual-line" class="stack"><input name="item" type="hidden" value="'+esc(row.item)+'">'
      +'<label>Restmængde ('+row.unit+')<input name="quantity" type="number" min=".01" max="1000000000" step="any" value="'+(row.controlled&&row.manual?row.manual.quantity??'':row.quantity??'')+'"></label>'
      +'<label>Note<input name="note" maxlength="500" value="'+esc(row.note)+'"></label><label>Butik<input name="store" maxlength="80" value="'+esc(row.store)+'"></label><button>Gem ændring</button></form></details>'
      +'<details><summary>Registrér delkøb eller vælg opbevaring</summary><form id="partial-purchase" class="stack"><input name="item" type="hidden" value="'+esc(row.item)+'"><input name="commandId" type="hidden" value="'+crypto.randomUUID()+'">'
      +'<label>Faktisk købt ('+row.unit+')<input name="quantity" type="number" min=".01" max="1000000000" step="any" required value="'+(row.quantity??'')+'"></label>'
      +'<label>Opbevaring<select name="zone" required>'+option('','Vælg opbevaring',!product(row.item).zone)+Object.entries(zones).map(([id,name])=>option(id,name,id===product(row.item).zone)).join('')+'</select></label>'
      +'<label>Købsdato<input name="date" type="date" required value="'+today()+'"></label><label>Faktisk pris (kr., valgfri)<input name="price" type="number" min="0" step=".01"></label><button>Bekræft dette køb</button></form></details>'
      +action('remove-shopping','Fjern fra listen',row.item,'secondary')+'</details></article>').join('') || '<p>Der er ingen varer på listen.</p>'}</section>
    ${rows.length?action('purchase','Bekræft valgte køb'):''}
    <details><summary>Sådan registreres køb</summary><p>Et kryds ændrer ikke lageret. Samlet bekræftelse bruger restmængderne og kendte forslag til opbevaring. Brug delkøb for andre mængder eller ukendt opbevaring. Ukendte priser registreres ikke som faktiske priser.</p><p>Egne varer kan oprettes under <a href="#koekken">Mit køkken</a>.</p></details></div>`);
}
function routinePanel(){
 const r=state.routines??emptyRoutines(),weekdays=['Man','Tir','Ons','Tor','Fre','Lør','Søn'];
 const people='<option value="">Vælg person</option>'+Object.entries(r.people).map(([id,p])=>option(id,p.name)).join('');
 const demands=dailyDemands(state,r.anchor||today(),7),daily=dailyDemands(state,today(),1);
 return `<details class="panel"><summary>Personer og daglige behov</summary><p>Kalender: Europe/Copenhagen. Ingen mængder er antaget. Vaner reserverer varer før middage, men ændrer ikke lageret. Registrér kun faktisk forbrug, når det er sket. Husholdningsvarer er med i indkøb. Der beregnes endnu ikke næring for vanerne; varetypen bevares uden opdigtede værdier.</p>
 <form id="person" class="row"><input name="personId" type="hidden"><label>Personens navn<input name="personName" maxlength="80" required></label><button>Gem person</button></form>
 <ul>${Object.entries(r.people).map(([id,p])=>'<li>'+esc(p.name)+' '+action('edit-person','Ret navn',id,'secondary')+(Object.values(r.habits).some(h=>h.person===id)?'':action('remove-person','Fjern person',id,'secondary'))+'</li>').join('')}</ul>
 <form id="habit" class="stack"><input name="habitId" type="hidden"><div class="row"><label>Person<select name="person" required>${people}</select></label>${itemPicker('Vare')}<label>Daglig mængde i varens viste enhed<input name="quantity" type="number" min=".000001" step=".000001" required></label><label>Tidspunkt<select name="slot"><option value="morgen">Morgen</option><option value="frokost">Frokost</option><option value="aften">Aften</option></select></label></div>
 <fieldset><legend>Dage</legend><div class="row">${weekdays.map((n,i)=>'<label class="check"><input type="checkbox" name="weekday" value="'+i+'">'+n+'</label>').join('')}</div></fieldset><div class="row"><label>Fra<input name="from" type="date" required value="${today()}"></label><label>Til (valgfri)<input name="until" type="date"></label></div><button>Gem daglig vane</button></form>
 <ul>${Object.entries(r.habits).map(([id,h])=>'<li>'+esc(r.people[h.person]?.name)+' · '+amount(h.item,h.quantity)+' '+esc(product(h.item).name)+' · '+h.weekdays.map(d=>weekdays[d]).join(', ')+' · '+esc(h.slot)+' '+action('edit-habit','Ret vane',id,'secondary')+action('remove-habit','Fjern vane',id,'secondary')+'</li>').join('')}</ul>
 <details><summary>Dage væk og undtagelser</summary><form id="routine-exception" class="stack"><div class="row"><label>Dato<input name="date" type="date" required value="${today()}"></label><label>Person<select name="person" required>${people}</select></label><label class="check"><input name="away" type="checkbox">Væk hele dagen</label></div><label>Vane med anden mængde (valgfri)<select name="habit"><option value="">Ingen mængdeændring</option>${Object.entries(r.habits).map(([id,h])=>option(id,(r.people[h.person]?.name??'')+' · '+product(h.item).name)).join('')}</select></label><label>Anden mængde (0 springer over)<input name="quantity" type="number" min="0" step=".000001"></label><button>Gem undtagelse</button></form>
 <ul>${Object.entries(r.exceptions).map(([key,e])=>'<li>'+esc(e.date)+' · '+esc(r.people[e.person]?.name)+' · '+(e.away?'Væk hele dagen':'Ændret mængde')+' '+action('remove-exception','Fjern undtagelse',key,'secondary')+'</li>').join('')}</ul></details>
 <details><summary>Minimum og ønsket lager</summary><p>Når det projekterede restlager efter behov falder under minimum, foreslås opfyldning til ønsket niveau. Dette er ikke forbrug.</p><form id="stock-target" class="row">${itemPicker('Vare')}<label>Minimum<input name="minimum" type="number" min="0" step=".000001" required></label><label>Ønsket niveau<input name="target" type="number" min=".000001" step=".000001" required></label><button>Gem lagermål</button></form><ul>${Object.entries(r.targets).map(([id,t])=>'<li>'+esc(product(id).name)+' · minimum '+amount(id,t.min)+' · ønsket '+amount(id,t.target)+' '+action('remove-target','Fjern lagermål',id,'secondary')+'</li>').join('')}</ul></details>
 <p>Reservationer fra ${esc(r.anchor||today())}. ${r.anchor&&r.anchor<today()?'Perioden er ældre end i dag. Opdatér før du bruger restbehovet som aktuelt.':''} ${action('roll-routines','Opdatér syvdagesperioden','','secondary')}</p>
 <details><summary>Kommende syv dages reservationer</summary><ul>${demands.map(d=>'<li>'+esc(d.date)+' · '+esc(r.people[d.person]?.name)+' · '+amount(d.item,d.remaining)+' '+esc(product(d.item).name)+(d.food===false?' · husholdningsvare':d.food===null?' · ukendt ernæringsklassifikation':'')+'</li>').join('')||'<li>Ingen vaner for perioden.</li>'}</ul></details>
 <h3>Dagens faktiske forbrug</h3>${daily.filter(d=>d.remaining>0).map(d=>'<form class="row" data-routine-consume><input name="demandId" type="hidden" value="'+esc(d.id)+'"><label>'+esc(r.people[d.person]?.name)+' · '+esc(product(d.item).name)+' ('+esc(d.unit)+')<input name="quantity" type="number" min=".000001" max="'+d.remaining+'" step=".000001" required value="'+d.remaining+'"></label><button>Registrér faktisk forbrug</button></form>').join('')||'<p>Ingen uregistrerede behov i dag. Der er ikke trukket lager automatisk.</p>'}
 <details><summary>Registreret dagligt forbrug</summary>${state.events.filter(e=>e.type==='routine-consumed').map(e=>'<div class="item"><p>'+esc(e.date)+' · '+esc(r.people[e.demand.person]?.name??'Tidligere person')+' · '+amount(e.demand.item,e.quantity)+' '+esc(product(e.demand.item).name)+'</p>'+(state.events.some(x=>x.type==='routine-consumption-undone'&&x.compensates===e.id)?'<span>Fortrudt med modpostering</span>':action('undo-routine','Fortryd dagligt forbrug',e.id,'secondary'))+'</div>').join('')||'<p>Ingen registreringer endnu.</p>'}</details></details>`;
}
function household() {
  return page('Husstand',shared?'Fælles syntetiske testdata. Brug ingen private husholdningsoplysninger.':'Dine varer og indstillinger gemmes i denne browser.',
    `<section id="account-panel" class="panel stack"></section><details class="panel"><summary>Installér på telefonen</summary><p>iPhone: åbn siden i Safari, vælg Del og Føj til hjemmeskærm. Android: åbn i Chrome og vælg Installér appen eller Føj til startskærm i menuen. Muligheden afhænger af browseren.</p><p>Lokale data bliver på denne enhed. Fælles syntetisk test kræver særskilt login og valg ovenfor; installation alene forbinder ingen data. Tag en sikkerhedskopi før browserskift.</p></details>
    <form id="settings" class="panel stack"><h2>Portioner og plads</h2><div class="row">
    <label>Portioner som standard<input type="number" name="portions" min="1" max="20" required value="${state.portions}"></label>
    ${Object.entries(zones).map(([zone,name])=>'<label>'+name+' (liter)<input name="'+zone+'" type="number" min=".01" step="any" value="'+(state.capacity[zone]??'')+'"></label>').join('')}</div>
    <label class="check"><input type="checkbox" name="member"${state.member?' checked':''}> Medtag manuelt registrerede medlemspriser</label>
    <label>Præferencer og private kildenoter<textarea name="notes" rows="3">${esc(state.notes)}</textarea></label>
    <details><summary>Køkkenudstyr</summary><div class="row">${equipment.map(name=>'<label class="check"><input name="equipment" type="checkbox" value="'+name+'"'+(state.equipment.includes(name)?' checked':'')+'> '+name+'</label>').join('')}</div></details><div><button>Gem indstillinger</button></div></form>
    <section class="panel"><h2>Ugentlige fællesreserver</h2><p>Dette ligger ud over personvaner; skriv kun samme behov ét sted. Angiv den mængde, der skal reserveres til husstanden pr. uge. Sæt mængden til 0 for at fjerne reservationen.</p>
    <form id="staple" class="row">${itemPicker('Vare')}<label>Mængde pr. uge<input name="quantity" type="number" min="0" step="any" required></label><button>Gem fast vare</button></form>
    <ul>${Object.entries(state.staples).map(([id,q])=>'<li>'+esc(product(id).name)+' · '+amount(id,q)+'</li>').join('')}</ul></section>
    <section id="walking-settings"></section>
    ${routinePanel()}
    <section class="panel"><h2>Sikkerhedskopi</h2><p>Eksportér husholdningsdata som JSON. Import er kun tilgængelig i lokal tilstand; fælles restore afprøves separat.</p>
    ${shared?'':action('export','Hent sikkerhedskopi','','secondary')}${shared?'':'<form id="import" class="row"><label>JSON-fil<input name="file" type="file" accept=".json,application/json" required></label><button>Indlæs sikkerhedskopi</button></form>'}</section>`);
}
function economy() {
  return page('Økonomi','Brug en pris, du selv har set i butikken. Kogebogens standardpriser er illustrative.',
    `${renderPriceBook(state,products(),today(),itemPicker('Råvare'))}<details class="panel"><summary>Enkel pris uden produktdetaljer</summary><form id="offer" class="panel stack"><h2>Registrér tilbud</h2>
    <div class="row">${itemPicker('Vare')}<label>Butik<select name="store"><option>Netto</option><option>365discount</option><option>Anden butik</option></select></label>
    <label>Mængde pr. pakke<input type="number" name="pack" min=".01" step="any" required></label><label>Pakkepris (kr.)<input type="number" name="price" min="0" step=".01" required></label></div>
    <div class="row"><label>Fra<input type="date" name="from" required value="${today()}"></label><label>Til og med<input type="date" name="to" required value="${today()}"></label><label>Kilde eller note<input name="reference" maxlength="200" required></label></div>
    <label class="check"><input type="checkbox" name="member"> Kræver medlemskab</label><div><button>Gem tilbud</button></div></form></details>
    <section class="stack"><h2>Tidligere enkle prisregistreringer</h2>${state.offers.map(offer=>'<div class="panel"><h3>'+esc(product(offer.item).name)+'</h3><p>'+esc(offer.store)+' · '+money(offer.price)+' for '+amount(offer.item,offer.pack)+' · '+offer.from+' til '+offer.to+(offer.member?' · medlemspris':'')+'</p><small>Manuel registrering · observationsdato ikke registreret · '+esc(offer.to<today()?'Udløbet':offer.from>today()?'Gælder senere':offer.member&&!state.member?'Kræver medlemskab':'Gyldig')+' · '+esc(offer.reference)+'</small></div>').join('')||'<p>Du har endnu ikke gemt priser.</p>'}</section>`);
}
function gastro() {
  return page('Gastro Lab','Et køkkenværksted til at smage, sammenligne og skrive ned.',
    '<section class="panel"><h2>Forsøg med syre og fedme</h2><p>Fordel en smule yoghurt i tre skåle. Tilsæt forskellige mængder citron, og smag i samme rækkefølge med den samme skeportion. Notér syre, fylde og hvilken blanding du vil bruge i næste ret.</p></section>'+
    '<form id="journal" class="panel stack"><label>Køkkennoter<textarea name="notes" rows="5">'+esc(state.journal)+'</textarea></label><div><button>Gem køkkennoter</button></div></form>'+
    '<section class="panel"><h2>Diffusion i en idealiseret model</h2><p>I en enkel endimensionel model er en karakteristisk diffusionsafstand √(2Dt), hvor D er i m²/s og t i sekunder.</p>'+explainRule('diffusion')+'</section>'+
    '<section class="stack"><h2>Teknikker og kilder</h2>'+Object.values(techniques).filter(technique=>technique.name!=='Diffusion').map(technique=>
      '<details class="panel"><summary>'+technique.name+'</summary><p>'+technique.mechanism+'</p>'+
      (technique.rule?explainRule(technique.rule):'<p>Madlab · kulinarisk praksis.</p>')+
      (technique.mode==='undervisning'?'<p>Undervisningsopslag uden handlingsanvisning.</p>':'')+'</details>').join('')+
    '<details class="panel"><summary>Forskningsdatasæt</summary>'+Object.values(datasets).map(dataset=>
      '<p><a href="'+esc(safeHref(sources[dataset.source].url))+'">'+sources[dataset.source].title+'</a><br>'+dataset.scope+
      (dataset.status==='pending-download'?' Import afventer kortlægning af råvarer.':' Import afventer licensgennemgang.')+'</p>').join('')+'</details></section>');
}
function model(){return page('Model Lab','Konkrete menu- og portionsvalg beregnes i Ugens forslag med fælles godkendelser. Tid indgår ikke som penge eller rangscore.',link('#ugeforslag','Find ugens retter'));}
function privateLibrary(){
 const approvals=householdApprovals(state),own=privateRecipes(state),selected=selectedRecipes().length;
 const choices=(r,technical,canPlan=false)=>{
   const status=approvalStatus(approvals,r.id);
   const labels={approved:'Godkendt',rejected:'Fravalgt',pending:'Afventer valg'};
   const buttons=Object.entries({approved:'Godkend',rejected:'Fravælg',pending:'Nulstil'})
     .filter(([value])=>value!==status)
     .map(([value,label])=>`<button type="button" class="${value==='approved'?'':'secondary'}" data-action="choose-recipe" data-id="${esc(r.id)}" data-choice="${value}">${label}</button>`).join('');
   return `<div role="group" aria-label="Fælles valg for ${esc(r.name)}">
     <p tabindex="-1" id="choice-${esc(r.id)}"><strong>${technical}</strong> · ${labels[status]}</p>
     <div class="row">${buttons}</div>
     ${canPlan&&status==='approved'?link('#ugeforslag','Fortsæt til ugeforslag'):''}</div>`;
 };
 const held=recipeBatch.templates.filter(t=>!recipes.some(r=>r.id===t.id));
 return page('Vores kogebog',`${selected} af ${recipes.length} frigivne retter godkendt. Jeres valg gælder kommende forslag og ændrer ikke lager eller plan.`,
   `<div class="actions">${selected?link('#ugeforslag','Planlæg retter'):''}${link('#egen-opskrift','Opret egen opskrift','secondary')}</div>
    <section class="recipe-choices"><h2>Til ugeforslag</h2>
      <div class="cards">${recipes.map(r=>cookbookCard(r,choices(r,'Frigivet',true))).join('')}</div>
      <h2>Egne opskrifter</h2><p>Godkendte egne opskrifter kan vælges manuelt.</p>
      <div class="cards">${own.map(r=>`<article class="card"><h3><a href="${href(r.id)}">${esc(r.name)}</a></h3>
        <p>Version ${r.version}</p>${link('#rediger-opskrift/'+encodeURIComponent(r.id),'Ret opskrift','secondary')}
        ${action('archive-recipe',r.archived?'Gendan til kogebog':'Arkivér opskrift',r.id,'secondary')}
        ${choices(r,r.archived?'Arkiveret':'Ikke frigivet')}</article>`).join('')}</div>
      <h2>Udkast</h2><p>Udkast kommer først med i forslag efter teknisk frigivelse og jeres godkendelse.</p>
      <div class="cards">${held.map(r=>`<article class="card"><h3><a href="${batchHref(r.id)}">${esc(r.name)}</a></h3>${choices(r,'Ikke frigivet')}</article>`).join('')}</div>
    </section>`);
}
function privateEditor(id=null){
 if(id&&!state.recipeBook?.recipes[id])return page('Opskriften findes ikke','Åbn den fra kogebogen.',link('#kogebog','Vores kogebog'));
 return page(id?'Ret egen opskrift':'Opret egen opskrift','Indtast selv, eller indsæt struktureret JSON fra ChatGPT. Billeder og links importeres ikke automatisk. Eksisterende planer beholder deres opskriftsversion.','<p>'+link('#kogebog','Vores kogebog','secondary')+'</p><div id="private-workspace"></div>');
}
function privateRecipePage(id,portions,version){
 try{const m=privateDish(state,id,Number(portions)||state.portions,version?Number(version):undefined);return page(esc(m.name),'Egen opskrift · ikke fagligt kontrolleret · version '+m.recipeVersion,seasonBadge(id,today(),{[id]:m.seasons})+'<p data-private-nutrition>Næringsestimat ukendt for denne opskriftsversion og portionsstørrelse. Ingen spiselig vægt eller næringsværdi er antaget. Ukendt er ikke nul.</p><p>'+link('#rediger-opskrift/'+encodeURIComponent(id),'Ret nyeste version','secondary')+'</p><ul>'+m.inputs.map(i=>'<li>'+esc(i.quantity)+' '+esc(i.unit)+' · '+esc(products()[i.item]?.name??i.item)+'</li>').join('')+'</ul><ol>'+m.steps.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ol><p>'+esc(m.equipment.join(', '))+'</p><p>'+[['activeMinutes','Aktiv tid'],['elapsedMinutes','Samlet tid'],['leadMinutes','Forberedelse før start']].map(([key,label])=>label+': '+(m[key]===null?'ukendt':esc(m[key])+' min.')).join(' · ')+'</p>');}catch(e){return page('Opskriften kan ikke åbnes',esc(e.message),link('#kogebog','Vores kogebog'));}
}
function mountPrivateEditor(id){
 const existing=()=>privateRecipes(state),current=id?existing().find(r=>r.id===id):null;
 disposeWorkspace=mountRecipeWorkspace(document.querySelector('#private-workspace'),{editingId:id,initialDraft:current,approvalId:id,getSnapshot:()=>({revision:state.revision,catalog:products(),existing:existing(),approvals:householdApprovals(state),technicalIds:recipes.map(r=>r.id),knownIds:[...recipeBatch.templates.map(r=>r.id),...existing().map(r=>r.id)]}),onSave:async intent=>{
  const payload={expectedVersion:intent.editingId?state.recipeBook.recipes[intent.editingId].version:0,input:recipeDraftInput(intent.drafts),timing:intent.timing,approval:intent.requestedApproval,...(intent.editingId?{id:intent.editingId}:{})};
  await recipeCommand({id:crypto.randomUUID(),date:today(),kind:'recipe-save',expectedRevision:intent.expectedRevision,payload});notify('Opskriften er gemt i jeres kogebog.');document.querySelector('#status').innerHTML=status();
 },onApproval:async intent=>{await recipeCommand({id:crypto.randomUUID(),date:today(),kind:'recipe-approval',expectedRevision:intent.expectedRevision,payload:{id:intent.id,status:intent.status}});}});
}
function render() {
  disposeWorkspace?.();disposeWorkspace=null;
  const [route='madplan',id,variant,servings] = routeParts(location.hash);
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#'+(['opskriftsudkast','opskrift','opskrifter','maaltid','optimering','i-dag','kogebog','egen-opskrift','rediger-opskrift','egen-ret','ugeforslag'].includes(route)?'madplan':route)) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  const routes = {kogebog:privateLibrary,'egen-opskrift':()=>privateEditor(), 'rediger-opskrift':()=>privateEditor(id),'egen-ret':()=>privateRecipePage(id,variant,servings),ugeforslag:()=>page('Ugens forslag','Planlæg fælles med jeres godkendte opskrifter.','<div id="weekly-planner"></div>'),'i-dag':week,optimering:advancedWeek,maaltid:()=>cookingPage(id),opskrifter:library,opskriftsudkast:()=>renderBatchDetail(id,variant,servings,state,today()),opskrift:()=>recipePage(id,variant,servings),madplan:week,
    koekken:kitchen,indkoeb:shopping,husstand:household,oekonomi:economy,gastro,model};
  main.innerHTML = status() + (route==='husstand'&&!state?'<div class="page"><h1>Husstand</h1><section id="account-panel"></section></div>':state ? (Object.hasOwn(routes,route)?routes[route]():week())
    : shared?page('Fælles data er låst','Log ind igen eller kontrollér dit medlemskab i Husstand.',link('#husstand','Åbn Husstand')):page('Lageret kan ikke åbnes','Hent de eksisterende data, før du prøver at gendanne en gyldig sikkerhedskopi.',
      action('recover','Hent eksisterende data')+'<form id="import"><label>JSON-fil<input type="file" name="file" accept=".json" required></label> <button>Indlæs sikkerhedskopi</button></form>'));
  renderAccountPanel();formDirty=false;paintSync();
  if(state&&document.querySelector('#private-workspace'))mountPrivateEditor(route==='rediger-opskrift'?id:null);
  if(state&&document.querySelector('#walking-settings'))disposeWorkspace=mountWalkingSettings(document.querySelector('#walking-settings'),{getState:()=>state,save:async profile=>{await command('walking-set',{profile});notify('Gangindstillinger gemt.');paintSync();}});
  if(state&&document.querySelector('#weekly-planner')){
   const root=document.querySelector('#weekly-planner');
   const panel=document.createElement('section');panel.dataset.gomaPanel='';panel.innerHTML=renderGoma(state);root.before(panel);
   const readCommitted=async()=>{if(shared){await shared.refresh();if(shared.snapshot.status!=='synced'||shared.snapshot.access!=='verified')throw Error('Kræver bekræftet forbindelse til husstanden.');return shared.snapshot.state;}return load();};
   const commit=async c=>{const before=await readCommitted(),replayed=before.receipts.some(r=>r.id===c.id);await runCommand(c);const authoritative=await readCommitted();return {state:authoritative,committed:true,replayed};};
   const disposeGoma=bindGoma(panel,{getState:()=>state,readCommitted,commit,onChanged:()=>render()});
   const disposeWeekly=mountWeeklyPlanner(document.querySelector('#weekly-planner'),{getState:()=>state,confirm:async(request,plan)=>{await runCommand({id:crypto.randomUUID(),date:request.start,kind:plan.storeBasket?'joint-week-confirm':'week-confirm',expectedRevision:request.revision,payload:{request,plan}});notify('Ugeplanen er gemt. Lageret er uændret.');location.hash='#madplan';}});
   disposeWorkspace=()=>{disposeGoma();disposeWeekly();};
  }
}

async function commit(next) {
  if(shared)throw Error('Denne handling er kun tilgængelig i lokal tilstand.');
  const controls=[...main.querySelectorAll('input,select,textarea,button')].map(e=>[e,e.disabled]);
  for(const [e] of controls)e.disabled=true;
  let saved;try {saved=await save(next,state?.revision??null);} finally {for(const [e,disabled]of controls)e.disabled=disabled;}
  lastUndo = null;
  state = saved;
  alternatives = [];
}
async function recipeCommand(c){
 if(shared&&(shared.snapshot.access!=='verified'||shared.snapshot.status!=='synced'||shared.snapshot.pending))throw Error('Opskriftsvalg kræver bekræftet fælles forbindelse. Vent på synkronisering, og behold kladden.');
 await runCommand(c);
 if(shared&&(shared.snapshot.status!=='synced'||shared.snapshot.pending))throw Error('Gem afventer fælles bekræftelse. Kladden bevares; vent på synkronisering før et nyt forsøg.');
}
async function command(kind,payload,remember=false){const c={id:crypto.randomUUID(),date:today(),kind,expectedRevision:state.revision,payload};await runCommand(c);if(remember)lastUndo=c.id;}
async function runCommand(c){
 if(mutating)throw Error('Vent, mens den igangværende handling gemmes.');
 mutating=true;
 const controls=[...main.querySelectorAll('input,select,textarea,button')].map(e=>[e,e.disabled]);for(const [e]of controls)e.disabled=true;
 try{const saved=shared?await shared.submit(c):await save(applyCommand(state,c),state.revision);state=saved;lastUndo=null;alternatives=[];formDirty=false;remoteWaiting=false;}
 finally{mutating=false;for(const[e,disabled]of controls)e.disabled=disabled;paintSync();}
}

function notify(text,failed=false) {message=shared?.snapshot.pending&&!failed?'Gemt på denne enhed · afventer fælles bekræftelse.':text;error=failed;}
function download(text) {
  const url = URL.createObjectURL(new Blob([text],{type:'application/json'}));
  const anchor = Object.assign(document.createElement('a'),{href:url,download:'madlab-backup.json'});
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
main.addEventListener('input',e=>{if(e.target.matches('[data-catalog-query]'))filterPicker(e.target.closest('[data-catalog-picker]'));});
main.addEventListener('change',e=>{
 if(e.target.matches('[data-catalog-category]'))filterPicker(e.target.closest('[data-catalog-picker]'));
 if(e.target.matches('[data-catalog-picker] select[name=item]')&&e.target.form?.id==='price-sku')e.target.form.elements.namedItem('netUnit').value=product(e.target.value)?.unit??'g';
 if(e.target.matches('[data-catalog-picker] select[name=item]')&&e.target.form?.id==='lot')e.target.form.elements.namedItem('zone').value=product(e.target.value)?.zone??'';
});
main.addEventListener('input',()=>{formDirty=true;});
main.addEventListener('submit',async e=>{
  e.preventDefault();
  const data = new FormData(e.target);
  const str = name => data.get(name)?.toString() ?? '';
  const num = name => Number(str(name));
  notify('');
  try {
    if(e.target.matches('[data-routine-consume]')){if(!confirm('Registrér den angivne mængde som faktisk brugt? Dette trækker lager én gang.'))return;await command('habit-consume',{demandId:str('demandId'),quantity:num('quantity')});notify('Det faktiske forbrug er registreret.');render();return;}
    const priceObservation=skuId=>({id:crypto.randomUUID(),skuId,store:str('store'),priceCents:centsFromInput(str('price')),currency:'DKK',observedOn:str('observedOn'),from:str('from'),to:str('to'),member:data.has('member'),reference:str('reference'),sourceType:'manual',...(str('localStore')?{local:{storeId:str('localStore'),zone:str('localZone'),useBy:str('localUseBy'),litresPerPack:str('localLitres')===''?null:Number(str('localLitres')),...(str('dealCount')||str('dealPrice')?{multibuy:{count:Number(str('dealCount')),priceCents:centsFromInput(str('dealPrice'))}}:{})}}:{})});
    if(e.target.matches('[data-price-observation]')){const book=priceBook(state),id=str('skuId');if(!Object.hasOwn(book.skus,id))throw Error('Produktet findes ikke længere.');await command('price-record',{sku:book.skus[id],observation:priceObservation(id),select:false});notify('En ny pris er gemt. Tidligere observationer er bevaret.');render();return;}
    switch (e.target.id) {
      case 'person':await command('person-set',{id:str('personId')||crypto.randomUUID(),name:str('personName')});notify('Person gemt uden antagede mængder.');break;
      case 'habit':if(!data.getAll('weekday').length)throw Error('Vælg mindst én ugedag.');await command('habit-set',{id:str('habitId')||crypto.randomUUID(),habit:{person:str('person'),item:str('item'),quantity:num('quantity'),weekdays:data.getAll('weekday').map(Number),slot:str('slot'),from:str('from'),until:str('until')}});notify('Daglig vane gemt som reservation. Lageret er uændret.');break;
      case 'routine-exception':{const old=state.routines?.exceptions[str('date')+'@'+str('person')];const quantities={...old?.quantities};if(str('habit')){if(!str('quantity'))throw Error('Angiv mængden for den valgte vane.');quantities[str('habit')]=num('quantity');}await command('exception-set',{date:str('date'),person:str('person'),away:data.has('away'),quantities});notify('Undtagelsen er gemt.');break;}
      case 'stock-target':await command('target-set',{item:str('item'),min:num('minimum'),target:num('target')});notify('Lagermålet er gemt uden lagerforbrug.');break;
      case 'slot-count': {
        if(lockedActiveMeals(state).length)throw Error('Brug Ugens forslag til at bevare låste retter, eller ophæv først deres lås i Ugeplan.');
        const count=num('count'); if (!Number.isInteger(count)||count<1||count>20) throw Error('Vælg 1–20 retter.');
        draft=Array.from({length:count},(_,i)=>draft[i]??{instanceId:crypto.randomUUID(),id:recipes[i%recipes.length].id,portions:state.portions});preview=null;break;
      }
      case 'slot-plan': {
        const ids=data.getAll('recipe'),servings=data.getAll('servings'),slots=data.getAll('slot');
        draft=ids.map((id,i)=>({id,instanceId:slots[i],portions:Number(servings[i]),variant:'',...(isPrivateRecipe(id)?{recipeVersion:state.recipeBook?.recipes[id]?.version}:{})}));
        preview=materializePlan(state,draft,crypto.randomUUID()); break;
      }
      case 'kitchen-search': kitchenQuery=str('query');kitchenZone=str('zone');kitchenStatus=str('status');break;
      case 'cook-confirm': {
        const meal=activeMeals(state).find(m=>m.instanceId===str('instance'));
        if (!meal) throw Error('Måltidet er allerede afsluttet.');
        const actual=Object.fromEntries(Object.keys(meal.need).map(id=>[id,num('actual-'+id)]));
        const basisConfirmed=data.has('basisConfirmed');
        const leftover=num('leftovers')?{quantity:num('leftovers'),zone:str('leftoverZone')}:null;
        await runCommand({id:str('commandId'),kind:'cook',date:today(),expectedRevision:state.revision,payload:{instanceId:meal.instanceId,actual,portions:num('portions'),leftover,...(meal.inputBasisPolicy||isPrivateRecipe(meal.id)?{basisConfirmed}:{})}});
        location.hash='madplan';notify('Måltidet er registreret, og lageret er opdateret.'); break;
      }
      case 'quick-stock':
        await command('stock-status',{item:str('item'),status:e.submitter?.value},true);
        notify('Lagerstatus er opdateret.');
        break;
      case 'manual-add':
      case 'manual-line':
        await command('manual-set',{item:str('item'),quantity:str('quantity')?num('quantity'):null,note:str('note'),store:str('store')},true);
        notify('Indkøbslisten er opdateret.');
        break;
      case 'partial-purchase': {
        const command = {id:str('commandId'),date:str('date'),lines:[{item:str('item'),quantity:num('quantity'),zone:str('zone'),price:str('price')?num('price'):null}]};
        if (!confirm('Registrér den faktisk købte mængde på lageret?')) return;
        await runCommand({id:command.id,date:command.date,kind:'purchase',expectedRevision:state.revision,payload:{lines:command.lines}});
        notify('Købet er registreret. Et eventuelt restbehov bliver på listen.');
        break;
      }
      case 'search': filter=str('query'); batchEquipment=str('batchEquipment'); favoritesOnly=data.has('favoritesOnly'); seasonOnly=data.has('seasonOnly'); break;
      case 'batch-preview': location.hash=batchHref(str('batchId'),str('variant'),num('portions')); break;
      case 'nutrition-reference': nutritionSelections=Object.fromEntries(data); break;
      case 'recipe': portions=num('portions'); swap=str('swap'); break;
      case 'container': {
        await command('container-set',{id:str('containerId')||crypto.randomUUID(),label:str('label'),zone:str('zone'),litres:str('litres')?num('litres'):null,source:str('source')});notify('Beholderen er gemt. Eventuelle flyttede partier afventer vurdering.');break;
      }
      case 'lot': {
        const previous = state.lots.find(entry=>entry.id===str('lotId'));
        const lot = {...previous,id:previous?.id ?? crypto.randomUUID(),item:str('item'),quantity:num('quantity'),zone:str('zone'),
          acquired:str('acquired'),useBy:str('useBy'),unitPrice:str('price')?num('price')/num('quantity'):null,
          litresPerUnit:str('litres')?num('litres')/num('quantity'):null,bestBefore:str('bestBefore'),qualityCheckedOn:str('qualityCheckedOn'),
          ...(str('fixedLitres')?{fixedLitres:num('fixedLitres'),volumeSource:str('volumeSource')}:{fixedLitres:null,volumeSource:null}),containerId:str('containerId')||null};
        if (lot.acquired && lot.useBy && lot.useBy < lot.acquired) throw Error('Sidste anvendelsesdato ligger før købsdatoen.');
        const lots = previous ? state.lots.map(entry=>entry.id===lot.id?lot:entry) : [...state.lots,lot];
        await command('lot-set',{lot});
        notify(previous?'Partiet er rettet.':'Råvaren er lagt på lager.');
        break;
      }
      case 'custom': {
        const name = str('name').trim();
        if (!name) throw Error('Skriv et navn på varen.');
        const id = 'custom-'+crypto.randomUUID();
        await command('custom-add',{id,name,unit:str('unit'),food:str('food')===''?null:str('food')==='true'});
        notify('Varen er oprettet og kan tilføjes til lageret.');
        break;
      }
      case 'settings':
        await command('settings-set',{fields:{portions:num('portions'),notes:str('notes'),member:data.has('member'),equipment:data.getAll('equipment'),
          capacity:Object.fromEntries(Object.keys(zones).filter(zone=>str(zone)).map(zone=>[zone,num(zone)]))}});
        notify('Indstillinger gemt.');
        break;
      case 'staple': {
        const staples = {...state.staples};
        if (num('quantity')) staples[str('item')]=num('quantity');
        else delete staples[str('item')];
        await command('staple-set',{item:str('item'),quantity:num('quantity')});
        notify('Reserverede varer opdateret.');
        break;
      }
      case 'planner':throw Error('Brug Ugens forslag med fælles godkendelser.');
      case 'price-sku':{
        const item=str('item'),entry=product(item);if(!entry)throw Error('Vælg en råvare.');
        const sku={id:crypto.randomUUID(),item,label:str('label'),form:entry.form??null,unit:entry.unit,net:{quantity:num('netQuantity'),unit:str('netUnit')},drained:str('drainedQuantity')?{quantity:num('drainedQuantity'),unit:str('drainedUnit')}:null,basis:str('basis')};
        await command('price-record',{sku,observation:priceObservation(sku.id),select:data.has('select')});notify('Produkt og pris er registreret. Lageret er uændret.');break;
      }
      case 'offer': {
        if (str('from')>str('to')) throw Error('Slutdatoen skal ligge på eller efter startdatoen.');
        const offer = {item:str('item'),store:str('store'),pack:num('pack'),price:num('price'),
          from:str('from'),to:str('to'),reference:str('reference'),member:data.has('member')};
        await command('offer-add',{offer});
        notify('Prisobservationen er gemt.');
        break;
      }
      case 'journal':
        await command('journal-set',{text:str('notes')});
        notify('Køkkennoterne er gemt.');
        break;
      case 'import': {
        const restored = parseBackup(await data.get('file').text());
        if (!confirm('Erstat dine lokale husholdningsdata med denne sikkerhedskopi?')) return;
        await commit(restored);
        notify('Husholdningsdata er gendannet.');
        break;
      }
      case 'model':throw Error('Beregn konkrete madplaner i Ugens forslag, hvor fælles godkendelser kontrolleres.');
    }
  } catch (issue) {notify(issue.message,true);const box=document.querySelector('#status');if(box)box.outerHTML=status();return;}
  render();
});
main.addEventListener('change',async e=>{
  const {lock,purchase} = e.target.dataset;
  if (!lock && !purchase) return;
  notify('');
  try {
    const field = lock ? lockedActiveMeals(state).map(m=>m.instanceId) : state.shopping.checked;
    const value = lock || purchase;
    const values = e.target.checked ? [...new Set([...field,value])] : field.filter(id=>id!==value);
    if (lock) await command('plan-lock',{ids:values});
    else await command('shopping-check',{item:purchase,checked:e.target.checked});
  } catch (issue) {notify(issue.message,true);render();}
});
main.addEventListener('click',async e=>{
  const button = e.target.closest('[data-action]');
  if (!button) return;
  const {action:name,id} = button.dataset;
  notify('');
  try {
    if(name==='start-stock')return startStock();
    if(name==='choose-recipe'){
      await command('recipe-approval',{id,status:button.dataset.choice});
      notify('Fælles opskriftsvalg er gemt.');
      render();
      document.getElementById('choice-'+id)?.focus();
      return;
    }
    if(name==='price-use'||name==='price-clear'){const book=priceBook(state);if(!Object.hasOwn(book.skus,id))throw Error('Produktet findes ikke længere.');await command('price-select',{item:book.skus[id].item,skuId:name==='price-use'?id:null});notify(name==='price-use'?'Produktvalget er gemt. Lageret er uændret.':'Produktvalget er fjernet. Prishistorikken er bevaret.');render();return;}
    if (name==='export') return download(serializeBackup(state));
    if (name==='recover') return download(localStorage.getItem('madlab.household') ?? '');
    if (name==='edit') {
      const lot = state.lots.find(entry=>entry.id===id);
      if (!lot) throw Error('Partiet findes ikke længere.');
      const form = document.querySelector('#lot');
      document.querySelector('#lot-panel').open=true;
      const itemSelect=form.elements.namedItem('item');if(![...itemSelect.options].some(o=>o.value===lot.item))itemSelect.add(new Option(product(lot.item).name+' ('+product(lot.item).unit+')',lot.item));
      const fields = {lotId:lot.id,item:lot.item,quantity:lot.quantity,zone:lot.zone,acquired:lot.acquired,useBy:lot.useBy,
        price:lot.unitPrice==null?'':(lot.unitPrice*lot.quantity).toFixed(2),litres:lot.litresPerUnit==null?'':lot.litresPerUnit*lot.quantity,fixedLitres:lot.fixedLitres??'',volumeSource:lot.volumeSource??'',containerId:lot.containerId??'',bestBefore:lot.bestBefore??'',qualityCheckedOn:lot.qualityCheckedOn??''};
      for (const [field,value] of Object.entries(fields)) form.elements.namedItem(field).value=value;
      document.querySelector('#lot-heading').textContent='Ret lagerparti';
      document.querySelector('#lot-submit').textContent='Gem lagerparti';
      form.elements.namedItem('quantity').focus();
      return;
    }
    if(name==='edit-person'){const form=document.querySelector('#person');form.elements.namedItem('personId').value=id;form.elements.namedItem('personName').value=state.routines.people[id].name;form.elements.namedItem('personName').focus();return;}
    if(name==='remove-person'){await command('person-set',{id,remove:true});notify('Personen er fjernet. Historik bevares.');}
    if(name==='edit-habit'){const h=state.routines.habits[id],form=document.querySelector('#habit');const select=form.elements.namedItem('item');if(![...select.options].some(o=>o.value===h.item))select.add(new Option(product(h.item).name+' ('+product(h.item).unit+')',h.item));for(const[field,value]of Object.entries({habitId:id,person:h.person,item:h.item,quantity:h.quantity,slot:h.slot,from:h.from,until:h.until}))form.elements.namedItem(field).value=value;for(const c of form.querySelectorAll('[name=weekday]'))c.checked=h.weekdays.includes(Number(c.value));form.elements.namedItem('quantity').focus();return;}
    if(name==='remove-habit'){if(!confirm('Fjern fremtidige reservationer for denne vane? Faktisk historik bevares.'))return;await command('habit-set',{id,remove:true});notify('Vanen er fjernet. Historik bevares.');}
    if(name==='remove-exception'){const e=state.routines.exceptions[id];await command('exception-set',{date:e.date,person:e.person,remove:true});notify('Undtagelsen er fjernet.');}
    if(name==='remove-target'){await command('target-set',{item:id,min:0,target:0});notify('Lagermålet er fjernet.');}
    if(name==='roll-routines'){await command('period-roll',{start:today()});notify('De kommende syv dage er genberegnet. Lageret er uændret.');}
    if(name==='undo-routine'){if(!confirm('Fortryd faktisk forbrug og gendan partierne, hvis de stadig er uændrede?'))return;await command('habit-undo',{eventId:id});notify('Forbruget er fortrudt med en modpostering.');}
    if(name==='edit-container'){const c=state.containers?.[id];if(!c)throw Error('Beholderen findes ikke længere.');const form=document.querySelector('#container');for(const[field,value]of Object.entries({containerId:id,label:c.label??id,zone:c.zone,litres:c.litres??'',source:c.source}))form.elements.namedItem(field).value=value;form.elements.namedItem('label').focus();return;}
    if(name==='remove-container'){if(!confirm('Fjern den tomme beholder fra din registrerede plads?'))return;await command('container-set',{id,remove:true});notify('Den tomme beholder er fjernet.');}
    if(name==='open-lot'){if(!confirm('Registrér at partiet faktisk er åbnet i dag? Det forlænger ikke holdbarheden.'))return;await command('lot-open',{id});notify('Åbning er registreret. Afklar tilstand og datoer før automatisk planbrug.');}
    if (name==='favorite') await command('favorite-set',{id,value:!state.favorites.includes(id)});
    if(name==='choose')throw Error('Den gamle automatiske planvælger er lukket. Brug Ugens forslag.');
    if (name==='undo-shopping' && lastUndo) {
      const eventId=lastUndo;await command('shopping-undo',{eventId});notify('Listeændringen er fortrudt.');
    }
    if (name.startsWith('stock-')) {
      await command('stock-status',{item:id,status:stockStatuses[Number(name.slice(6))]},true);
      notify('Lagerstatus er opdateret.');
    }
    if (name==='remove-shopping') {
      await command('shopping-remove',{item:id},true);notify('Manuelt genkøbsbehov er fjernet. Eventuelle behov fra madplanen vises fortsat.');
    }
    if (name==='purchase') {
      const picked = shoppingRows(state).filter(row=>row.checked);
      if (!picked.length) throw Error('Sæt kryds ved de varer, du har købt.');
      if(picked.some(row=>!product(row.item).zone))throw Error('Vælg først opbevaring under delkøb for varer uden registreret forslag.');
      if (picked.some(row=>row.quantity===null)) throw Error('Angiv først faktisk købt mængde under delkøb.');
      if (!confirm(state.plan?.weekly?.changed?'Indkøbsbehov eller faktiske køb er ændret. Det tidligere ugeforslags budget-, kapacitets- og datokontrol gælder ikke den aktuelle liste. Beregn et nyt ugeforslag for planvalidering. Vil du i stedet bekræfte dit faktisk gennemførte køb med de viste mængder og opbevaring?':'Læg de afkrydsede restmængder på lager med varernes foreslåede opbevaring?')) return;
      await runCommand({id:crypto.randomUUID(),date:today(),kind:'purchase',expectedRevision:state.revision,payload:{lines:picked.map(row=>({item:row.item,quantity:row.quantity,zone:product(row.item).zone??'skab',price:null}))}});
      notify(shoppingRows(state).length?'De valgte varer er lagt på lager. Resten står på listen.':'Varerne er lagt på lager.');
    }
    if(name==='archive-recipe'){const r=state.recipeBook?.recipes[id];if(!r)throw Error('Opskriften findes ikke.');await command('recipe-archive',{id,expectedVersion:r.version,archived:!r.archived});notify('Kogebogen er opdateret. Tidligere planer er bevaret.');}
    if (name==='confirm-plan') {
      if (!preview) throw Error('Vis først planens behov.');
      // Freshly recompute at confirmation; never commit stale preview quantities.
      await runCommand({id:preview.id,date:preview.start,kind:'plan-confirm',expectedRevision:state.revision,payload:{slots:draft,...(draft.some(m=>isPrivateRecipe(m.id))?{manualRecipeAcknowledged:document.querySelector('#private-plan-ack')?.checked===true}:{})}});
      preview=null;draft=[];notify('Ugeplanen er gemt. Lageret er uændret.');
    }
    if (name==='skip-meal') {
      if (!confirm('Fjern retten fra den aktive plan uden at trække lager?')) return;
      await runCommand({id:crypto.randomUUID(),date:today(),kind:'skip',expectedRevision:state.revision,payload:{instanceId:id}});notify('Retten er fjernet uden forbrug.');
    }
    if (name==='undo-cook') {
      if (!confirm('Fortryd tilberedningen og gendan de berørte lagerpartier, hvis de stadig er uændrede?')) return;
      await runCommand({id:crypto.randomUUID(),date:today(),kind:'undo-cook',expectedRevision:state.revision,payload:{eventId:id}});notify('Tilberedningen er fortrudt med en modpostering.');
    }
    if (name==='discard' || name==='transfer') {
      const lot = state.lots.find(entry=>entry.id===id);
      if (!lot) throw Error('Partiet findes ikke længere.');
      if (name==='discard') {
        if (!confirm('Kassér hele partiet fra lageret?')) return;
        await command('lot-discard',{id});
      } else {
        const thaw = lot.zone==='frys';
        if (!confirm(thaw?'Registrér at partiet er flyttet til køleskab? Kontrollér selv datoen på pakken.':'Registrér at partiet er flyttet til fryseren?')) return;
        const zone = thaw?'køl':'frys';
        await command('lot-transfer',{id,zone});
      }
      notify('Lageret er opdateret.');
    }
  } catch (issue) {notify(issue.message,true);}
  render();
});
window.addEventListener('storage',e=>{if(!shared&&e.key==='madlab.household'){lastUndo=null;notify('Data er ændret i en anden fane. Genindlæs før du gemmer, så dine indtastninger kan kontrolleres.',true);const box=document.querySelector('#status');if(box)box.outerHTML=status();}});
window.addEventListener('hashchange',()=>{
  document.querySelector('.more').open=false;
  render();
  main.focus({preventScroll:true});
  window.scrollTo(0,0);
});
function paintSync(){
 const band=document.querySelector('.local-mode[role=note]');if(!band)return;
 if(!shared){band.textContent='Lokal tilstand · Dine data gemmes kun i denne browser. Ingen fælles synkronisering.';return;}
 const snap=shared.snapshot,labels={synced:'Synkroniseret',pending:'Afventer',offline:'Offline',conflict:'Konflikt',locked:'Adgang kræver nyt login eller medlemskab'};
 band.innerHTML=esc('Fælles syntetiske testdata · '+(remoteWaiting?'Nye fælles ændringer · formular bevaret':labels[snap.status])+(snap.access==='offline'?' · Offline kopi; adgang kan ikke kontrolleres':'')+(snap.pending?' · '+snap.pending+' afventende handlinger':''))+
  (remoteWaiting?' <button type="button" data-sync="refresh">Hent fælles ændringer</button>':'')+
  (snap.warning?' <strong>'+esc(snap.warning)+'</strong>':'')+
  (snap.canExport?' <button type="button" data-sync="export">Hent krypterede afventende handlinger</button>':'')+
  (snap.canDiscard?' <button type="button" data-sync="discard">Hent fælles data og kassér afventende</button>':'');
}
function onSharedChange(snap){
 if(!shared)return;
 if(!snap.state){state=null;render();return;}
 if(mutating){paintSync();return;}
 const stock=main.querySelector('#start-stock[open]');
 if(stock){
  if(snap.state.revision!==state?.revision)remoteWaiting=true;
  stock.dispatchEvent(new Event('stock-sync'));
  paintSync();return;
 }
 if(snap.state.revision!==state?.revision){
  if(formDirty){remoteWaiting=true;paintSync();return;}
  state=snap.state;lastUndo=null;render();
 }else paintSync();
}
setAccountCallbacks({async activate(options){
 const engine=createSync({...options,onChange:onSharedChange});await engine.start();
 shared?.stop();shared=engine;state=engine.snapshot.state;lastUndo=null;draft=[];preview=null;render();
},leave(){shared?.stop();shared=null;state=load();lastUndo=null;draft=[];preview=null;remoteWaiting=false;render();}});
async function pendingExport(engine){
 // The engine rechecks authorization itself; visibility of a button is no gate.
 const dialog=document.createElement('dialog');
 dialog.innerHTML='<form><h2>Krypter afventende handlinger</h2><p>Filen kan indeholde private oplysninger. Gem adgangssætningen separat; den kan ikke genskabes.</p><label>Adgangssætning (mindst 16 tegn)<input name="password" type="password" autocomplete="new-password" minlength="16" required></label><p role="status"></p><button>Hent krypteret fil</button><button type="button" data-cancel>Annullér</button></form>';
 document.body.append(dialog);dialog.showModal();
 const close=()=>{dialog.querySelector('input').value='';dialog.close();dialog.remove();};
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.querySelector('[data-cancel]').onclick=close;
 dialog.querySelector('form').onsubmit=async e=>{e.preventDefault();const button=dialog.querySelector('button');button.disabled=true;
  try{const envelope=await engine.exportPending(dialog.querySelector('input').value);
   if(engine!==shared)throw Error('Forbindelsen er ændret. Åbn husstanden igen.');
   download(JSON.stringify(envelope,null,2));close();
  }catch(error){dialog.querySelector('[role=status]').textContent=error.message;}finally{button.disabled=false;}
 };
}
document.addEventListener('click',async e=>{
 const action=e.target.closest('[data-sync]')?.dataset.sync;if(!action||!shared)return;
 try{
  if(action==='export')return pendingExport(shared);
  if(action==='discard'){
   if(!confirm('Hent de seneste fælles data og kassér denne enheds afventende handlinger? Hent dem først som krypteret fil, hvis de skal bevares.'))return;
   await shared.discardPending();
  }else if(formDirty&&!confirm('Hent fælles ændringer og forlad dine ugemte formularindtastninger?'))return;
  formDirty=false;remoteWaiting=false;state=shared.snapshot.state;render();
 }catch(error){notify(error.message,true);paintSync();}
});
window.addEventListener('online',()=>{if(shared)shared.refresh().catch(()=>{});});
window.addEventListener('offline',()=>{if(shared)shared.refresh().catch(()=>{});});
setInterval(()=>{if(shared&&document.visibilityState==='visible')shared.refresh().catch(()=>{});},10000);
window.addEventListener('visibilitychange',()=>{if(shared&&document.visibilityState==='visible')shared.refresh().catch(()=>{});});
render();

import './pwa.js';
