// Deterministic design feasibility, not simulation power or an outcome-driven rule.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {BET_FRACTIONS} from './compact23-recall-bounds-confidence.mjs';
const methods=['hoeffding','kl','mixture'];
function validate({cohorts,margin,alpha}){
 assert.ok(Number.isInteger(cohorts)&&cohorts>=3&&cohorts<=100);
 assert.ok(Number.isFinite(margin)&&margin>0&&margin<0.5);
 assert.ok(Number.isFinite(alpha)&&alpha>0&&alpha<0.2);
}
const kl=(p,q)=>(p===0?0:p*Math.log(p/q))+(p===1?0:(1-p)*Math.log((1-p)/(1-q)));
function logMeanExp(xs){
 const m=Math.max(...xs);
 return m+Math.log(xs.reduce((a,x)=>a+Math.exp(x-m),0)/xs.length);
}
// Infimum sharp lower endpoint mean required to reject the margin null.
// For the mixture this is optimistic: equal cohort lower endpoints maximize
// every fixed-fraction product at a fixed arithmetic mean (AM-GM).
export function requiredLowerEndpoint({cohorts,margin,alpha=0.05,method}){
 validate({cohorts,margin,alpha});
 assert.ok(methods.includes(method));
 if(method==='hoeffding'){
  const threshold=-margin+Math.sqrt(2*Math.log(1/alpha)/cohorts);
  return threshold>=1?null:threshold;
 }
 const q=(1-margin)/2,critical=Math.log(1/alpha);
 const score=p=>method==='kl'?cohorts*kl(p,q):
  logMeanExp(BET_FRACTIONS.map(f=>cohorts*Math.log1p(f*(p/q-1))));
 if(score(1)<=critical)return null;
 let low=q,high=1;
 for(let i=0;i<60;i++){
  const mid=(low+high)/2;
  if(score(mid)>critical)high=mid;else low=mid;
 }
 return 2*((low+high)/2)-1;
}
const probability=x=>Number.isFinite(x)&&x>=0&&x<=1;
// Inputs are weighted assigned-item quantities, not unweighted observed rates.
// With equal assignment counts these are ordinary pooled codec rates.
export function sharpLowerForRates({observed23,observed24,missing23,missing24}){
 assert.ok([observed23,observed24,missing23,missing24].every(probability));
 return (1-missing23)*observed23-(1-missing24)*observed24-missing24;
}
export function symmetricMissingnessCeiling({cohorts,margin,alpha=0.05,observedDifference,method}){
 assert.ok(Number.isFinite(observedDifference)&&observedDifference>=-1&&observedDifference<=1);
 const threshold=requiredLowerEndpoint({cohorts,margin,alpha,method});
 const possible=threshold!==null&&observedDifference>threshold;
 return {method,requiredSharpLowerMean:threshold,possibleAtZeroMissingness:possible,
  symmetricMissingFractionCeilingExclusive:possible?(observedDifference-threshold)/(1+observedDifference):null,
  interpretation:method==='mixture'?'Optimistic necessary condition; equal cohort lower endpoints maximize the fixed-bet mixture. Actual variation can make the limit stricter.':'Necessary and sufficient for the mathematical bound at the stated realized aggregate rates, ignoring discreteness and numerical rounding.'};
}
export function feasibilityReport({cohortCounts=[24,48,64,96],margins=[.05,.10,.15],alpha=.05}={}){
 assert.ok(Array.isArray(cohortCounts)&&cohortCounts.length>0&&new Set(cohortCounts).size===cohortCounts.length);
 assert.ok(Array.isArray(margins)&&margins.length>0&&new Set(margins).size===margins.length);
 const rows=[];
 for(const cohorts of cohortCounts)for(const margin of margins){
  validate({cohorts,margin,alpha});
  for(const [scenario,observedDifference] of [['observed-half-margin-loss',-margin/2],['observed-no-loss',0],['observed-five-point-benefit',.05]]){
   rows.push({cohorts,plannedParticipants:cohorts*8,margin,scenario,observedDifference,
    methods:methods.map(method=>symmetricMissingnessCeiling({cohorts,margin,alpha,observedDifference,method}))});
  }
 }
 return {schema:'BFL-compact23-missingness-feasibility/1',status:'hypothetical-design-feasibility-not-power',alpha,
  assumptions:'Equal per-codec missing fractions and specified weighted observed success contrast. No missing outcome values assumed. Independent cohorts for confidence inference.',
  rows,warning:'Ceilings are strict and conditional on hypothetical realized observed contrasts. Mixture ceilings are best-case necessary conditions, not guarantees. No selected margin, sample size, method, acceptable missingness rate or stopping rule. Do not use observed outcomes to alter recruitment or eligibility.'};
}
function main(){
 const args=process.argv.slice(2);
 const get=(flag,fallback)=>{const i=args.indexOf(flag);if(i<0)return fallback;assert.ok(args[i+1]);return args[i+1];};
 const list=(flag,fallback)=>get(flag,fallback).split(',').map(Number);
 const out=get('--out',null);
 const report=feasibilityReport({cohortCounts:list('--cohorts','24,48,64,96'),margins:list('--margins','0.05,0.10,0.15'),alpha:Number(get('--alpha','0.05'))});
 const json=JSON.stringify(report,null,2)+'\n';
 if(out)writeFileSync(out,json);else process.stdout.write(json);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
