// A retained baseline is a real exact-match outcome, never a missing record.
import assert from 'node:assert/strict';
import {verifyOperatorMapping} from './verify-operator-mapping.mjs';
export function verifyReferenceMapping(mapping,count){
 const fitness=verifyOperatorMapping(mapping,count);
 for(const o of mapping.observations){assert.equal(o.exact,true);assert.equal(o.tokenDistance,0);assert.equal(o.normalizedDistance,0);}
 assert.deepEqual(fitness,{byWidth:{32:1,33:1},worstWidth:1});
 return fitness;
}
