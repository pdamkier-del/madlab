import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStock,prepareStock,submitStock} from '../src/start-stock.js';
import {blank} from '../src/storage.js';
import {applyCommand} from '../src/household.js';
import {catalog} from '../src/data.js';
import {take} from '../src/domain.js';
const date='2026-12-01',row={item:'ing-gulerod',quantity:'2,5',unit:'g',zone:'køl',acquired:'',useBy:'',bestBefore:''};
const prepare=(rows,s=blank())=>prepareStock(rows,s,catalog,date);
test('preserve blanks and reject incomplete, duplicate, existing or invalid input',()=>{
 assert.deepEqual(parseStock('A\t\tB\r\nC'),[['A','','B'],['C']]);
 for(const x of ['','\t2','a\t'.repeat(8)])assert.throws(()=>parseStock(x));
 for(const patch of [{item:''},{quantity:''},{quantity:'0'},{unit:'kg'},{zone:''},{useBy:'2025-02-29'},{acquired:'2027-01-01'}])
  assert.throws(()=>prepare([{...row,...patch}]));
 assert.throws(()=>prepare([row,row]));
 assert.throws(()=>prepare([row],applyCommand(blank(),prepare([row])[0])));
});
test('planner consumes explicit quantities only after review',()=>{
 for(const checked of [true,false]){
  const state=applyCommand(blank(),prepare([{...row,checked}])[0]);
  assert.equal(take(state.lots,{[row.item]:3},date).missing[row.item],checked?.5:3);
  assert.equal(state.lots[0].useBy,'');
 }
});
test('retry same command after lost acknowledgement, stop on foreign revision',async()=>{
 const batch={commands:prepare([row,{item:'ing-radise'},{item:'ing-pastinak'}]),done:0};
 let state=blank();
 const send=c=>{state=applyCommand(state,c);};
 await assert.rejects(submitStock(batch,c=>{send(c);if(batch.done===1)throw Error('lost');},()=>{}));
 assert.equal(batch.done,1);
 await submitStock(batch,send,()=>{});
 assert.equal(state.revision,3);assert.equal(state.lots.length,1);
 assert.equal(state.shopping.statuses['ing-radise'],'På lager');
 await assert.rejects(submitStock({commands:prepare([row]),done:0},send,()=>{}));
 assert.equal(state.revision,3);
});
