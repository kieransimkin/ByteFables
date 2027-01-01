import test from 'node:test';
import assert from 'node:assert/strict';
import {ANCHORS,validateAnchors,anchorFor,densityAudit,createAnchorCodec} from '../experiments/mnemonic/glimmerfable-compact-anchor.mjs';
test('all 32 distinct scene-role cues reachable at both primary widths',()=>{
 assert.ok(validateAnchors());
 for(const bytes of [32,33]){
  const seen=new Set();
  for(let first=0;first<256;first++){
   const payload=first.toString(16).padStart(2,'0')+'00'.repeat(bytes-1);
   assert.deepEqual(anchorFor(payload),ANCHORS.anchors[first>>3]);
   seen.add(anchorFor(payload).words.join(' '));
  }
  assert.equal(seen.size,32);
 }
});
test('malformed or duplicated anchors and unpinned genome rejected',()=>{
 const bad=structuredClone(ANCHORS);bad.anchors[0].words=bad.anchors[1].words;assert.throws(()=>validateAnchors(bad));
 const missing=structuredClone(ANCHORS);missing.anchors.pop();assert.throws(()=>validateAnchors(missing));
 assert.throws(()=>anchorFor('00'));assert.throws(()=>createAnchorCodec({}));
});
test('adventure structurally fails compact gate; anchored control fits but cannot be promoted',()=>{
 const report=densityAudit();
 assert.deepEqual(report.map(x=>[x.bytes,x.frameBits,x.adventureMinimumWords,x.adventureCapacityAtCeiling,x.anchorControlWords]),[[32,288,83,'0',26],[33,296,85,'0',27]]);
 assert.ok(report.every(x=>!x.adventureMeetsCeiling&&x.anchorControlMeetsCeiling&&!x.finalModelEligible));
});
