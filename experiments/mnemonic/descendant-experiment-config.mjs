// Predeclared profiles for the identical descendant-only search.
import assert from 'node:assert/strict';
import {makePublicFixtures} from './matched-fitness-search.mjs';
const seeds=Object.freeze({initial:Object.freeze([0x4d463b01,0x4d463b02,0x4d463b03,0x4d463b04]),replication:Object.freeze(Array.from({length:8},(_,i)=>0x4d463c01+i))});
export function descendantConfig(profile='initial'){
 assert.ok(Object.hasOwn(seeds,profile),'Unknown descendant experiment profile');
 return {seeds:[...seeds[profile]],generations:3,selectionPerSize:32,holdoutPerSize:64,layouts:['suffix'],policies:['local-random','local-semantic'],objectives:['quality','quality-stability'],parentReference:true,descendantLimit:2};
}
export function verifyDescendantFixtureDisjointness(hash){
 const seen=new Set();
 for(const profile of ['initial','replication']){
  const c=descendantConfig(profile);
  for(const seed of c.seeds)for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?c.selectionPerSize:c.holdoutPerSize,hash)){
   assert.ok(!seen.has(x),'Repeated public fixture across descendant profiles or splits');seen.add(x);
  }
 }
 return seen.size;
}
