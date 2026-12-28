// Width-stratified baseline-relative objectives. No holdout inputs.
import assert from 'node:assert/strict';
import {ALL_GOALS} from './matched-fitness-search.mjs';
export function widthSelection(candidate,reference,policy){
 assert.ok(['pooled','worst-width'].includes(policy),'Unknown width selection policy');
 const scores={};
 for(const key of ALL_GOALS){
  const deltas=[32,33].map(bytes=>{
   const a=candidate.bySize?.[bytes]?.[key],b=reference.bySize?.[bytes]?.[key];
   assert.ok([a,b].every(x=>Number.isFinite(x)&&x>=0&&x<=1),'Missing or invalid width score');
   return a-b;
  });
  const d=policy==='pooled'?(deltas[0]+deltas[1])/2:Math.min(...deltas);
  // Monotonic map of [-1,1] into the existing Pareto scorer's [0,1].
  scores[key]=(1+d)/2;
 }
 return scores;
}
export function widthDeltas(candidate,reference){
 widthSelection(candidate,reference,'worst-width'); // validate both inputs
 return Object.fromEntries([32,33].map(bytes=>[bytes,Object.fromEntries(ALL_GOALS.map(k=>[k,candidate.bySize[bytes][k]-reference.bySize[bytes][k]]))]));
}

// A finite selection-only semantic floor, not a certificate or holdout claim.
export function semanticFloor(candidate,reference){
 const delta=widthDeltas(candidate,reference);
 return [32,33].every(bytes=>delta[bytes].semanticDistinctiveness>=-1e-12);
}
