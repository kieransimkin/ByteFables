// Exact accounting of the existing recall-distinctiveness predicate.
// Bits: missing pronunciation, near phonemes, cross-clause repeat, vocabulary homophone.
// Equal split of each penalized occurrence is bookkeeping, not causal attribution.
import assert from 'node:assert/strict';
export const RISK_KEYS=Object.freeze(['missingPronunciation','nearPhones','crossClauseRepeat','vocabularyHomophone']);
export function summarizeRiskMasks(masks){
 assert.ok(Array.isArray(masks)&&masks.length===16&&masks.every(x=>Number.isSafeInteger(x)&&x>=0),'Invalid risk histogram');
 const tokens=masks.reduce((a,b)=>a+b,0);
 assert.ok(tokens>0&&Number.isSafeInteger(tokens));
 const marginal=Object.fromEntries(RISK_KEYS.map(k=>[k,0]));
 const allocated=Object.fromEntries(RISK_KEYS.map(k=>[k,0]));
 const exclusive=Object.fromEntries(RISK_KEYS.map(k=>[k,0]));
 for(let mask=1;mask<16;mask++){
  const bits=RISK_KEYS.filter((_,i)=>mask&(1<<i));
  for(const k of bits){marginal[k]+=masks[mask]/tokens;allocated[k]+=masks[mask]/(tokens*bits.length);}
  if(bits.length===1)exclusive[bits[0]]+=masks[mask]/tokens;
 }
 return {tokens,masks:[...masks],clear:masks[0]/tokens,penalty:1-masks[0]/tokens,marginal,allocated,exclusive};
}
// Average per-story fractions with equal story weight, matching the panel
// objective, not a token-weighted statistic. Preserve intersections.
export function summarizeRiskStories(rows){
 assert.ok(Array.isArray(rows)&&rows.length>0);
 const maskFractions=Array(16).fill(0),allocated=Object.fromEntries(RISK_KEYS.map(k=>[k,0]));
 const marginal={...allocated},exclusive={...allocated};
 let clear=0,penalty=0;
 for(const row of rows){
  const s=summarizeRiskMasks(row.masks);
  assert.equal(s.tokens,row.tokens);
  clear+=s.clear/rows.length;penalty+=s.penalty/rows.length;
  s.masks.forEach((n,i)=>{maskFractions[i]+=n/s.tokens/rows.length;});
  for(const k of RISK_KEYS)for(const [target,source] of [[allocated,s.allocated],[marginal,s.marginal],[exclusive,s.exclusive]])target[k]+=source[k]/rows.length;
 }
 return {stories:rows.length,clear,penalty,maskFractions,allocated,marginal,exclusive};
}
export function pairedRiskDifferences(reference,candidate){
 assert.equal(reference.length,candidate.length);
 const result={};
 for(const bytes of [32,33]){
  const a=[],b=[];
  reference.forEach((row,i)=>{
   const other=candidate[i];assert.equal(row.fixture,other.fixture);assert.equal(row.bytes,other.bytes);
   if(row.bytes===bytes){a.push(row);b.push(other);}
  });
  const x=summarizeRiskStories(a),y=summarizeRiskStories(b);
  const deltaAllocated=Object.fromEntries(RISK_KEYS.map(k=>[k,y.allocated[k]-x.allocated[k]]));
  const deltaPenalty=y.penalty-x.penalty;
  assert.ok(Math.abs(Object.values(deltaAllocated).reduce((s,v)=>s+v,0)-deltaPenalty)<1e-10,'Risk accounting does not close');
  result[bytes]={reference:x,candidate:y,deltaAllocated,deltaPenalty,deltaRecallDistinctiveness:-deltaPenalty};
 }
 return result;
}
