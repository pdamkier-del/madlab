import {normalizeSeasonTags,parseRecipeDrafts,prepareRecipeImport,approvalStatus,setRecipeApproval} from './recipe-household-helpers.js';
import {seasonLabels} from './recipe-seasons.js';

// Render/intent boundary only. The caller owns authenticated, revisioned transactions.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const option=(id,label,selected=false)=>'<option value="'+esc(id)+'"'+(selected?' selected':'')+'>'+esc(label)+'</option>';
const txt=(d,k)=>String(d.get(k)??'').trim();
const food=p=>p&&(p.kind==='food'||p.food===true)&&p.kind!=='nonfood'&&p.food!==false&&['g','ml','stk'].includes(p.unit);
const norm=s=>String(s??'').normalize('NFKC').toLocaleLowerCase('da-DK');
export function recipeCatalogMatches(catalog,query='',selected=null,limit=30){
 if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('Ugyldig søgegrænse.');
 const q=norm(query).trim(),rows=Object.entries(catalog).filter(([,p])=>food(p)).map(([id,p])=>({id,name:p.name,form:p.form,unit:p.unit,aliases:Array.isArray(p.aliases)?p.aliases:[]}));
 const hits=rows.filter(p=>!q||[p.name,p.id,...p.aliases].some(v=>norm(v).includes(q))).sort((a,b)=>a.name.localeCompare(b.name,'da-DK')||a.id.localeCompare(b.id,'da-DK')).slice(0,limit);
 const current=rows.find(p=>p.id===selected);if(current&&!hits.some(p=>p.id===current.id))hits.unshift(current);return hits;
}
export function emptyRecipeEditor(){return {name:'',basePortions:2,ingredients:[{item:null,name:'',amount:null,unit:'g'}],steps:[''],cuisine:'',seasons:[],equipment:[],activeMinutes:null,elapsedMinutes:null,leadMinutes:null};}
function numberOrNull(s){if(!String(s).trim())return null;const t=String(s).trim().replace(',','.');if(!/^\d+(?:\.\d{1,6})?$/.test(t))throw Error('Brug et tal med højst seks decimaler.');const n=Number(t);if(!Number.isFinite(n))throw Error('Ugyldigt tal.');return n;}
export function readRecipeEditor(data){
 const items=data.getAll('ingredient-item'),names=data.getAll('ingredient-name'),amounts=data.getAll('ingredient-amount'),units=data.getAll('ingredient-unit');
 if(!items.length||items.length>100||[names,amounts,units].some(xs=>xs.length!==items.length))throw Error('Ufuldstændig ingrediensliste.');
 const ingredients=items.map((item,i)=>({item:String(item)||null,...(!item?{name:String(names[i]).trim()}:{}),amount:numberOrNull(amounts[i]),unit:String(units[i])}));
 const d={name:txt(data,'name'),basePortions:numberOrNull(txt(data,'basePortions')),ingredients,steps:txt(data,'steps').split(/\r?\n/).map(x=>x.trim()).filter(Boolean),seasons:normalizeSeasonTags(data.getAll('seasons').map(String)),equipment:txt(data,'equipment').split(',').map(x=>x.trim()).filter(Boolean)};
 if(txt(data,'cuisine'))d.cuisine=txt(data,'cuisine');
 const timing={};for(const k of ['activeMinutes','elapsedMinutes','leadMinutes']){const n=numberOrNull(txt(data,k));if(n!==null&&(!Number.isInteger(n)||n<0||n>10080))throw Error('Tid skal angives i hele minutter, højst en uge.');timing[k]=n;}
 if(timing.activeMinutes!==null&&timing.elapsedMinutes!==null&&timing.activeMinutes>timing.elapsedMinutes)throw Error('Aktiv tid kan ikke overstige samlet tid.');
 return {draft:d,timing};
}
export function previewManualRecipe(data,catalog,existing=[],editingId=null){
 const {draft,timing}=readRecipeEditor(data),input=JSON.stringify({version:1,recipes:[draft]}),others=existing.filter(r=>r.id!==editingId);
 return {input,timing,editingId,preview:parseRecipeDrafts(input,catalog,others)};
}
export function prepareManualRecipe(data,catalog,existing=[],editingId=null,confirmed=false){
 if(editingId!==null&&!existing.some(r=>r.id===editingId))throw Error('Opskriften er ændret eller findes ikke længere.');
 const p=previewManualRecipe(data,catalog,existing,editingId);
 return {editingId,drafts:prepareRecipeImport(p.input,catalog,existing.filter(r=>r.id!==editingId),confirmed),timing:p.timing};
}
export function renderRecipeEditor({draft=emptyRecipeEditor(),catalog,editing=false,errors=[]}){
 const row=(i,n)=>'<fieldset class="panel stack" data-recipe-ingredient="'+n+'"><legend>Ingrediens '+(n+1)+'</legend><label>Søg råvare<input type="search" data-recipe-query="'+n+'" placeholder="Søg navn eller alias" autocomplete="off"></label><label>Råvare<select name="ingredient-item" data-recipe-item="'+n+'">'+option('','Ikke fundet endnu',!i.item)+recipeCatalogMatches(catalog,'',i.item).map(p=>option(p.id,p.name+' · '+p.form+' · '+p.unit,p.id===i.item)).join('')+'</select></label><label>Navn, hvis råvaren ikke findes<input name="ingredient-name" maxlength="160" value="'+esc(i.item?'':i.name)+'"></label><div class="row"><label>Mængde<input name="ingredient-amount" inputmode="decimal" value="'+esc(i.amount??'')+'" placeholder="Ukendt"></label><label>Enhed<select name="ingredient-unit">'+['g','ml','stk'].map(u=>option(u,u,i.unit===u)).join('')+'</select></label></div><button type="button" class="secondary" data-recipe-intent="remove-ingredient" data-row="'+n+'">Fjern ingrediens</button></fieldset>';
 return '<section class="stack" data-recipe-editor><h2>'+(editing?'Ret opskrift':'Opret opskrift')+'</h2><p>Gem først, når ingredienserne er afklaret. En kladde ændrer ikke lager eller madplan.</p>'+errors.map(e=>'<p class="notice error" role="alert">'+esc(e)+'</p>').join('')+'<form id="private-recipe-editor" class="stack"><label>Navn<input name="name" required maxlength="160" value="'+esc(draft.name)+'"></label><label>Standardportioner<input name="basePortions" type="number" min="1" max="20" required value="'+esc(draft.basePortions)+'"></label><h3>Ingredienser</h3>'+draft.ingredients.map(row).join('')+'<button type="button" class="secondary" data-recipe-intent="add-ingredient">Tilføj ingrediens</button><label>Sådan gør du<textarea name="steps" rows="6" required placeholder="Ét trin pr. linje">'+esc(draft.steps.join('\n'))+'</textarea></label><details><summary>Valgfrie oplysninger</summary><label>Køkken<input name="cuisine" maxlength="100" value="'+esc(draft.cuisine)+'"></label><fieldset><legend>Typiske årstider</legend>'+Object.entries(seasonLabels).map(([id,label])=>'<label class="check"><input type="checkbox" name="seasons" value="'+id+'"'+(draft.seasons?.includes(id)?' checked':'')+'> '+label+'</label>').join('')+'<small>Helår vælges alene. Ingen mærker er også fint.</small></fieldset><label>Udstyr (adskilt med komma)<input name="equipment" value="'+esc((draft.equipment??[]).join(', '))+'"></label><div class="row">'+[['activeMinutes','Aktiv tid'],['elapsedMinutes','Samlet tid'],['leadMinutes','Forberedelse før start']].map(([k,l])=>'<label>'+l+' (min.)<input type="number" min="0" max="10080" name="'+k+'" value="'+esc(draft[k]??'')+'"></label>').join('')+'</div></details><button name="intent" value="preview">Kontrollér opskrift</button></form></section>';
}
export function renderRecipeImport(input=''){
 return '<section class="stack" data-recipe-import><h2>Indsæt opskrifter fra ChatGPT</h2><p>Indsæt en struktureret kladde. Du får en forhåndsvisning, før noget gemmes.</p><form id="private-recipe-import" class="stack"><label>Opskriftskladde (JSON)<textarea name="recipeJson" rows="6" maxlength="200000" required>'+esc(input)+'</textarea></label><button>Forhåndsvis</button></form></section>';
}
function issueLabel(s){if(s==='duplicate-name')return 'Navnet findes allerede i kogebogen eller i importen.';const [k,i]=String(s).split(':');return (k==='unmatched-ingredient'?'Råvare mangler katalogmatch':k==='unknown-amount'?'Mængde mangler':'Afklaring kræves')+' (ingrediens '+(Number(i)+1)+').';}
export function renderRecipeDraftPreview(preview){
 return '<section data-recipe-preview class="stack"><h3>Kontrollér før du gemmer</h3>'+preview.drafts.map(d=>'<article class="panel"><h3>'+esc(d.name)+'</h3><p>'+esc(d.basePortions)+' portioner · '+esc(d.cuisine??'Køkken ikke angivet')+'</p><ul>'+d.ingredients.map(i=>'<li>'+esc(i.amount===null?'Ukendt mængde':i.amount+' '+i.unit)+' · '+esc(i.name)+' · '+esc(i.form??'form ukendt')+'</li>').join('')+'</ul><ol>'+d.steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>'+d.issues.map(i=>'<p class="notice error">'+esc(issueLabel(i))+'</p>').join('')+'</article>').join('')+'<p>Opskrifterne afventer fælles godkendelse og teknisk vurdering. Gem ændrer ikke lager, historik eller eksisterende plan.</p><div class="row"><button type="button" data-recipe-intent="save-preview"'+(preview.canSave?'':' disabled')+'>Gem opskrift'+(preview.drafts.length===1?'':'er')+'</button><button type="button" class="secondary" data-recipe-intent="edit-preview">Ret kladden</button></div></section>';
}
export function renderRecipeApproval({id,approvals,technicalEligible,archived=false}){
 const status=approvalStatus(approvals,id);
 const eligible=technicalEligible===true&&status==='approved'&&!archived;
 return '<section class="panel stack" data-recipe-approval><h3>Vores kogebog</h3><p>'+ (archived?'Arkiveret – ikke med i nye forslag.':technicalEligible!==true?'Teknisk afventer – jeres valg frigiver ikke retten.':eligible?'Godkendt til nye forslag, når de øvrige krav er opfyldt.':'Ikke valgt til automatiske forslag endnu.')+'</p><form id="private-recipe-approval" class="row"><input type="hidden" name="recipeId" value="'+esc(id)+'"><label>Fælles valg<select name="approval">'+[['pending','Afventer'],['approved','Godkend'],['rejected','Fravælg']].map(([v,l])=>option(v,l,status===v)).join('')+'</select></label><button>Gem valg</button></form><small>Gælder kommende forslag. Jeres eksisterende plan, lager og historik ændres ikke.</small></section>';
}
export function readRecipeApproval(data,approvals,knownIds){const id=txt(data,'recipeId'),status=txt(data,'approval');setRecipeApproval(approvals,id,status,knownIds);return {id,status};}
export function previewRecipeImport(input,catalog,existing=[]){return parseRecipeDrafts(input,catalog,existing);}
export function confirmRecipeImport(input,catalog,existing,confirmed){return prepareRecipeImport(input,catalog,existing,confirmed);}
