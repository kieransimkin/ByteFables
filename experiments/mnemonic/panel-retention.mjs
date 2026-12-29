// Prospective independent-panel selection; no assessment input to selectors.
import assert from 'node:assert/strict';
import {ALL_GOALS} from './matched-fitness-search.mjs';
import {pairedEffects} from './descendant-replication-effects.mjs';
export const ARMS=Object.freeze(['random','pooled','worst-panel','retain-reference']);
export const WIDTHS=Object.freeze([32,33]);
export const PANELS=Object.freeze(['development-a','development-b']);
export const REFERENCE=-1;
export function config(){
 return {seeds:Array.from({length:8},(_,i)=>0x4d464501+i),arms:[...ARMS],poolSize:16,gatePerSize:8,developmentPerSize:8,assessmentPerSize:64,rngDomain:'BFL-panel-retention/1'};
}
export function fixtures(seed,split,count,hash){
 assert.ok(Number.isSafeInteger(seed)&&['gate',...PANELS,'assessment'].includes(split)&&Number.isSafeInteger(count)&&count>0&&count<=64);
 return WIDTHS.flatMap(w=>Array.from({length:count},(_,i)=>{
  const key='BFL-panel-retention/1:'+seed+':'+split+':'+w+':'+i;
  return (hash(key)+hash(key+':extra')).slice(0,2*w);
 }));
}
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
export function objectives(row){
 const ds=PANELS.map(p=>WIDTHS.map(w=>row.development.panels[p].semanticDelta[w]));
 const ms=PANELS.map(p=>WIDTHS.map(w=>row.development.panels[p].distance[w]));
 assert.ok(ds.flat().every(x=>Number.isFinite(x)&&Math.abs(x)<=1)&&ms.flat().every(unit));
 return {pooled:Math.min(...WIDTHS.map((_,i)=>(ds[0][i]+ds[1][i])/2)),worst:Math.min(...ds.flat()),pooledDistance:Math.max(...WIDTHS.map((_,i)=>(ms[0][i]+ms[1][i])/2)),worstDistance:Math.max(...ms.flat())};
}
export function selectArms(rows,rng){
 assert.equal(rows.length,config().poolSize);
 assert.deepEqual(rows.map(r=>r.index),Array.from({length:rows.length},(_,i)=>i));
 assert.ok(rows.every(r=>['qualified','rejected','no-op'].includes(r.status)));
 const eligible=rows.filter(r=>r.status==='qualified');
 if(!eligible.length)return {random:null,pooled:null,'worst-panel':null,'retain-reference':REFERENCE};
 const n=rng(eligible.length);assert.ok(Number.isSafeInteger(n)&&n>=0&&n<eligible.length);
 const anchor=eligible[n],scores=new Map(eligible.map(r=>[r.index,objectives(r)]));
 const best=(key,dist)=>{
  let b=anchor;
  for(const r of eligible){const x=scores.get(r.index),y=scores.get(b.index);if(x[key]>y[key]||(x[key]===y[key]&&x[dist]<y[dist]))b=r;}
  return b;
 };
 const pooled=best('pooled','pooledDistance'),worst=best('worst','worstDistance');
 return {random:anchor.index,pooled:pooled.index,'worst-panel':worst.index,'retain-reference':scores.get(worst.index).worst>0?worst.index:REFERENCE};
}
export function summary(runs){
 assert.ok(runs.length&&new Set(runs.map(r=>r.seed)).size===runs.length);
 for(const r of runs)assert.deepEqual(r.attempts.map(a=>a.arm),ARMS);
 const get=(r,arm)=>r.attempts.find(a=>a.arm===arm);
 const byArm=Object.fromEntries(ARMS.map(arm=>{
  const rows=runs.map(r=>get(r,arm)),ok=rows.filter(a=>a.status==='qualified');
  return [arm,{opportunities:rows.length,qualified:ok.length,missing:rows.length-ok.length,retained:ok.filter(a=>a.index===REFERENCE).length,uniqueQualifiedIds:new Set(ok.map(a=>a.id)).size,byWidth:Object.fromEntries(WIDTHS.map(w=>[w,{distance:mean(ok.map(a=>a.mapping.byWidth[w].meanNormalizedDistance)),qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(ok.map(a=>a.qualityDeltaByWidth[w][k]))])),developmentSemanticDelta:mean(ok.map(a=>mean(PANELS.map(p=>a.development.panels[p].semanticDelta[w])))),holdoutMinusDevelopment:mean(ok.map(a=>a.qualityDeltaByWidth[w].semanticDistinctiveness-mean(PANELS.map(p=>a.development.panels[p].semanticDelta[w]))))}]))}];
 }));
 const contrasts=[['random','pooled'],['pooled','worst-panel'],['worst-panel','retain-reference'],['random','retain-reference']];
 const paired=Object.fromEntries(contrasts.map(([control,treatment])=>[treatment+'-minus-'+control,Object.fromEntries(WIDTHS.map(w=>{
  const pairs=runs.map(r=>{
   const a=get(r,control),b=get(r,treatment),ok=a.status==='qualified'&&b.status==='qualified';
   return {seed:r.seed,controlStatus:a.status,treatmentStatus:b.status,sameId:ok?a.id===b.id:null,distanceDelta:ok?b.mapping.byWidth[w].meanNormalizedDistance-a.mapping.byWidth[w].meanNormalizedDistance:null,qualityDelta:ok?Object.fromEntries(ALL_GOALS.map(k=>[k,b.qualityDeltaByWidth[w][k]-a.qualityDeltaByWidth[w][k]])):null};
  }),common=pairs.filter(p=>p.distanceDelta!==null);
  return [w,{pairs,distance:pairedEffects(pairs.map(p=>p.distanceDelta)),qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(common.map(p=>p.qualityDelta[k]))])),semanticEffect:pairedEffects(pairs.map(p=>p.qualityDelta===null?null:-p.qualityDelta.semanticDistinctiveness))}];
 }))]));
 return {byArm,paired,semanticEffectConvention:'semanticEffect uses control-minus-treatment so negative means improved; qualityDelta uses treatment-minus-control'};
}
