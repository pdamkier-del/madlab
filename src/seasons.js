// Calendar context only. Never an origin, safety, availability or optimizer rule.
export const seasonFacets = ['freshHarvest','storageAvailability','greenhouseHarvest','seasonUnclassified'];
const fresh = item => item && (item.treatment==='raw'&&item.form==='rå'||item.category==='urter'&&item.treatment==='fresh_unspecified'&&item.form==='frisk');
export function monthKey(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Ugyldig kalenderdato.');
  const parsed=new Date(date+'T12:00:00Z');
  if (!Number.isFinite(+parsed)||parsed.toISOString().slice(0,10)!==date) throw Error('Ugyldig kalenderdato.');
  return date.slice(0,7);
}
export function shiftMonth(key,delta) {
  monthKey(key+'-01');
  if (!Number.isInteger(delta)) throw Error('Ugyldigt månedsskift.');
  const n=Number(key.slice(0,4))*12+Number(key.slice(5))-1+delta;
  const year=Math.floor(n/12),month=((n%12)+12)%12+1;
  if(year<1||year>9999)throw Error('Kalendergrænse nået.');
  return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0');
}
export function validateSeasonData(data,catalog) {
  if(data.region!=='DK'||data.status!=='editorial-research-not-production'||!data.version||!Array.isArray(data.profiles))throw Error('Ugyldig sæsonudgivelse.');
  const profiles=new Set(),ids=new Set();
  for(const source of Object.values(data.sources)) {
    if(new URL(source.url).protocol!=='https:'||!source.title||!source.license)throw Error('Ugyldig sæsonkilde.');
  }
  for(const p of data.profiles) {
    if(!p.id||profiles.has(p.id)||!p.name||p.region!=='DK'||p.scope!=='gruppeestimat')throw Error('Ugyldig sæsonprofil.');
    profiles.add(p.id);
    if(p.months.length!==12||new Set(p.months.map(m=>m.month)).size!==12)throw Error('Ufuldstændig månedskalender.');
    for(const m of p.months)if(!Number.isInteger(m.month)||m.month<1||m.month>12||seasonFacets.some(f=>m[f]!==true&&m[f]!==null))throw Error('Ugyldig sæsonmåned.');
    if(!p.evidence.length||p.evidence.some(e=>!data.sources[e.sourceId]||!e.locator||!e.licenseStatus))throw Error('Manglende sæsonevidens.');
    for(const id of p.catalogIds) {
      const item=catalog[id],forms=p.formEligibility.filter(f=>f.id===id);
      if(ids.has(id)||!fresh(item)||item.kind!=='food'||!['groent','frugt','urter'].includes(item.category)||forms.length!==1||forms[0].originalForm!==item.form)throw Error('Ugyldigt eksplicit formmatch: '+id);
      ids.add(id);
    }
  }
  return {profiles:profiles.size,mapped:ids.size};
}
export function seasonFor(data,catalog,id,key,{custom=false,lot=null}={}) {
  monthKey(key+'-01');
  const item=catalog[id];
  if(custom||!fresh(item)||item.kind!=='food'||lot&&(lot.zone==='frys'||lot.phase&&!['original','raw'].includes(lot.phase)))return {status:'not-applicable',facets:[],profile:null};
  const binding=data.bindings?.[id];
  if(!binding||binding.family!==item.family||binding.form!==item.form||binding.treatment!==item.treatment)return {status:'unknown',facets:[],profile:null};
  const profile=data.profiles.find(p=>p.catalogIds.includes(id)&&p.formEligibility.some(f=>f.id===id&&f.originalForm===item.form));
  if(!profile)return {status:'unknown',facets:[],profile:null};
  const row=profile.months.find(m=>m.month===Number(key.slice(5))),facets=seasonFacets.filter(f=>row[f]===true);
  return {status:facets.length?'documented':'unknown',facets,profile};
}
