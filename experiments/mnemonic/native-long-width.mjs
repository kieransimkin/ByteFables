// Independent long-width stability diagnostics; do not alter short-width fitness.
import assert from 'node:assert/strict';
import {compareEncodings,summarizeMapping} from './encoding-stability.mjs';
import {pairedEffects} from './descendant-replication-effects.mjs';
import {MODES} from './native-allocation-summary.mjs';
import {RANK_OPERATORS} from './sparse-rank-operators.mjs';
export const WIDTHS=Object.freeze([256,264]);
export const CAPS=Object.freeze({256:163,264:168});
export function longConfig(){
 return {seeds:Array.from({length:8},(_,i)=>0x4d464101+i),modes:[...MODES],operators:[...RANK_OPERATORS],widths:[...WIDTHS],gatePerSize:8,assessmentPerSize:16,rngDomain:'BFL-native-long-width/1'};
}
export function longFixtures(seed,split,count,hash){
 assert.ok(Number.isSafeInteger(seed)&&['gate','assessment'].includes(split)&&Number.isSafeInteger(count)&&count>0);
 return WIDTHS.flatMap(w=>Array.from({length:count},(_,i)=>Array.from({length:Math.ceil(w/32)},(_,j)=>hash('BFL-native-long-width/1:'+seed+':'+split+':'+w+':'+i+':'+j)).join('').slice(0,2*w)));
}
export function longMapping(fixtures,reference,candidate){
 assert.ok(fixtures.length&&fixtures.length===reference.length&&fixtures.length===candidate.length&&new Set(fixtures).size===fixtures.length);
 const indexes={256:0,264:0};
 const observations=fixtures.map((x,i)=>{
  assert.match(x,/^(?:[a-f0-9]{512}|[a-f0-9]{528})$/);
  const bytes=x.length/2,row=compareEncodings(reference[i],candidate[i]);
  assert.equal(row.referenceTokens,CAPS[bytes]);assert.equal(row.candidateTokens,CAPS[bytes]);
  return {bytes,index:indexes[bytes]++,...row};
 });
 assert.ok(indexes[256]>0&&indexes[256]===indexes[264]);
 return {observations,byWidth:Object.fromEntries(WIDTHS.map(w=>[w,summarizeMapping(observations.filter(o=>o.bytes===w))]))};
}
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
export function longSummary(runs){
 assert.ok(runs.length&&new Set(runs.map(r=>r.seed)).size===runs.length);
 for(const r of runs){
  assert.deepEqual(r.modes.map(m=>m.mode),MODES);
  for(const m of r.modes)assert.deepEqual(m.attempts.map(a=>a.operator),RANK_OPERATORS);
  for(const m of r.modes)for(const [i,a] of m.attempts.entries()){
   assert.deepEqual(a.edit,r.modes[0].attempts[i].edit);
   assert.ok(['qualified','rejected','no-op'].includes(a.status));
  }
 }
 const get=(r,mode,operator)=>r.modes.find(m=>m.mode===mode).attempts.find(a=>a.operator===operator);
 const value=(a,w,k)=>{
  const x=a.mapping.byWidth[w][k];assert.ok(Number.isFinite(x)&&x>=0&&x<=1);return x;
 };
 const metrics=['meanNormalizedDistance','changedFraction'];
 const byMode=Object.fromEntries(MODES.map(mode=>[mode,Object.fromEntries(RANK_OPERATORS.map(operator=>{
  const rows=runs.map(r=>get(r,mode,operator)),ok=rows.filter(a=>a.status==='qualified');
  return [operator,{opportunities:rows.length,qualified:ok.length,rejected:rows.filter(a=>a.status==='rejected').length,noOp:rows.filter(a=>a.status==='no-op').length,sharedIdentity:rows.filter(a=>a.sharedIdentity).length,uniqueQualifiedIds:new Set(ok.map(a=>a.id)).size,byWidth:Object.fromEntries(WIDTHS.map(w=>[w,Object.fromEntries(metrics.map(k=>[k,mean(ok.map(a=>value(a,w,k)))]))]))}];
 }))]));
 const paired=Object.fromEntries([['native-spread','direct'],['native-spread','payload-block-spread'],['direct','payload-block-spread']].map(([control,treatment])=>[treatment+'-minus-'+control,Object.fromEntries(RANK_OPERATORS.map(operator=>[operator,Object.fromEntries(WIDTHS.map(w=>{
  const pairs=runs.map(r=>{
   const a=get(r,control,operator),b=get(r,treatment,operator),ok=a.status==='qualified'&&b.status==='qualified';
   return {seed:r.seed,controlStatus:a.status,treatmentStatus:b.status,distanceDelta:ok?value(b,w,'meanNormalizedDistance')-value(a,w,'meanNormalizedDistance'):null,changedFractionDelta:ok?value(b,w,'changedFraction')-value(a,w,'changedFraction'):null};
  });
  return [w,{pairs,distance:pairedEffects(pairs.map(p=>p.distanceDelta)),changedFraction:pairedEffects(pairs.map(p=>p.changedFractionDelta))}];
 }))]))]));
 return {byMode,paired};
}
