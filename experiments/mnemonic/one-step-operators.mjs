// Validate a single-edge mutation and summarize the matched opportunity panel.
import assert from 'node:assert/strict';
import {canonicalJSON} from './functional-ir.mjs';
import {ALL_GOALS} from './matched-fitness-search.mjs';
import {pairedEffects} from './descendant-replication-effects.mjs';
export const OPERATORS=Object.freeze(['rotation','local-random','local-semantic']);
export function describeOneStep(reference,candidate,operator){
 assert.ok(OPERATORS.includes(operator));
 const restored=structuredClone(candidate),changes=[];
 assert.equal(restored.resources.sentences.length,reference.resources.sentences.length);
 for(const [sentence,s] of restored.resources.sentences.entries()){
  const old=reference.resources.sentences[sentence].graph.nodes;
  assert.deepEqual(Object.keys(s.graph.nodes).sort(),Object.keys(old).sort());
  for(const [node,n] of Object.entries(s.graph.nodes)){
   assert.equal(n.edges.length,old[node].edges.length);
   for(const [index,e] of n.edges.entries()){
    const before=old[node].edges[index].words,after=e.words;
    if(canonicalJSON(before)===canonicalJSON(after))continue;
    assert.ok(before.length>1&&after.length>0);
    assert.equal(new Set(before).size,before.length);
    let edit;
    if(operator==='rotation'){
     const offset=before.indexOf(after[0]);assert.ok(offset>0);
     assert.deepEqual(after,[...before.slice(offset),...before.slice(0,offset)]);
     edit={offset};
    }else{
     assert.equal(after.length,before.length-1);
     const removed=before.filter(w=>!after.includes(w));assert.equal(removed.length,1);
     assert.deepEqual(after,before.filter(w=>w!==removed[0]));
     edit={removed:removed[0],removedIndex:before.indexOf(removed[0])};
    }
    changes.push({sentence,node,index,wordsBefore:before.length,wordsAfter:after.length,...edit});
    e.words=[...before];
   }
  }
 }
 assert.equal(canonicalJSON(restored),canonicalJSON(reference),'Mutation changed non-word resources or program');
 assert.ok(changes.length<=1,'Expected one changed edge at most');
 return changes[0]??null;
}
const mean=x=>x.length?x.reduce((s,v)=>s+v,0)/x.length:null;
export function oneStepSummary(runs){
 assert.ok(runs.length&&new Set(runs.map(r=>r.seed)).size===runs.length);
 for(const run of runs)assert.deepEqual(run.attempts.map(a=>a.operator),OPERATORS);
 const valid=a=>a.status==='qualified';
 const metric=(a,w)=>{const v=a.mapping.byWidth[w].meanNormalizedDistance;assert.ok(Number.isFinite(v)&&v>=0&&v<=1);return v;};
 const quality=(a,w,k)=>{const v=a.qualityDeltaByWidth[w][k];assert.ok(Number.isFinite(v)&&Math.abs(v)<=1);return v;};
 const byOperator=Object.fromEntries(OPERATORS.map(op=>{
  const rows=runs.map(r=>r.attempts.find(a=>a.operator===op)),ok=rows.filter(valid);
  assert.ok(rows.every(a=>['qualified','rejected','no-op'].includes(a.status)));
  return [op,{opportunities:rows.length,qualified:ok.length,rejected:rows.filter(a=>a.status==='rejected').length,noOp:rows.filter(a=>a.status==='no-op').length,sharedIdentity:rows.filter(a=>a.sharedIdentity).length,uniqueQualifiedIds:new Set(ok.map(a=>a.id)).size,byWidth:Object.fromEntries([32,33].map(w=>[w,{distance:mean(ok.map(a=>metric(a,w))),qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(ok.map(a=>quality(a,w,k)))]))}]))}];
 }));
 const contrasts=Object.fromEntries([['rotation','local-random'],['rotation','local-semantic'],['local-random','local-semantic']].map(([control,treatment])=>[treatment+'-minus-'+control,Object.fromEntries([32,33].map(w=>{
  const pairs=runs.map(r=>{
   const a=r.attempts.find(x=>x.operator===control),b=r.attempts.find(x=>x.operator===treatment),eligible=valid(a)&&valid(b);
   return {seed:r.seed,controlStatus:a.status,treatmentStatus:b.status,sameId:a.id===b.id,distanceDelta:eligible?metric(b,w)-metric(a,w):null,qualityDelta:eligible?Object.fromEntries(ALL_GOALS.map(k=>[k,quality(b,w,k)-quality(a,w,k)])):null};
  });
  const common=pairs.filter(p=>p.distanceDelta!==null);
  return [w,{pairs,distance:pairedEffects(pairs.map(p=>p.distanceDelta)),qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(common.map(p=>p.qualityDelta[k]))]))}];
 }))]));
 return {byOperator,contrasts};
}
