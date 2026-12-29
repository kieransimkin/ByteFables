// Prospective, equal-pool three-arm experiment. Selection sees development only.
import assert from 'node:assert/strict';
import {ALL_GOALS} from './matched-fitness-search.mjs';
import {pairedEffects} from './descendant-replication-effects.mjs';
export const ARMS=Object.freeze(['random','local-semantic','story-semantic']);
export const WIDTHS=Object.freeze([32,33]);
export function storySelectionConfig(){
 return {seeds:Array.from({length:8},(_,i)=>0x4d464401+i),arms:[...ARMS],poolSize:16,gatePerSize:8,developmentPerSize:16,assessmentPerSize:64,rngDomain:'BFL-story-selection/1'};
}
export function storyFixtures(seed,split,count,hash){
 assert.ok(Number.isSafeInteger(seed)&&['gate','development','assessment'].includes(split)&&Number.isSafeInteger(count)&&count>0&&count<=64);
 return WIDTHS.flatMap(w=>Array.from({length:count},(_,i)=>{
  const key='BFL-story-selection/1:'+seed+':'+split+':'+w+':'+i;
  return (hash(key)+hash(key+':extra')).slice(0,2*w);
 }));
}
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
function objective(row){
 const ds=WIDTHS.map(w=>row.development.semanticDelta[w]),ms=WIDTHS.map(w=>row.development.distance[w]);
 assert.ok(ds.every(x=>Number.isFinite(x)&&Math.abs(x)<=1)&&ms.every(unit));
 return [Math.min(...ds),-Math.max(...ms)];
}
// All arms select from the same qualified sample slots (including repeated
// identities). The random draw is uniform over eligible slots, not genomes.
// Tie-break order is fixed: random anchor first, then original sample order.
export function selectStoryArms(rows,rng){
 assert.equal(rows.length,storySelectionConfig().poolSize);
 assert.deepEqual(rows.map(r=>r.index),Array.from({length:rows.length},(_,i)=>i));
 const eligible=rows.filter(r=>r.status==='qualified');
 assert.ok(rows.every(r=>['qualified','rejected','no-op'].includes(r.status)));
 for(const r of eligible){assert.ok(Number.isFinite(r.localGain)&&Math.abs(r.localGain)<=1);objective(r);}
 if(!eligible.length)return Object.fromEntries(ARMS.map(a=>[a,null]));
 const n=rng(eligible.length);assert.ok(Number.isSafeInteger(n)&&n>=0&&n<eligible.length);
 const random=eligible[n];let local=random,story=random;
 for(const row of eligible){
  if(row.localGain>local.localGain)local=row;
  const [s,m]=objective(row),[best,stable]=objective(story);
  if(s>best||(s===best&&m>stable))story=row;
 }
 return {random:random.index,'local-semantic':local.index,'story-semantic':story.index};
}
export function storySelectionSummary(runs){
 assert.ok(runs.length&&new Set(runs.map(r=>r.seed)).size===runs.length);
 for(const r of runs)assert.deepEqual(r.attempts.map(a=>a.arm),ARMS);
 const get=(r,arm)=>r.attempts.find(a=>a.arm===arm);
 const byArm=Object.fromEntries(ARMS.map(arm=>{
  const rows=runs.map(r=>get(r,arm)),ok=rows.filter(a=>a.status==='qualified');
  return [arm,{opportunities:rows.length,qualified:ok.length,missing:rows.length-ok.length,uniqueQualifiedIds:new Set(ok.map(a=>a.id)).size,byWidth:Object.fromEntries(WIDTHS.map(w=>[w,{distance:mean(ok.map(a=>a.mapping.byWidth[w].meanNormalizedDistance)),qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(ok.map(a=>a.qualityDeltaByWidth[w][k]))])),developmentSemanticDelta:mean(ok.map(a=>a.development.semanticDelta[w])),holdoutMinusDevelopment:mean(ok.map(a=>a.qualityDeltaByWidth[w].semanticDistinctiveness-a.development.semanticDelta[w]))}]))}];
 }));
 const paired=Object.fromEntries([['random','local-semantic'],['random','story-semantic'],['local-semantic','story-semantic']].map(([control,treatment])=>[treatment+'-minus-'+control,Object.fromEntries(WIDTHS.map(w=>{
  const pairs=runs.map(r=>{
   const a=get(r,control),b=get(r,treatment),ok=a.status==='qualified'&&b.status==='qualified';
   return {seed:r.seed,controlStatus:a.status,treatmentStatus:b.status,sameId:ok?a.id===b.id:null,distanceDelta:ok?b.mapping.byWidth[w].meanNormalizedDistance-a.mapping.byWidth[w].meanNormalizedDistance:null,qualityDelta:ok?Object.fromEntries(ALL_GOALS.map(k=>[k,b.qualityDeltaByWidth[w][k]-a.qualityDeltaByWidth[w][k]])):null};
  }),common=pairs.filter(p=>p.distanceDelta!==null);
  return [w,{pairs,distance:pairedEffects(pairs.map(p=>p.distanceDelta)),qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(common.map(p=>p.qualityDelta[k]))]))}];
 }))]));
 return {byArm,paired};
}
