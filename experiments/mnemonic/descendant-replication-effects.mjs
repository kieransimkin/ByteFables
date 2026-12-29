// Descriptive seed-level replication summaries; no selection or significance claim.
import assert from 'node:assert/strict';
export function pairedEffects(values,epsilon=1e-12){
 assert.ok(Number.isFinite(epsilon)&&epsilon>=0);
 assert.ok(values.every(v=>v===null||(Number.isFinite(v)&&v>=-1&&v<=1)));
 const valid=values.filter(v=>v!==null),sorted=[...valid].sort((a,b)=>a-b),n=valid.length;
 return {eligible:n,missing:values.length-n,improved:valid.filter(v=>v < -epsilon).length,unchanged:valid.filter(v=>Math.abs(v)<=epsilon).length,worsened:valid.filter(v=>v>epsilon).length,mean:n?valid.reduce((s,v)=>s+v,0)/n:null,median:n?(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2:null,min:n?sorted[0]:null,max:n?sorted.at(-1):null};
}
