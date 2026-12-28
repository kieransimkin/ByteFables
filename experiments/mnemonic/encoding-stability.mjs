// Descriptive mapping stability; no compatibility or selection claim.
import assert from 'node:assert/strict';
export function compareEncodings(reference,candidate){
 assert.ok(typeof reference==='string'&&reference.trim()&&typeof candidate==='string'&&candidate.trim());
 // Preserve case and punctuation; split only at whitespace.
 const a=reference.trim().split(/\s+/),b=candidate.trim().split(/\s+/);
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){
  const next=[i];
  for(let j=1;j<=b.length;j++)next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));
  prev=next;
 }
 const distance=prev[b.length];
 return {exact:reference===candidate,tokenDistance:distance,normalizedDistance:distance/Math.max(a.length,b.length),referenceTokens:a.length,candidateTokens:b.length};
}
export function summarizeMapping(rows){
 assert.ok(rows.length>0);
 const exact=rows.filter(r=>r.exact).length;
 return {n:rows.length,exact,changed:rows.length-exact,changedFraction:1-exact/rows.length,meanNormalizedDistance:rows.reduce((s,r)=>s+r.normalizedDistance,0)/rows.length};
}
