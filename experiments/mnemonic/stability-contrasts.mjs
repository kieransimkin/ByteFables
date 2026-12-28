// Seed is the matched unit; never impute zero distance to an empty novel front.
import assert from 'node:assert/strict';
import {ALL_GOALS} from './matched-fitness-search.mjs';
import {decomposeMapping} from './encoding-stability.mjs';
const mean=x=>{assert.ok(x.length);return x.reduce((s,v)=>s+v,0)/x.length;};
export function stabilityContrasts(runs,policies,incumbent){
 assert.ok(runs.length&&new Set(runs.map(r=>r.seed)).size===runs.length);
 return Object.fromEntries(policies.map(policy=>[policy,Object.fromEntries([32,33].map(w=>{
  const pairs=runs.map(r=>{
   const control=r.arms.find(a=>a.policy===policy&&a.objective==='quality'),treatment=r.arms.find(a=>a.policy===policy&&a.objective==='quality-stability');
   assert.ok(control&&treatment);
   const decompose=a=>decomposeMapping(a.finalists.map(f=>({id:f.id,...f.mapping})),incumbent,w);
   const c=decompose(control),t=decompose(treatment);
   const delta=Object.fromEntries(ALL_GOALS.map(k=>[k,mean(treatment.finalists.map(f=>f.holdoutDeltaByWidth[w][k]))-mean(control.finalists.map(f=>f.holdoutDeltaByWidth[w][k]))]));
   return {seed:r.seed,qualityDelta:delta,allDistanceDelta:t.all.meanNormalizedDistance-c.all.meanNormalizedDistance,novelDistanceDelta:c.nonIncumbent&&t.nonIncumbent?t.nonIncumbent.meanNormalizedDistance-c.nonIncumbent.meanNormalizedDistance:null,controlNovelSlots:c.nonIncumbentSlots,treatmentNovelSlots:t.nonIncumbentSlots};
  });
  const common=pairs.filter(p=>p.novelDistanceDelta!==null);
  return [w,{pairs,seedCount:pairs.length,commonNovelSeedCount:common.length,qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(pairs.map(p=>p.qualityDelta[k]))])),allDistanceDelta:mean(pairs.map(p=>p.allDistanceDelta)),novelDistanceDelta:common.length?mean(common.map(p=>p.novelDistanceDelta)):null}];
 }))]));
}
