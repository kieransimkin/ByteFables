import test from 'node:test';
import assert from 'node:assert/strict';
import {pairedEffects} from '../experiments/mnemonic/descendant-replication-effects.mjs';
test('seed effect summaries retain zero contrasts and exclude null pairs',()=>{
 assert.deepEqual(pairedEffects([-.4,0,.2,null]),{eligible:3,missing:1,improved:1,unchanged:1,worsened:1,mean:-.2/3,median:0,min:-.4,max:.2});
 assert.deepEqual(pairedEffects([null]),{eligible:0,missing:1,improved:0,unchanged:0,worsened:0,mean:null,median:null,min:null,max:null});
 assert.equal(pairedEffects([-1e-13,1e-13]).unchanged,2);
 assert.equal(pairedEffects([-.4,-.2]).median,(-.4-.2)/2);
 assert.throws(()=>pairedEffects([NaN]));
});
