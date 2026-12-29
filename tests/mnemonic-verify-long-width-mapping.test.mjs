import test from 'node:test';
import assert from 'node:assert/strict';
import {longMapping} from '../experiments/mnemonic/native-long-width.mjs';
import {verifyLongMapping} from '../experiments/mnemonic/verify-long-width-mapping.mjs';
const fixtures=['00'.repeat(256),'ab'.repeat(256),'00'.repeat(264),'ab'.repeat(264)];
const refs=[163,163,168,168].map(n=>Array(n).fill('a').join(' '));
const changed=[refs[0].replace('a','b'),refs[1],refs[2].replace('a','b'),refs[3]+' '];
const mapping=()=>longMapping(fixtures,refs,changed);
test('reconstruct long-width arithmetic including raw-text changes with zero token distance',()=>{
 const m=mapping();assert.deepEqual(verifyLongMapping(m,2),m.byWidth);
 assert.equal(m.byWidth[256].meanNormalizedDistance,1/326);
 assert.equal(m.byWidth[264].meanNormalizedDistance,1/336);
 assert.equal(m.byWidth[264].changedFraction,1);
});
test('reject wrong ordering, widths, counts, caps, flags and distance arithmetic',()=>{
 for(const mutate of [
  m=>m.observations.reverse(),
  m=>m.observations[2].bytes=256,
  m=>m.observations.pop(),
  m=>m.observations[0].referenceTokens=23,
  m=>m.observations[0].exact=true,
  m=>m.observations[0].tokenDistance=-1,
  m=>m.observations[0].normalizedDistance=.9,
  m=>m.byWidth[264].changedFraction=0,
 ]){const m=mapping();mutate(m);assert.throws(()=>verifyLongMapping(m,2));}
 assert.throws(()=>verifyLongMapping(mapping(),0));
});
