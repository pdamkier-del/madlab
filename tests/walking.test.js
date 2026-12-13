import test from 'node:test';
import {safeId} from '../src/contracts.js';
import assert from 'node:assert/strict';
import {emptyWalking,validateWalking,walkingRoutes,walkingRoute} from '../src/walking.js';
import {blank,parseBackup,serializeBackup} from '../src/storage.js';
import {emptyRoutines} from '../src/recurring.js';
import {applyCommand} from '../src/household.js';
import {fixture} from './fixtures/walking.js';
const cmd=(s,id,profile)=>({id,kind:'walking-set',date:'2026-12-13',expectedRevision:s.revision,payload:{profile}});
test('121 exact directed one/two-store loops match independent exhaustive permutations',()=>{for(let seed=0;seed<30;seed++){const p=fixture(),ids=p.stores.map(s=>s.id);for(const[from,row]of Object.entries(p.metres))for(const to of Object.keys(row))if((from.length*17+to.charCodeAt(0)+seed)%11===0)row[to]=null;const oracle=[];for(let mask=1;mask<(1<<ids.length);mask++){const chosen=ids.filter((_,i)=>mask&(1<<i));if(chosen.length>2)continue;for(const order of chosen.length===1?[chosen]:[chosen,[...chosen].reverse()]){const n=['home',...order,'home'],values=n.slice(1).map((to,i)=>p.metres[n[i]][to]);oracle.push([order.join(','),values.includes(null)?null:values.reduce((a,b)=>a+b,0)]);}}assert.deepEqual(walkingRoutes(p).map(r=>[r.storeIds.join(','),r.totalMetres]).sort(),oracle.sort());assert.equal(oracle.length,16);}});
test('121 unknown is not zero, no symmetry/shortest path or fictitious return leg',()=>{const p=fixture();p.metres.home.a=0;delete p.metres.a.home;p.metres.a.b=1;p.metres.b.home=2;const one=walkingRoute(p,['a']);assert.equal(one.totalMetres,null);assert.equal(one.knownMetres,0);assert.deepEqual(one.missingEdges,[{from:'a',to:'home'}]);const two=walkingRoute(p,['a','b']);assert.equal(two.totalMetres,3);assert.notEqual(walkingRoute(p,['b','a']).totalMetres,3);p.verifiedOn=null;assert.equal(walkingRoute(p,['a','b']).status,'unverified');assert.throws(()=>walkingRoute(p,['a','b','c']));assert.throws(()=>walkingRoute(p,['a','a']));});
test('121 strict bounded versioned schema rejects malformed, foreign and prototype edges',()=>{for(const mutate of[p=>p.mode='driving',p=>p.version=2,p=>p.stores.push({...p.stores[0]}),p=>p.stores[0].id='home',p=>p.stores[0].id='__proto__',p=>p.metres.unknown={},p=>p.metres.home.unknown=2,p=>p.metres.home.home=0,p=>p.metres.home.a=-1,p=>p.metres.home.a=NaN,p=>p.metres.home.a='12',p=>p.metres.home.a=.5,p=>p.metres.home.a=10000001,p=>p.source='',p=>p.verifiedOn='2026-02-30',p=>p.home.lat=1]){const p=fixture();mutate(p);assert.throws(()=>validateWalking(p));}assert.throws(()=>validateWalking(JSON.parse('{"version":1,"mode":"walking","home":{"label":"Home","address":""},"stores":[],"metres":{"__proto__":{}},"source":"","verifiedOn":null}')));});
test('121 settings use revision/idempotency and preserve stock, plan, anchor and complete backup',()=>{const s0=blank();s0.routines={...emptyRoutines(),anchor:'2026-12-01'};const c=cmd(s0,'walking-save',fixture()),s=applyCommand(s0,c);assert.equal(s0.walking,undefined);assert.equal(s.routines.anchor,'2026-12-01');assert.equal(s.revision,1);for(const key of['lots','plan','shopping','history','staples'])assert.deepEqual(s[key],s0[key]);assert.deepEqual(applyCommand(s,c),s);assert.throws(()=>applyCommand(s,{...c,payload:{profile:emptyWalking()}}));assert.throws(()=>applyCommand(s,cmd(s0,'stale',emptyWalking())));assert.deepEqual(parseBackup(serializeBackup(s)),s);const bad=structuredClone(s);bad.walking.metres.home.a='100';assert.throws(()=>parseBackup(JSON.stringify(bad)));const cleared=applyCommand(s,cmd(s,'clear',null));assert.equal(cleared.walking,undefined);assert.equal(cleared.receipts.length,2);assert.deepEqual(parseBackup(serializeBackup(cleared)),cleared);});

test('121 prototype-named stores use own rows and edges only across backup/import',()=>{
 for(const id of Object.getOwnPropertyNames(Object.prototype).filter(id=>safeId(id,80))){
  const p=emptyWalking();p.stores=[{id,label:'Synthetic',chain:'',address:''}];
  for(const rows of [{},{home:{},[id]:{home:100}},{home:{[id]:null},[id]:{home:100}},{home:{[id]:0},[id]:{home:100}},{home:{[id]:20},[id]:{home:100}}]){
   p.metres=rows;validateWalking(p);const expected=Object.hasOwn(rows,'home')&&Object.hasOwn(rows.home,id)&&rows.home[id]!==null?rows.home[id]+100:null;
   const route=walkingRoute(p,[id]);assert.equal(route.totalMetres,expected);assert.equal(typeof route.knownMetres,'number');assert.equal(route.status,expected===null?'incomplete':'unverified');
   const s=applyCommand(blank(),cmd(blank(),'prototype-'+id,p));assert.deepEqual(parseBackup(serializeBackup(s)).walking,p);
  }
  p.metres={home:{[id]:20}};assert.equal(walkingRoute(p,[id]).totalMetres,null);
 }
});
