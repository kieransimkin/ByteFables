// Check the stored arithmetic separately from native encode/decode.
import assert from 'node:assert/strict';
import {summarizeMapping} from './encoding-stability.mjs';
import {mappingFitness} from './mapping-fitness.mjs';
export function verifyOperatorMapping(mapping,count){
 assert.ok(Number.isInteger(count)&&count>0);
 assert.equal(mapping.observations.length,2*count);
 const byWidth={};
 for(const [j,w] of [32,33].entries()){
  const rows=mapping.observations.slice(j*count,(j+1)*count);
  for(const [i,o] of rows.entries()){
   assert.equal(o.bytes,w);assert.equal(o.index,i);
   assert.equal(typeof o.exact,'boolean');
   assert.equal(o.referenceTokens,w===32?23:24);assert.equal(o.candidateTokens,o.referenceTokens);
   assert.ok(Number.isInteger(o.tokenDistance)&&o.tokenDistance>=0&&o.tokenDistance<=o.referenceTokens);
   assert.equal(o.normalizedDistance,o.tokenDistance/o.referenceTokens);
   if(o.exact)assert.equal(o.tokenDistance,0);
  }
  byWidth[w]=summarizeMapping(rows);
 }
 assert.deepEqual(mapping.byWidth,byWidth);
 return mappingFitness(mapping);
}
