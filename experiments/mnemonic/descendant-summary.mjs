// Descriptive comparisons of descendant-only fronts. Empty sets are outcomes.
import assert from 'node:assert/strict';
import {ALL_GOALS} from './matched-fitness-search.mjs';
import {mappingFitness} from './mapping-fitness.mjs';
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
export function descendantSummary(runs,policies,incumbent,limit=2){
 assert.ok(runs.length&&new Set(runs.map(r=>r.seed)).size===runs.length);
 function summarize(a,w){
  const fs=a.finalists;
  assert.ok(fs.length<=limit&&new Set(fs.map(f=>f.id)).size===fs.length&&fs.every(f=>f.id!==incumbent));
  return {slots:fs.length,ids:fs.map(f=>f.id),quality:fs.length?Object.fromEntries(ALL_GOALS.map(k=>[k,mean(fs.map(f=>{
   const v=f.holdoutDeltaByWidth[w][k];assert.ok(Number.isFinite(v)&&v>=-1&&v<=1);return v;
  }))])):null,distance:mean(fs.map(f=>{const d=f.mapping.byWidth[w].meanNormalizedDistance;assert.ok(Number.isFinite(d)&&d>=0&&d<=1);return d;})),
   changedFraction:mean(fs.map(f=>{const d=f.mapping.byWidth[w].changedFraction;assert.ok(Number.isFinite(d)&&d>=0&&d<=1);return d;})),
   worstWidthTransfer:mean(fs.map(f=>mappingFitness(f.mapping).worstWidth-mappingFitness(f.selectionMapping).worstWidth))};
 }
 function aggregate(parts){
  const active=parts.filter(p=>p.slots>0);
  return {seeds:parts.length,nonemptySeeds:active.length,emptySeeds:parts.length-active.length,fullSeeds:parts.filter(p=>p.slots===limit).length,slots:parts.reduce((s,p)=>s+p.slots,0),quality:active.length?Object.fromEntries(ALL_GOALS.map(k=>[k,mean(active.map(p=>p.quality[k]))])):null,distance:mean(active.map(p=>p.distance)),changedFraction:mean(active.map(p=>p.changedFraction)),worstWidthTransfer:mean(active.map(p=>p.worstWidthTransfer))};
 }
 return Object.fromEntries(policies.map(policy=>[policy,Object.fromEntries([32,33].map(w=>{
  const pairs=runs.map(run=>{
   const c=run.arms.find(a=>a.policy===policy&&a.objective==='quality'),t=run.arms.find(a=>a.policy===policy&&a.objective==='quality-stability');assert.ok(c&&t);
   const control=summarize(c,w),treatment=summarize(t,w),eligible=control.slots>0&&treatment.slots>0;
   return {seed:run.seed,control,treatment,sharedIds:control.ids.filter(id=>treatment.ids.includes(id)),qualityDelta:eligible?Object.fromEntries(ALL_GOALS.map(k=>[k,treatment.quality[k]-control.quality[k]])):null,distanceDelta:eligible?treatment.distance-control.distance:null};
  });
  const common=pairs.filter(p=>p.distanceDelta!==null);
  return [w,{pairs,control:aggregate(pairs.map(p=>p.control)),treatment:aggregate(pairs.map(p=>p.treatment)),commonNonemptySeeds:common.length,qualityDelta:common.length?Object.fromEntries(ALL_GOALS.map(k=>[k,mean(common.map(p=>p.qualityDelta[k]))])):null,distanceDelta:mean(common.map(p=>p.distanceDelta))}];
 }))]));
}
