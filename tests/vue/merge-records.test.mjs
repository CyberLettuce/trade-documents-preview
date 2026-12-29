import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeRecords} from '../../vue/merge-records.js';

test('different tabs can save unrelated applications without losing changes',()=>{
  const a={id:'a',value:1}, b={id:'b',value:1}, c={id:'c'};
  const ours={...a,value:2}, theirs={...b,value:2};
  assert.deepEqual(mergeRecords([a,b],[ours,b],[a,theirs,c],'a'),[ours,theirs,c]);
  assert.deepEqual(mergeRecords([a,b],[a,b],[a],'a'),[a]);
  assert.equal(mergeRecords([a,b],[a],[a,theirs],'a'),null);
});

test('a changed or removed open record requires an explicit choice',()=>{
  const a={id:'a',owner:''}, changed={...a,owner:'Officer'};
  assert.equal(mergeRecords([a],[a],[changed],'a'),null);
  assert.equal(mergeRecords([a],[a],[],'a'),null);
  assert.equal(mergeRecords([a],[{...a,status:'Approved'}],[changed]),null);
});
