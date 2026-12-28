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

// Keep historical policy means and conditional summaries distinct.
// The seed remains the unit of aggregation, not the fixture or genome.
const keys=['changedFraction','meanNormalizedDistance'];
const mean=xs=>xs.reduce((sum,x)=>sum+x,0)/xs.length;
export function decomposeMapping(finalists,incumbent,width){
 assert.ok(finalists.length>0&&new Set(finalists.map(x=>x.id)).size===finalists.length);
 const newSlots=finalists.filter(f=>f.id!==incumbent);
 const summaries=xs=>xs.length?Object.fromEntries(keys.map(k=>[k,mean(xs.map(f=>{
  const v=f.byWidth[width][k];assert.ok(Number.isFinite(v)&&v>=0&&v<=1);return v;
 }))])):null;
 for(const f of finalists.filter(f=>f.id===incumbent))for(const k of keys)assert.equal(f.byWidth[width][k],0);
 const all=summaries(finalists),nonIncumbent=summaries(newSlots),share=newSlots.length/finalists.length;
 for(const k of keys)assert.ok(Math.abs(all[k]-share*(nonIncumbent?.[k]??0))<1e-12);
 // Equal fixture counts per retained slot; conditional severity is defined
 // only when at least one output actually changes.
 const changed=newSlots.flatMap(f=>f.observations.filter(r=>r.bytes===width&&!r.exact));
 return {selectedSlots:finalists.length,incumbentSlots:finalists.length-newSlots.length,nonIncumbentSlots:newSlots.length,all,nonIncumbent,changedObservations:changed.length,meanDistanceGivenChange:changed.length?mean(changed.map(r=>r.normalizedDistance)):null};
}
export function aggregateMapping(seeds){
 assert.ok(seeds.length);
 const active=seeds.filter(s=>s.nonIncumbent!==null),changed=seeds.filter(s=>s.meanDistanceGivenChange!==null);
 const sum=k=>seeds.reduce((n,s)=>n+s[k],0);
 return {seeds:seeds.length,seedsWithNonIncumbents:active.length,seedsWithChangedOutputs:changed.length,selectedSlots:sum('selectedSlots'),incumbentSlots:sum('incumbentSlots'),nonIncumbentSlots:sum('nonIncumbentSlots'),changedObservations:sum('changedObservations'),
 all:Object.fromEntries(keys.map(k=>[k,mean(seeds.map(s=>s.all[k]))])),
 nonIncumbent:active.length?Object.fromEntries(keys.map(k=>[k,mean(active.map(s=>s.nonIncumbent[k]))])):null,
 meanDistanceGivenChange:changed.length?mean(changed.map(s=>s.meanDistanceGivenChange)):null};
}
