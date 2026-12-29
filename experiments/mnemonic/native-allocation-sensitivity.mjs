// Descriptive matched-seed sensitivity, no p-values or codec selection.
import assert from 'node:assert/strict';
import {ALL_GOALS} from './matched-fitness-search.mjs';
import {nativeAllocationSummary} from './native-allocation-summary.mjs';
import {RANK_OPERATORS} from './sparse-rank-operators.mjs';
import {longSummary,WIDTHS} from './native-long-width.mjs';
const EPS=1e-12;
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
// Positive benefit is always favorable. Missing opportunities are not observed
// outcomes; bounds are hypothetical sensitivity, not confidence intervals.
export function seedSensitivity(values,bound=1){
 assert.ok(Array.isArray(values)&&values.length>0&&[1,2].includes(bound));
 assert.ok(values.every(x=>x===null||(Number.isFinite(x)&&Math.abs(x)<=bound)));
 const xs=values.filter(x=>x!==null),n=xs.length,missing=values.length-n;
 const sum=xs.reduce((s,x)=>s+x,0),loo=n>1?xs.map((_,i)=>mean(xs.filter((_,j)=>i!==j))):[];
 return {eligible:n,missing,mean:mean(xs),better:xs.filter(x=>x>EPS).length,tied:xs.filter(x=>Math.abs(x)<=EPS).length,worse:xs.filter(x=>x< -EPS).length,
  leaveOneOut:loo.length?{min:Math.min(...loo),max:Math.max(...loo)}:null,
  hypotheticalAllSeedMeanBounds:{min:(sum-missing*bound)/values.length,max:(sum+missing*bound)/values.length}};
}
export function jointTradeoff(rows){
 assert.ok(Array.isArray(rows)&&rows.length>0);
 const counts={treatmentDominates:0,controlDominates:0,tied:0,tradeoff:0,missing:0};
 for(const row of rows){
  if(row===null){counts.missing++;continue;}
  assert.ok(row.length===1+ALL_GOALS.length&&row.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
  const positive=row.some(x=>x>EPS),negative=row.some(x=>x< -EPS);
  counts[positive&&negative?'tradeoff':positive?'treatmentDominates':negative?'controlDominates':'tied']++;
 }
 return counts;
}
export function analyzeShort(report){
 const summary=nativeAllocationSummary(report.runs);
 for(const k of ['byMode','baselineQuality','paired'])assert.deepEqual(summary[k],report[k]);
 const out={};
 for(const [comparison,widths] of Object.entries(summary.paired)){
  out[comparison]={};
  for(const [width,r] of Object.entries(widths)){
   const baseline=Object.fromEntries(ALL_GOALS.map(k=>[k,seedSensitivity(r.baselinePairs.map(p=>p.qualityDelta[k]))]));
   const operators={};
   for(const op of RANK_OPERATORS){
    const {pairs}=r.byOperator[op];
    operators[op]={
     stability:seedSensitivity(pairs.map(p=>p.distanceDelta===null?null:-p.distanceDelta)),
     absoluteQuality:Object.fromEntries(ALL_GOALS.map(k=>[k,seedSensitivity(pairs.map(p=>p.absoluteQualityDelta===null?null:p.absoluteQualityDelta[k]))])),
     qualityChange:Object.fromEntries(ALL_GOALS.map(k=>[k,seedSensitivity(pairs.map(p=>p.qualityChangeDelta===null?null:p.qualityChangeDelta[k]),2)])),
     jointAbsoluteTradeoff:jointTradeoff(pairs.map(p=>p.distanceDelta===null?null:[-p.distanceDelta,...ALL_GOALS.map(k=>p.absoluteQualityDelta[k])]))
    };
   }
   out[comparison][width]={baseline,operators};
  }
 }
 return out;
}
export function analyzeLong(report){
 const summary=longSummary(report.runs);
 for(const k of ['byMode','paired'])assert.deepEqual(summary[k],report[k]);
 return Object.fromEntries(Object.entries(summary.paired).map(([comparison,operators])=>[comparison,Object.fromEntries(RANK_OPERATORS.map(op=>[op,Object.fromEntries(WIDTHS.map(w=>{
  const {pairs}=operators[op][w];
  return [w,{stability:seedSensitivity(pairs.map(p=>p.distanceDelta===null?null:-p.distanceDelta)),unchangedFraction:seedSensitivity(pairs.map(p=>p.changedFractionDelta===null?null:-p.changedFractionDelta))}];
 }))]))]));
}
