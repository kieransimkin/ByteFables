import test from 'node:test';
import assert from 'node:assert/strict';
import {readiness} from '../experiments/mnemonic/glimmerfable-palette-readiness.mjs';
const arm=mode=>({mode,allowed:['drum','then'],rejected:{bell:{reason:'sense',with:'drum'},unknown:{reason:'missing-evidence',with:null}}});
const doc=()=>({schema:'BFL-distinct-palette/1',sensePolicy:'all-attested',inputWords:4,arms:[arm('exact'),arm('near-phone')]});
test('readiness reports both policies, reasons, connective survival and necessary bounds',()=>{
 const result=readiness(doc());
 assert.equal(result.length,2);
 assert.deepEqual(result[0].reasons,{sense:1,'missing-evidence':1});
 assert.deepEqual(result[0].connectives,['then']);
 assert.equal(result[0].bounds[0].targetNotRuledOut,false);
});
test('readiness refuses missing screening receipts and inconsistent accounting',()=>{
 const wrong=doc();wrong.sensePolicy='primary';assert.throws(()=>readiness(wrong));
 const duplicate=doc();duplicate.arms[1].mode='exact';assert.throws(()=>readiness(duplicate));
 const bad=doc();bad.arms[0].rejected.bell.with='unknown';assert.throws(()=>readiness(bad));
 const count=doc();count.inputWords=3;assert.throws(()=>readiness(count));
});
