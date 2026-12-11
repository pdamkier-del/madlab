import {hasBatchRecipe} from './recipe-batch.js';
import {validatePriceHistory} from './pricing.js';
import {validateRoutines} from './recurring.js';
import {validateInventory} from './inventory.js';
import {migrate,validateContract} from './household.js';
import {catalog,recipes,catalogRelease} from './data.js';
import {zones} from './domain.js';
import {emptyShopping,validateShopping} from './shopping.js';

const key = 'madlab.household';
export const blank = () => ({version:2,revision:0,receipts:[],history:[],lots:[],events:[],staples:{},capacity:{},portions:2,offers:[],member:false,
  plan:null,cooked:[],custom:{},equipment:[],favorites:[],notes:'',checked:[],purchased:false,shopping:emptyShopping()});
const date = value => value === '' || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value);
const positive = value => Number.isFinite(value) && value > 0;
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const money = value => Number.isFinite(value) && value >= 0;
export function parseBackup(text) {
  const parsed = JSON.parse(text);
  if(parsed?.catalogRelease!==undefined&&parsed.catalogRelease!==catalogRelease)throw Error('Katalogversionen understøttes ikke. Originalfilen er bevaret.');
  const {catalogRelease:metadata,...data}=parsed??{};
  if (!record(data) || ![1,2].includes(data.version)) throw Error('Backupformatet understøttes ikke.');
  if (data.version===2 && (!Object.hasOwn(data,'revision') || !Object.hasOwn(data,'receipts') || !Object.hasOwn(data,'history'))) throw Error('Ufuldstændig version 2.');
  const state = migrate({...blank(),...data});
  if (!record(state.custom) || !Object.values(state.custom).every(item => record(item)
    && typeof item.name === 'string' && ['g','ml','stk'].includes(item.unit) && (item.food===undefined||item.food===null||typeof item.food==='boolean'))) throw Error('Ugyldige egne råvarer.');
  const known = id => Object.hasOwn(catalog,id) || Object.hasOwn(state.custom,id);
  if (!Array.isArray(state.lots) || !state.lots.every(lot => record(lot) && known(lot.item)
    && typeof lot.id === 'string' && positive(lot.quantity) && Object.hasOwn(zones,lot.zone)
    && date(lot.acquired) && date(lot.useBy) && (lot.unitPrice == null || money(lot.unitPrice))
    && (lot.litresPerUnit == null || money(lot.litresPerUnit)))
    || new Set(state.lots.map(lot => lot.id)).size !== state.lots.length) throw Error('Backup indeholder ugyldige lagerpartier.');
  if (!record(state.capacity) || !Object.entries(state.capacity).every(([zone,q]) => Object.hasOwn(zones,zone) && positive(q))
    || !record(state.staples) || !Object.entries(state.staples).every(([id,q]) => known(id) && positive(q))
    || !Number.isInteger(state.portions) || state.portions < 1 || state.portions > 20) throw Error('Ugyldige husstandsindstillinger.');
  if (!Array.isArray(state.offers) || !state.offers.every(offer => record(offer) && known(offer.item)
    && positive(offer.pack) && money(offer.price) && offer.from && offer.to && date(offer.from) && date(offer.to)
    && offer.from <= offer.to && typeof offer.store === 'string')) throw Error('Ugyldige tilbud.');
  if (!Array.isArray(state.events) || !Array.isArray(state.equipment) || !Array.isArray(state.favorites)
    || !state.favorites.every(id => hasBatchRecipe(id)) || typeof state.notes !== 'string'
    || typeof state.member !== 'boolean') throw Error('Ugyldige husstandsdata.');
  // Migrate the first shopping schema conservatively: old depleted lots need reconciliation.
  if (record(state.shopping) && !Object.hasOwn(state.shopping,'unconfirmedLots')) {
    state.shopping={...state.shopping,unconfirmedLots:state.lots.filter(lot=>
      ['Løbet tør','Ikke på lager'].includes(state.shopping.statuses?.[lot.item])).map(lot=>lot.id)};
  }
  validateRoutines(state);
  validateInventory(state);
  validateShopping(state);
  validateContract(state);
  validatePriceHistory(state,{...catalog,...state.custom});
  return state;
}
export function load() {
  try {
    const text = localStorage.getItem(key);
    if (!text) return blank();
    const validated = parseBackup(text);
    return validated;
  } catch {
    return null;
  }
}
// Web Locks serializes check-and-write across tabs. No unsafe fallback pretending
// localStorage alone is transactional. The server must implement the same contract.
export async function save(state,expectedRevision) {
  if (!globalThis.navigator?.locks) throw Error('Sikker lagring kræver en browser med Web Locks. Eksportér dine data før browserskift.');
  return navigator.locks.request(key,()=>{
    const current=localStorage.getItem(key);
    let revision=0;
    try {revision=current?parseBackup(current).revision:0;} catch(issue) {if(expectedRevision!==null)throw issue;revision=null;}
    if (revision!==expectedRevision) throw Error('Data er ændret i en anden fane. Genindlæs og kontrollér handlingen.');
    const next={...state,revision:(expectedRevision??0)+1};
    parseBackup(JSON.stringify(next));
    localStorage.setItem(key,JSON.stringify(next));
    return next;
  });
}

export const serializeBackup=state=>JSON.stringify({...state,catalogRelease});
