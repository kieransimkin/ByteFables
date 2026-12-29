// Prospective offline selection on the frozen shared-rank pool. No production use.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export const DOMAIN='BFL-shared-rank-selection/1';
export const WIDTHS=Object.freeze([32,33]);
export const ARMS=Object.freeze(['random','local','native-maximin','shared-maximin','native-retain','shared-retain']);
const hash=x=>createHash('sha256').update(x).digest('hex');
const mean=xs=>xs.reduce((s,x)=>s+x,0)/xs.length;
const finite=x=>Number.isFinite(x)&&Math.abs(x)<=1;
const id=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function validateDevelopment(rows){
 assert.ok(rows.length&&new Set(rows.map(r=>r.id)).size===rows.length);
 for(const r of rows){
  assert.deepEqual(Object.keys(r).sort(),['id','localGain','native','shared']);
  assert.ok(id(r.id)&&finite(r.localGain));
  for(const mode of ['native','shared'])assert.ok(Array.isArray(r[mode])&&r[mode].length===2&&r[mode].every(finite));
 }
}
export function developmentRows(rows){
 return rows.map(r=>({id:r.id,localGain:r.localGain,native:WIDTHS.map(w=>r.byPanel.development[w].nativeMean),shared:WIDTHS.map(w=>r.byPanel.development[w].sharedMean)}));
}
// The selector cannot receive assessment values. Strict schema rejects extra fields.
export function choose(seed,rows,referenceId){
 assert.ok(Number.isSafeInteger(seed)&&id(referenceId));
 validateDevelopment(rows);assert.ok(rows.every(r=>r.id!==referenceId));
 const key=r=>hash(DOMAIN+':anchor:'+seed+':'+r.id);
 const order=[...rows].sort((a,b)=>key(a).localeCompare(key(b))||a.id.localeCompare(b.id));
 const random=order[0],best=score=>order.reduce((a,b)=>score(b)>score(a)?b:a);
 const native=best(r=>Math.min(...r.native)),shared=best(r=>Math.min(...r.shared)),local=best(r=>r.localGain);
 return {random:random.id,local:local.id,'native-maximin':native.id,'shared-maximin':shared.id,'native-retain':Math.min(...native.native)>0?native.id:referenceId,'shared-retain':Math.min(...shared.shared)>0?shared.id:referenceId};
}
export function lockChoices(rows,seeds,referenceId,sourceReportSha256){
 assert.ok(id(sourceReportSha256)&&id(referenceId));
 assert.deepEqual([...new Set(rows.map(r=>r.seed))],seeds);
 const locks=seeds.map(seed=>{
  const candidates=developmentRows(rows.filter(r=>r.seed===seed));
  return {seed,developmentSha256:hash(JSON.stringify(candidates)),candidateCount:candidates.length,choices:choose(seed,candidates,referenceId)};
 });
 return {schema:DOMAIN,sourceReportSha256,referenceId,locks};
}
export function evaluate(rows,lock){
 const seeds=lock.locks.map(r=>r.seed),replay=lockChoices(rows,seeds,lock.referenceId,lock.sourceReportSha256);
 assert.deepEqual(lock,replay);
 const ref=lock.referenceId;
 const observations=lock.locks.map(l=>{
  const candidates=rows.filter(r=>r.seed===l.seed);
  return {seed:l.seed,arms:Object.fromEntries(ARMS.map(arm=>{
   const id=l.choices[arm],r=candidates.find(c=>c.id===id);
   assert.ok(id===ref||r);
   const byWidth=Object.fromEntries(WIDTHS.map(w=>{
    const d=r?.byPanel.development[w],a=r?.byPanel.assessment[w];
    const result={nativeDevelopment:d?.nativeMean??0,sharedDevelopment:d?.sharedMean??0,nativeAssessment:a?.nativeMean??0,nativeDistance:a?.nativeDistance??0};
    assert.ok(Object.values(result).every(finite)&&result.nativeDistance>=0);
    return [w,result];
   }));
   return [arm,{id,retained:id===ref,byWidth}];
  }))};
 });
 const byArm=Object.fromEntries(ARMS.map(arm=>{
  const a=observations.map(r=>r.arms[arm]);
  return [arm,{seeds:a.length,retained:a.filter(r=>r.retained).length,bothWidthsPositive:a.filter(r=>WIDTHS.every(w=>r.byWidth[w].nativeAssessment>0)).length,anyWidthNegative:a.filter(r=>WIDTHS.some(w=>r.byWidth[w].nativeAssessment<0)).length,byWidth:Object.fromEntries(WIDTHS.map(w=>{
   const s=a.map(r=>r.byWidth[w]);return [w,{...Object.fromEntries(Object.keys(s[0]).map(k=>[k,mean(s.map(r=>r[k]))])),positive:s.filter(r=>r.nativeAssessment>0).length,negative:s.filter(r=>r.nativeAssessment<0).length,tied:s.filter(r=>r.nativeAssessment===0).length}];
  }))}];
 }));
 const pairs=[['random','local'],['random','native-maximin'],['random','shared-maximin'],['native-maximin','shared-maximin'],['native-retain','shared-retain'],['shared-maximin','shared-retain']];
 const contrasts=Object.fromEntries(pairs.map(([control,treatment])=>[treatment+'-minus-'+control,Object.fromEntries(WIDTHS.map(w=>{
  const pairs=observations.map(r=>({seed:r.seed,sameId:r.arms[treatment].id===r.arms[control].id,delta:r.arms[treatment].byWidth[w].nativeAssessment-r.arms[control].byWidth[w].nativeAssessment,distanceDelta:r.arms[treatment].byWidth[w].nativeDistance-r.arms[control].byWidth[w].nativeDistance}));
  return [w,{pairs,meanDelta:mean(pairs.map(r=>r.delta)),meanDistanceDelta:mean(pairs.map(r=>r.distanceDelta)),wins:pairs.filter(r=>r.delta>0).length,ties:pairs.filter(r=>r.delta===0).length,losses:pairs.filter(r=>r.delta<0).length}];
 }))]));
 return {schema:DOMAIN,sourceReportSha256:lock.sourceReportSha256,referenceId:ref,observations,byArm,contrasts,limitations:'Offline policy emulation on the fixed qualified pool, predeclared before source assessment availability. Equal-seed descriptive means; shared fixtures induce dependence. No causal, human-memory or promotion claim.'};
}
