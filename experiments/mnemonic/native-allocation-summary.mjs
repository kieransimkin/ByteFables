// Matched native allocation effects, including baseline quality and absolute candidate quality.
import assert from 'node:assert/strict';
import {ALL_GOALS} from './matched-fitness-search.mjs';
import {RANK_OPERATORS,sparseRankSummary} from './sparse-rank-operators.mjs';
import {pairedEffects} from './descendant-replication-effects.mjs';
export const MODES=Object.freeze(['native-spread','direct','payload-block-spread']);
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
function q(row,w,k){const v=row.bySize[w][k];assert.ok(Number.isFinite(v)&&v>=0&&v<=1);return v;}
export function nativeAllocationSummary(runs){
 assert.ok(runs.length&&new Set(runs.map(r=>r.seed)).size===runs.length);
 for(const r of runs){
  assert.deepEqual(r.modes.map(m=>m.mode),MODES);
  for(const m of r.modes)assert.deepEqual(m.attempts.map(a=>a.operator),RANK_OPERATORS);
 }
 const get=(r,mode)=>r.modes.find(m=>m.mode===mode);
 const byMode=Object.fromEntries(MODES.map(mode=>[mode,sparseRankSummary(runs.map(r=>({seed:r.seed,attempts:get(r,mode).attempts})))]));
 const baselineQuality=Object.fromEntries(MODES.map(mode=>[mode,Object.fromEntries([32,33].map(w=>[w,Object.fromEntries(ALL_GOALS.map(k=>[k,mean(runs.map(r=>q(get(r,mode).baseline,w,k)))]))]))]));
 const comparisons=[['native-spread','direct'],['native-spread','payload-block-spread'],['direct','payload-block-spread']];
 const paired=Object.fromEntries(comparisons.map(([control,treatment])=>[treatment+'-minus-'+control,Object.fromEntries([32,33].map(w=>{
  const baselinePairs=runs.map(r=>({seed:r.seed,qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,q(get(r,treatment).baseline,w,k)-q(get(r,control).baseline,w,k)]))}));
  const byOperator=Object.fromEntries(RANK_OPERATORS.map(operator=>{
   const pairs=runs.map(r=>{
    const a=get(r,control).attempts.find(x=>x.operator===operator),b=get(r,treatment).attempts.find(x=>x.operator===operator);
    assert.deepEqual(a.edit,b.edit);
    const eligible=a.status==='qualified'&&b.status==='qualified';
    return {seed:r.seed,controlStatus:a.status,treatmentStatus:b.status,distanceDelta:eligible?b.mapping.byWidth[w].meanNormalizedDistance-a.mapping.byWidth[w].meanNormalizedDistance:null,absoluteQualityDelta:eligible?Object.fromEntries(ALL_GOALS.map(k=>[k,q(b.quality,w,k)-q(a.quality,w,k)])):null,qualityChangeDelta:eligible?Object.fromEntries(ALL_GOALS.map(k=>[k,b.qualityDeltaByWidth[w][k]-a.qualityDeltaByWidth[w][k]])):null};
   }),common=pairs.filter(p=>p.distanceDelta!==null);
   return [operator,{pairs,distance:pairedEffects(pairs.map(p=>p.distanceDelta)),absoluteQualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(common.map(p=>p.absoluteQualityDelta[k]))])),qualityChangeDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(common.map(p=>p.qualityChangeDelta[k]))]))}];
  }));
  return [w,{baselinePairs,baselineQualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(baselinePairs.map(p=>p.qualityDelta[k]))])),byOperator}];
 }))]));
 return {byMode,baselineQuality,paired};
}
