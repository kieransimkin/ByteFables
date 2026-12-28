// Selection-only mapping score. Every candidate uses the same native baseline.
import assert from 'node:assert/strict';
import {compareEncodings,summarizeMapping} from './encoding-stability.mjs';
export function mappingObservations(fixtures,reference,candidate){
 assert.ok(fixtures.length>0&&fixtures.length===reference.length&&fixtures.length===candidate.length);
 const next={32:0,33:0},seen=new Set();
 const observations=fixtures.map((payload,i)=>{
  assert.match(payload,/^(?:[a-f0-9]{64}|[a-f0-9]{66})$/);
  assert.ok(!seen.has(payload));seen.add(payload);
  const bytes=payload.length/2;
  return {bytes,index:next[bytes]++,...compareEncodings(reference[i],candidate[i])};
 });
 assert.ok(next[32]>0&&next[32]===next[33]);
 return {observations,byWidth:Object.fromEntries([32,33].map(w=>[w,summarizeMapping(observations.filter(r=>r.bytes===w))]))};
}
export function mappingFitness(mapping){
 const byWidth=Object.fromEntries([32,33].map(w=>{
  const d=mapping.byWidth[w];assert.ok(d.n>0&&Number.isFinite(d.meanNormalizedDistance)&&d.meanNormalizedDistance>=0&&d.meanNormalizedDistance<=1);
  return [w,1-d.meanNormalizedDistance];
 }));
 // Maximize the preservation of tokens at the worse-performing width.
 // A retained incumbent is exactly 1; no artificial novelty bonus.
 return {byWidth,worstWidth:Math.min(byWidth[32],byWidth[33])};
}
