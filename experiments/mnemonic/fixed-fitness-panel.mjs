// Fixed-panel descriptive comparisons. No model selection or inference.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const METRICS=Object.freeze(['coherent','recallDistinctiveness','semanticDistinctiveness']);
export function panelFixtures(count=32){
 assert.ok(Number.isInteger(count)&&count>=1&&count<=64);
 return [32,33].flatMap(bytes=>Array.from({length:count},(_,index)=>{
  const domain='BFL-glimmerfable-fixed-panel/1:'+bytes+':'+index;
  return {bytes,index,payload:(hash(domain)+hash(domain+':extra')).slice(0,bytes*2)};
 }));
}
export function pairedSummary(reference,candidate){
 assert.ok(reference.length>0&&reference.length===candidate.length);
 const result={};
 for(const bytes of [32,33]){
  const indexes=reference.map((r,i)=>r.bytes===bytes?i:-1).filter(i=>i>=0);
  assert.ok(indexes.length);
  result[bytes]=Object.fromEntries(METRICS.map(k=>{
   let sum=0,base=0,other=0,improved=0,worse=0,tied=0;
   for(const i of indexes){
    const a=reference[i],b=candidate[i];assert.equal(a.fixture,b.fixture);assert.equal(a.bytes,b.bytes);
    for(const v of [a[k],b[k]])assert.ok(Number.isFinite(v)&&v>=0&&v<=1);
    const d=b[k]-a[k];base+=a[k];other+=b[k];sum+=d;
    if(d>1e-12)improved++;else if(d< -1e-12)worse++;else tied++;
   }
   return [k,{n:indexes.length,referenceMean:base/indexes.length,candidateMean:other/indexes.length,meanDelta:sum/indexes.length,improved,worse,tied}];
  }));
 }
 return result;
}
