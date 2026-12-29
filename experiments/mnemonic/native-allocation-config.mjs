// Frozen independent seed cohorts. Preserve the initial report schema and config.
import assert from 'node:assert/strict';
import {MODES} from './native-allocation-summary.mjs';
import {RANK_OPERATORS} from './sparse-rank-operators.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
const starts=Object.freeze({initial:0x4d463f01,replication:0x4d464001});
export function nativeAllocationConfig(profile='initial'){
 assert.ok(Object.hasOwn(starts,profile),'Unknown allocation panel profile');
 return {seeds:Array.from({length:16},(_,i)=>starts[profile]+i),modes:[...MODES],operators:[...RANK_OPERATORS],gatePerSize:32,assessmentPerSize:64,rngDomain:'BFL-native-allocation-panel/1'};
}
export function addAllocationFixtures(seen,profile,hash){
 const config=nativeAllocationConfig(profile);
 for(const seed of config.seeds)for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?config.gatePerSize:config.assessmentPerSize,hash)){
  assert.ok(!seen.has(x),'Repeated public fixture across allocation profiles or splits');
  seen.add(x);
 }
 return seen.size;
}
