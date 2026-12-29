// Cardinality-preserving sparse rank mutation. No change to native codec.
import assert from 'node:assert/strict';
import {canonicalJSON} from './functional-ir.mjs';
import {describeOneStep} from './one-step-operators.mjs';
import {ALL_GOALS} from './matched-fitness-search.mjs';
import {pairedEffects} from './descendant-replication-effects.mjs';
export const RANK_OPERATORS=Object.freeze(['rotation','transposition']);
const draw=(rng,n)=>{const i=rng(n);assert.ok(Number.isSafeInteger(i)&&i>=0&&i<n);return i;};
export function transposeWordRanks(genome,rng){
 const out=structuredClone(genome);
 // Match the historical rotation operator's eligible-edge enumeration.
 const edges=out.resources.sentences.flatMap(s=>Object.values(s.graph.nodes).flatMap(n=>n.edges)).filter(e=>e.words.length>1);
 if(!edges.length)return out;
 const e=edges[draw(rng,edges.length)],i=draw(rng,e.words.length),j0=draw(rng,e.words.length-1),j=j0>=i?j0+1:j0;
 [e.words[i],e.words[j]]=[e.words[j],e.words[i]];
 return out;
}
export function describeRankEdit(reference,candidate,operator){
 assert.ok(RANK_OPERATORS.includes(operator));
 if(operator==='rotation'){
  const edit=describeOneStep(reference,candidate,operator);
  return edit?{...edit,changedRanks:edit.wordsBefore}:null;
 }
 const restored=structuredClone(candidate),changes=[];
 assert.equal(restored.resources.sentences.length,reference.resources.sentences.length);
 for(const [sentence,s] of restored.resources.sentences.entries()){
  const old=reference.resources.sentences[sentence].graph.nodes;
  assert.deepEqual(Object.keys(s.graph.nodes).sort(),Object.keys(old).sort());
  for(const [node,n] of Object.entries(s.graph.nodes)){
   assert.equal(n.edges.length,old[node].edges.length);
   for(const [index,e] of n.edges.entries()){
    const before=old[node].edges[index].words,after=e.words;
    assert.equal(after.length,before.length);
    const positions=before.flatMap((w,i)=>w===after[i]?[]:[i]);
    if(!positions.length)continue;
    assert.equal(new Set(before).size,before.length);
    assert.equal(positions.length,2);
    const [i,j]=positions;assert.equal(after[i],before[j]);assert.equal(after[j],before[i]);
    changes.push({sentence,node,index,wordsBefore:before.length,wordsAfter:after.length,positions,changedRanks:2});
    e.words=[...before];
   }
  }
 }
 assert.equal(canonicalJSON(restored),canonicalJSON(reference),'Non-rank resource or program changed');
 assert.ok(changes.length<=1,'Expected at most one changed edge');
 return changes[0]??null;
}
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
export function sparseRankSummary(runs){
 assert.ok(runs.length&&new Set(runs.map(r=>r.seed)).size===runs.length);
 for(const run of runs)assert.deepEqual(run.attempts.map(a=>a.operator),RANK_OPERATORS);
 const valid=a=>a.status==='qualified';
 const distance=(a,w)=>{const x=a.mapping.byWidth[w].meanNormalizedDistance;assert.ok(Number.isFinite(x)&&x>=0&&x<=1);return x;};
 const quality=(a,w,k)=>{const x=a.qualityDeltaByWidth[w][k];assert.ok(Number.isFinite(x)&&Math.abs(x)<=1);return x;};
 const byOperator=Object.fromEntries(RANK_OPERATORS.map((op,i)=>{
  const rows=runs.map(r=>r.attempts[i]),ok=rows.filter(valid);
  assert.ok(rows.every(a=>['qualified','rejected','no-op'].includes(a.status)));
  return [op,{opportunities:rows.length,qualified:ok.length,rejected:rows.filter(a=>a.status==='rejected').length,noOp:rows.filter(a=>a.status==='no-op').length,sharedIdentity:rows.filter(a=>a.sharedIdentity).length,uniqueQualifiedIds:new Set(ok.map(a=>a.id)).size,meanChangedRanks:mean(ok.map(a=>a.edit.changedRanks)),byWidth:Object.fromEntries([32,33].map(w=>[w,{distance:mean(ok.map(a=>distance(a,w))),qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(ok.map(a=>quality(a,w,k)))]))}]))}];
 }));
 const contrasts=Object.fromEntries([32,33].map(w=>{
  const pairs=runs.map(r=>{
   const [a,b]=r.attempts,eligible=valid(a)&&valid(b);
   return {seed:r.seed,sameId:a.id===b.id,controlStatus:a.status,treatmentStatus:b.status,distanceDelta:eligible?distance(b,w)-distance(a,w):null,qualityDelta:eligible?Object.fromEntries(ALL_GOALS.map(k=>[k,quality(b,w,k)-quality(a,w,k)])):null};
  }),common=pairs.filter(p=>p.distanceDelta!==null);
  return [w,{pairs,distance:pairedEffects(pairs.map(p=>p.distanceDelta)),qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(common.map(p=>p.qualityDelta[k]))]))}];
 }));
 return {byOperator,contrasts};
}
