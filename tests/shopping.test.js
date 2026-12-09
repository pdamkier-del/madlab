import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,parseBackup} from '../src/storage.js';
import {availableLots,confirmLotQuantity,stockStatuses,setStockStatus,setManual,shoppingRows,checkShopping,confirmPurchases,replanShopping,removeShopping} from '../src/shopping.js';
const command=(id,item,quantity)=>({id,date:'2026-12-08',lines:[{item,quantity,zone:'skab',price:null}]});

test('all four statuses are explicit; only depleted requests replenishment and status does not invent precise stock',()=>{
  for (const status of stockStatuses) {
    const state=setStockStatus(blank(),'pasta',status);
    assert.equal(shoppingRows(state).length,status==='Løbet tør'?1:0);
    assert.deepEqual(state.lots,[]);
  }
  let state=setStockStatus(blank(),'pasta','Løbet tør');
  state=setStockStatus(state,'pasta','Løbet tør');
  assert.equal(shoppingRows(state).length,1);
  assert.equal(shoppingRows(state)[0].quantity,null);
  assert.equal(shoppingRows(removeShopping(state,'pasta')).length,0);
});
test('manual, depleted and plan demand deduplicate; override is a total, not a second summed requirement',()=>{
  const state=setManual(setStockStatus({...blank(),plan:{id:'fixture',start:'2026-12-09',meals:[],locked:[],basket:[{item:'pasta',pack:500,count:2,price:17,store:'A'}]}},'pasta','Løbet tør'),'pasta',750,'Fuldkorn','B');
  const [row]=shoppingRows(state);
  assert.equal(row.calculated,1000);assert.equal(row.quantity,750);assert.equal(row.store,'B');
  assert.deepEqual(row.reasons,['Madplan','Løbet tør','Manuelt']);
  const replanned=replanShopping({...state,plan:{id:'fixture',start:'2026-12-09',meals:[],locked:[],basket:[]}});
  assert.equal(shoppingRows(replanned)[0].note,'Fuldkorn');assert.equal(shoppingRows(replanned)[0].quantity,750);
});
test('checkoff is not a purchase; partial purchase leaves remainder; retry changes stock once',()=>{
  let state=setManual(blank(),'pasta',500,'Uden æg');
  state=checkShopping(state,'pasta',true);assert.equal(state.lots.length,0);
  const c=command('receipt-1','pasta',200);state=confirmPurchases(state,c);
  assert.equal(state.lots[0].quantity,200);assert.equal(shoppingRows(state)[0].quantity,300);
  assert.strictEqual(confirmPurchases(state,c),state);
  assert.throws(()=>confirmPurchases(state,command('receipt-1','pasta',250)),/andet indhold/);
  state=replanShopping(state);assert.equal(shoppingRows(state)[0].quantity,300);
  state=confirmPurchases(state,command('receipt-2','pasta',300));assert.equal(shoppingRows(state).length,0);
  assert.equal(shoppingRows(replanShopping(state)).length,0);
  assert.equal(state.lots.reduce((sum,l)=>sum+l.quantity,0),500);
});
test('planned partial purchase and depleted request resolve together; rejected purchase is atomic',()=>{
  const initial=setStockStatus({...blank(),plan:{id:'fixture',start:'2026-12-09',meals:[],locked:[],basket:[{item:'pasta',pack:500,count:1,price:17,store:'A'}]}},'pasta','Løbet tør');
  assert.throws(()=>confirmPurchases(initial,command('bad','pasta',600)));assert.equal(initial.lots.length,0);
  const partial=confirmPurchases(initial,command('part','pasta',100));assert.equal(shoppingRows(partial)[0].quantity,400);
  const done=confirmPurchases(partial,command('done','pasta',400));assert.equal(shoppingRows(done).length,0);
  // A new plan is calculated from actual stock rather than reusing the old basket.
  assert.equal(shoppingRows(replanShopping({...done,plan:{id:'fixture',start:'2026-12-09',meals:[],locked:[],basket:[]}})).length,0);
});
test('unknown amount is resolved only by explicit purchase; custom nonfood works',()=>{
  const state={...blank(),custom:{soap:{name:'Håndsæbe',unit:'stk'}}};
  const requested=setManual(state,'soap',null);
  const done=confirmPurchases(requested,command('soap-buy','soap',2));
  assert.equal(shoppingRows(done).length,0);assert.equal(done.lots[0].item,'soap');
});
test('depleted and absent flags exclude stale lots from planning without deleting the original record',()=>{
  const state={...blank(),lots:[{id:'p',item:'pasta',quantity:500}]};
  const flagged=setStockStatus(state,'pasta','Løbet tør');
  assert.deepEqual(availableLots(flagged),[]);assert.equal(flagged.lots[0].quantity,500);
  assert.equal(availableLots(setStockStatus(flagged,'pasta','På lager')).length,0);
  assert.equal(availableLots(confirmLotQuantity(flagged,'p')).length,1);
});
test('review R1: buying after depleted stock never reactivates old unconfirmed lots',()=>{
  const initial={...blank(),lots:[{id:'old',item:'pasta',quantity:500,zone:'skab',acquired:'2026-12-08',useBy:''}]};
  const depleted=setStockStatus(initial,'pasta','Løbet tør');
  const manual=setManual(depleted,'pasta',200);
  const bought=confirmPurchases(manual,command('new-buy','pasta',100));
  assert.equal(availableLots(bought).reduce((sum,l)=>sum+l.quantity,0),100);
  assert.equal(bought.lots.find(l=>l.id==='old').quantity,500);
  assert.equal(availableLots(setStockStatus(bought,'pasta','På lager')).length,1);
  const corrected=confirmLotQuantity({...bought,lots:bought.lots.map(l=>l.id==='old'?{...l,quantity:50}:l)},'old');
  assert.equal(availableLots(corrected).reduce((sum,l)=>sum+l.quantity,0),150);
  assert.equal(shoppingRows(bought)[0].quantity,100);
  const legacy={...depleted,shopping:{...depleted.shopping}};delete legacy.shopping.unconfirmedLots;
  assert.deepEqual(parseBackup(JSON.stringify(legacy)).shopping.unconfirmedLots,['old']);
});
test('review R2: dismissed replenishment and unknown-amount purchase cannot hide a new plan requirement',()=>{
  for (const original of [removeShopping(setStockStatus(blank(),'salt','Løbet tør'),'salt'),
    confirmPurchases(setManual(blank(),'salt',null),command('unknown-salt','salt',10))]) {
    const planned=replanShopping({...original,plan:{id:'fixture',start:'2026-12-09',meals:[],locked:[],basket:[{item:'salt',pack:20,count:1,price:1,store:'A'}]}});
    assert.equal(shoppingRows(planned).length,1);assert.equal(shoppingRows(planned)[0].quantity,20);
    assert.deepEqual(shoppingRows(planned)[0].reasons,['Madplan']);
  }
});
test('review R3: lower manual override leaves unmet calculated demand visible after purchase and replan',()=>{
  const initial=setManual({...blank(),plan:{id:'fixture',start:'2026-12-09',meals:[],locked:[],basket:[{item:'pasta',pack:500,count:1,price:17,store:'A'}]}},'pasta',200);
  const bought=confirmPurchases(initial,command('short','pasta',200));
  assert.equal(bought.plan.basket[0].pack,500);
  assert.equal(bought.purchased,false);assert.equal(shoppingRows(bought)[0].quantity,300);
  const planned=replanShopping({...bought,plan:{id:'fixture',start:'2026-12-09',meals:[],locked:[],basket:[{item:'pasta',pack:300,count:1,price:10,store:'A'}]}});
  assert.equal(shoppingRows(planned)[0].quantity,300);
});
test('new shopping data survives backup, old v1 receives empty defaults; malformed values are rejected',()=>{
  const old=blank();delete old.shopping;assert.deepEqual(parseBackup(JSON.stringify(old)).shopping,blank().shopping);
  const state=setManual(setStockStatus(blank(),'salt','Snart tom'),'salt',10,'Fin');
  const restored=parseBackup(JSON.stringify(state));assert.deepEqual(restored.shopping,state.shopping);
  for (const quantity of [-1,0,Infinity,NaN]) assert.throws(()=>setManual(blank(),'salt',quantity));
  assert.throws(()=>setStockStatus(blank(),'__proto__','Løbet tør'));
  assert.throws(()=>parseBackup(JSON.stringify({...state,shopping:{...state.shopping,statuses:{salt:'ukendt'}}})));
  assert.throws(()=>parseBackup(JSON.stringify({...state,shopping:{...state.shopping,manual:{salt:{quantity:1,note:3,store:''}}}})));
});
test('final review: note edits keep previous purchase credit against a plan',()=>{
  const state={...blank(),plan:{id:'fixture',start:'2026-12-09',meals:[],locked:[],basket:[{item:'pasta',pack:500,count:1,price:17,store:'A'}]}};
  const partial=confirmPurchases(state,command('first','pasta',200));
  const edited=setManual(partial,'pasta',300,'Kun ny note');
  assert.equal(edited.shopping.fulfilled.pasta,200);
  assert.equal(shoppingRows(edited)[0].quantity,300);
  const restored=parseBackup(JSON.stringify(edited));
  assert.equal(restored.shopping.manual.pasta.fulfilledBaseline,200);
  const done=confirmPurchases(edited,command('second','pasta',300));
  assert.equal(done.shopping.fulfilled.pasta,500);assert.deepEqual(shoppingRows(done),[]);
  assert.equal(done.lots.reduce((sum,l)=>sum+l.quantity,0),500);
});
test('final review: removal and replanning after partial purchase preserve correct independent remainders',()=>{
  const state={...blank(),plan:{id:'fixture',start:'2026-12-09',meals:[],locked:[],basket:[{item:'pasta',pack:500,count:1,price:17,store:'A'}]}};
  const partial=confirmPurchases(state,command('first','pasta',200));
  const edited=setManual(partial,'pasta',300,'Behold');
  assert.equal(shoppingRows(removeShopping(edited,'pasta'))[0].quantity,300);
  const replanned=replanShopping({...edited,plan:{id:'fixture',start:'2026-12-09',meals:[],locked:[],basket:[{item:'pasta',pack:300,count:1,price:10,store:'A'}]}});
  assert.equal(shoppingRows(replanned)[0].quantity,300);
  assert.equal(shoppingRows(replanned)[0].note,'Behold');
  assert.equal(replanned.shopping.manual.pasta.fulfilledBaseline,0);
  assert.deepEqual(shoppingRows(confirmPurchases(replanned,command('rest','pasta',300))),[]);
});
