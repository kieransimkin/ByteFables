// Verify stored long-width mapping observations without rerunning the codec.
import assert from 'node:assert/strict';
import {summarizeMapping} from './encoding-stability.mjs';
import {WIDTHS,CAPS} from './native-long-width.mjs';
export function verifyLongMapping(mapping,count){
 assert.ok(Number.isInteger(count)&&count>0);
 assert.ok(Array.isArray(mapping.observations));assert.equal(mapping.observations.length,WIDTHS.length*count);
 const byWidth={};
 for(const [j,w] of WIDTHS.entries()){
  const rows=mapping.observations.slice(j*count,(j+1)*count);
  for(const [i,o] of rows.entries()){
   assert.equal(o.bytes,w);assert.equal(o.index,i);
   assert.equal(typeof o.exact,'boolean');
   assert.equal(o.referenceTokens,CAPS[w]);assert.equal(o.candidateTokens,CAPS[w]);
   assert.ok(Number.isInteger(o.tokenDistance)&&o.tokenDistance>=0&&o.tokenDistance<=CAPS[w]);
   assert.equal(o.normalizedDistance,o.tokenDistance/CAPS[w]);
   if(o.exact)assert.equal(o.tokenDistance,0);
  }
  byWidth[w]=summarizeMapping(rows);
 }
 assert.deepEqual(mapping.byWidth,byWidth);
 return byWidth;
}
