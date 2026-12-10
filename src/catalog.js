import {catalogCategories} from './catalog-data.js';
export {catalogCategories};
export const normalizeSearch=value=>String(value??'').toLocaleLowerCase('da').replace(/æ/g,'ae').replace(/ø/g,'oe').replace(/å/g,'aa').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
export function searchCatalog(products,query='',{category='',customIds=[],limit=30}={}){
 const custom=new Set(customIds),terms=normalizeSearch(query).split(' ').filter(Boolean);
 return Object.entries(products).filter(([id,p])=>!category||(category==='egne'?custom.has(id):!custom.has(id)&&p.category===category)).map(([id,p])=>{
  const fields=[p.name,...(Array.isArray(p.aliases)?p.aliases:[])].map(normalizeSearch),text=fields.join(' ');const match=terms.every(term=>text.includes(term));
  const q=normalizeSearch(query),score=fields.some(f=>f===q)?0:fields.some(f=>f.startsWith(q))?1:2;return{id,...p,match,score};
 }).filter(p=>p.match).sort((a,b)=>a.score-b.score||a.name.localeCompare(b.name,'da')||a.id.localeCompare(b.id)).slice(0,Math.max(1,Math.min(limit,100)));
}
export function suggestedCatalog(products,{legacyIds,customIds=[],usedIds=[],selected=''}={}){
 const ids=[...new Set([selected,...legacyIds,...customIds.slice(-10),...usedIds.slice(-10)])].filter(id=>id&&Object.hasOwn(products,id));
 return ids.map(id=>({id,...products[id]})).sort((a,b)=>a.name.localeCompare(b.name,'da'));
}

export const matchesCatalog=(p,query)=>{const text=normalizeSearch([p.name,...(Array.isArray(p.aliases)?p.aliases:[])].join(' '));return normalizeSearch(query).split(' ').filter(Boolean).every(term=>text.includes(term));};
