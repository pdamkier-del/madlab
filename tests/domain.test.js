import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,parseBackup} from '../src/storage.js';
import {recipes} from '../src/data.js';
import {basketLots,cash,dish,plan,take,validatePlan} from '../src/domain.js';
const start='2026-12-02';
const lot = (id,item,quantity,extra={}) => ({id,item,quantity,zone:'køl',acquired:start,useBy:'',...extra});

test('directional substitutions alter amounts and steps and preserve the template',()=>{
  const base=dish('rigatoni',4);
  const adapted=dish('rigatoni',4,'tomat');
  assert.equal(base.need.tomat,500);
  assert.equal(adapted.need.passata,400);
  assert.equal(adapted.need.tomat,undefined);
  assert.match(adapted.steps[0],/simre/);
  assert.throws(()=>dish('rigatoni',2,'kikaert'));
});

test('FEFO conserves stock and excludes expired, future and frozen lots',()=>{
  const lots=[lot('late','tomat',20),lot('early','tomat',10,{useBy:start}),
    lot('old','tomat',100,{useBy:'2026-12-01'}),lot('frozen','tomat',100,{zone:'frys'}),
    lot('future','tomat',100,{acquired:'2026-12-03'})];
  const result=take(lots,{tomat:25},start);
  assert.deepEqual(result.allocations.map(({lot,quantity})=>[lot,quantity]),[['early',10],['late',15]]);
  assert.equal(result.lots.find(entry=>entry.id==='late').quantity,5);
  assert.equal(lots[0].quantity,20);
  assert.deepEqual(take(lots,{tomat:40},start).missing,{tomat:10});
});

test('simulator enforces capacity, use-by and staple reservation',()=>{
  const state={...blank(),capacity:{køl:1},lots:[lot('t','tomat',200,{litresPerUnit:.006})]};
  assert.match(validatePlan(state,[],[],start).reason,/Kapaciteten/);
  delete state.capacity.køl;
  state.lots[0].useBy=start;
  state.staples.tomat=10;
  assert.match(validatePlan(state,[],[],start).reason,/reserveres/);
  state.lots[0].useBy='';
  const result=validatePlan(state,[{id:'a',need:{tomat:200},date:start}],[],start);
  assert.equal(result.ok,false);
  assert.equal(validatePlan(state,[{id:'a',need:{tomat:190},date:start}],[],start).ok,true);
});

test('same basket supplies genuinely different menus, with every purchase in whole packs',()=>{
  const state=blank();
  const options=plan(state,{count:3,portions:2,start,same:true});
  assert.equal(options.length,2);
  assert.notDeepEqual(options[0].meals.map(meal=>meal.id).sort(),options[1].meals.map(meal=>meal.id).sort());
  assert.deepEqual(options[0].basket,options[1].basket);
  assert.ok(options[0].basket.every(line=>Number.isInteger(line.count)));
  assert.equal(basketLots(options[0].basket,start)[0].quantity,options[0].basket[0].pack*options[0].basket[0].count);
  assert.ok(options.every(result=>validatePlan(state,result.meals,result.basket,start).ok));
  assert.deepEqual(plan(state,{count:3,portions:2,start,same:true,budget:0}),[]);
});

test('single-meal optimum agrees with an independent brute-force pair search',async()=>{
  const {catalog}=await import('../src/data.js');
  const menus=recipes.flatMap(recipe=>['',...Object.keys(recipe.swap??{})].map(swap=>dish(recipe.id,2,swap)));
  let expected=Infinity;
  for (const a of menus) for (const b of menus) {
    if (a.id===b.id) continue;
    const cost=Object.entries(catalog).reduce((sum,[id,item])=>{const q=Math.max(a.need[id]??0,b.need[id]??0);if(!q)return sum;assert.ok(item.pack>0&&Number.isFinite(item.price),'Oracle requires known package/price for a used ingredient');return sum+Math.ceil(q/item.pack)*item.price;},0);
    expected=Math.min(expected,cost);
  }
  assert.equal(cash(plan(blank(),{count:1,portions:2,start,same:true})[0].basket),expected);
});

test('locked dishes preserve variant, portions and date while avoiding days away',()=>{
  const locked={id:'rigatoni',variant:'tomat',portions:4,date:'2026-12-04'};
  const options=plan(blank(),{count:2,portions:2,start,locked:[locked],away:[start]});
  assert.ok(options.length);
  for (const option of options) {
    assert.ok(option.meals.every(meal=>meal.date!==start));
    const meal=option.meals.find(entry=>entry.id==='rigatoni');
    for (const [key,value] of Object.entries(locked)) assert.equal(meal[key],value);
  }
});

test('versioned backup preserves actual data and supplies new defaults',()=>{
  const state={...blank(),lots:[lot('t','tomat',250)],notes:'privat'};
  const data=parseBackup(JSON.stringify(state));
  assert.deepEqual(data.lots,state.lots);
  assert.equal(data.notes,'privat');
  assert.deepEqual(parseBackup('{"version":1,"lots":[]}').staples,{});
  assert.throws(()=>parseBackup('{"version":2}'));
  assert.throws(()=>parseBackup(JSON.stringify({...state,lots:[lot('t','tomat',-20)]})));
});
