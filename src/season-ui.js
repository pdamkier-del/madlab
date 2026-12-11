import {seasonData} from './season-data.js';
import {seasonFor} from './seasons.js';
import {catalog} from './data.js';
const labels={freshHarvest:'Friskhøst',storageAvailability:'Lagervare',greenhouseHarvest:'Drivhushøst',seasonUnclassified:'Sæson · type ukendt'};
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function matchesSeason(id,key,filter,custom,lot) {
  if(!filter)return true;
  const result=seasonFor(seasonData,catalog,id,key,{custom,lot});
  return filter==='documented'?result.status==='documented':result.status!=='documented';
}
export function seasonCalendar(key) {
  const month=Number(key.slice(5));
  const groups=seasonData.profiles.filter(p=>Object.values(p.months.find(m=>m.month===month)).some(v=>v===true));
  const title=new Intl.DateTimeFormat('da-DK',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(key+'-01T12:00:00Z'));
  return `<details class="panel" id="season-calendar"><summary>Sæsonkalender · ${esc(title)}</summary>
    <p>Vejledende sæsonpotentiale i Danmark, ikke varens faktiske oprindelse. Ukendt betyder manglende dokumentation, ikke at varen er uden for sæson. Frosne og konserverede varer kan stadig bruges.</p>
    <div class="actions"><button type="button" data-action="season-prev">Forrige måned</button><button type="button" data-action="season-today">I dag</button><button type="button" data-action="season-next">Næste måned</button></div>
    <p>Kalenderen gælder den valgte måned hvert år; den er ikke en aktuel høstmelding.</p>
    <ul>${groups.map(p=>{const m=p.months.find(m=>m.month===month);return '<li><strong>'+esc(p.name)+'</strong> · '+Object.keys(labels).filter(f=>m[f]===true).map(f=>labels[f]).join(' · ')+' · gruppeestimat<details><summary>Kilder og afgrænsning</summary><p>'+esc(p.notes??'')+'</p><ul>'+p.evidence.map(e=>{const s=seasonData.sources[e.sourceId];return '<li><a href="'+esc(s.url)+'" target="_blank" rel="noreferrer noopener">'+esc(s.title)+'</a> · '+esc(e.locator)+'</li>';}).join('')+'</ul></details></li>';}).join('')}</ul>
    <p>Dyrkningsmetoden er ukendt, medmindre drivhus udtrykkeligt er angivet. Friskhøst betyder derfor ikke nødvendigvis friland. Ingen faktisk oprindelse er registreret i denne visning.</p>
    <p>Redaktionelt kildegrundlag v${esc(seasonData.version)}, gennemgået ${esc(seasonData.reviewedOn)}. Kalenderen ændrer hverken lager, madplan eller indkøb.</p></details>`;
}
