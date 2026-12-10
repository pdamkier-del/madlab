import {safeId} from '../src/contracts.js';
export const categories={korn:'Korn og brød',groent:'Grøntsager',baelgfrugt:'Bælgfrugter',frugt:'Frugt',olie:'Olier',mejeri:'Mejeri og plantedrikke',urter:'Urter',krydderi:'Krydderier',sauce:'Saucer og smagsgivere',svampe:'Svampe',noedder:'Nødder og frø',planteprotein:'Planteprotein',koed:'Kød',fisk:'Fisk',aeg:'Æg',bagning:'Bagning',drikke:'Drikke',husholdning:'Husholdning'};
const candidateFields=['id','name','category','form','unit','aliases','existing'];
const reviewFields=['id','name','category','form','unit','family','status','market','treatment','physical','basis','searchAliases','notes'];
export function parseTSV(text,review=false){
 const [header,...lines]=text.trimEnd().split(/\r?\n/);const fields=review?reviewFields:candidateFields;
 if(header!==fields.join('\t'))throw Error('Unknown catalog schema');
 const rows=lines.map(line=>{const values=line.split('\t');if(values.length!==fields.length)throw Error('Invalid column count');return Object.fromEntries(fields.map((f,i)=>[f,values[i]]));});
 if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Duplicate catalog identity');return rows;
}
const aliases=(...strings)=>[...new Set(strings.flatMap(s=>s.split('|').map(v=>v.trim()).filter(Boolean)))];
export function compileCatalog(candidates,review,legacy){
 if(candidates.length!==review.length||new Set(candidates.map(r=>r.id)).size!==candidates.length||new Set(review.map(r=>r.id)).size!==review.length)throw Error('Missing catalog review');
 const by=new Map(candidates.map(r=>[r.id,r])),rows=[],held=[],legacyMetadata={},batches=[];
 for(const r of review){const original=by.get(r.id);
  if(!original||!safeId(r.id,160)||!r.name.trim()||r.name.length>200||!Object.hasOwn(categories,r.category)||!['g','ml','stk'].includes(r.unit)||!safeId(r.family)||!['legacy_preserve','catalog_candidate','hold_clarification'].includes(r.status)||!(r.category==='husholdning'?r.market==='household':['general_unverified','specialty_unverified'].includes(r.market)))throw Error('Unreviewed or invalid identity');
  for(const field of['id','name','category','form','unit'])if(original[field]!==r[field])throw Error('Review changed original identity');
  if(!r.form||!['dry','raw','drained','unspecified','aged','fresh_unspecified','baked','strained','fermented','frozen','processed_unspecified','smoked','cured','cooked','cold_smoked','hot_smoked','pickled_or_marinated','canned','clarified','nonfood'].includes(r.treatment)||!['unspecified','liquid','paste','nonfood'].includes(r.physical)||!['mass_basis_unverified','drained_mass','volume_needs_density','gross_or_edible_unknown','count_needs_edible_mass','nonfood'].includes(r.basis)||!['true','false'].includes(original.existing))throw Error('Incomplete review axes');
  if((r.category==='husholdning')!==(r.basis==='nonfood'))throw Error('Nonfood basis mismatch');
  const old=legacy[r.id];if(!!old!==(original.existing==='true')||!!old!==(r.status==='legacy_preserve'))throw Error('Legacy identity drift');
  if(old&&(old.name!==r.name||old.unit!==r.unit||old.form!==r.form&&!(r.id==='spidskommen'&&old.form==='stødt'&&r.form==='tør')))throw Error('Legacy name/unit/form drift');
  if(r.status==='hold_clarification'){if(!r.notes)throw Error('Held identity needs reason');held.push({id:r.id,category:r.category,reason:r.notes});continue;}
  const names=aliases(original.aliases,r.searchAliases);
  if(old)legacyMetadata[r.id]={category:r.category,family:r.family,aliases:names,market:r.market,treatment:r.treatment,physical:r.id==='spidskommen'?'ground':r.physical,quantityBasis:r.basis};
  else rows.push([r.id,r.name,r.category,r.form,r.unit,r.family,r.market,r.treatment,r.physical,r.basis,names]);
 }
 if(Object.keys(legacyMetadata).length!==Object.keys(legacy).length)throw Error('Missing legacy mapping');
 for(const id of Object.keys(categories)){const approved=review.filter(r=>r.category===id&&r.status!=='hold_clarification');batches.push({id,active:approved.length,legacy:approved.filter(r=>r.status==='legacy_preserve').length,held:held.filter(r=>r.category===id).length});}
 return{rows,legacyMetadata,held,batches};
}
