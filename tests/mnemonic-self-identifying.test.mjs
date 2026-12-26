import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SELF_IDENTIFYING_IDS, SELF_IDENTIFYING_SIZES, MANIFEST_SHA256, selfIdentifyingManifest, selfIdentifyingBounds, encodeSyntheticSentence, decodeSyntheticSentence, makeRankBands, frameRank, unframeRank } from '../experiments/mnemonic/self-identifying.mjs';
test('immutable disjoint opening-word profile assignments',()=>{
 const m=selfIdentifyingManifest();
 assert.equal(createHash('sha256').update(JSON.stringify(m)).digest('hex'),MANIFEST_SHA256);
 const words=m.profiles.flatMap(p=>p.graphs.flatMap(g=>g.firstWords));
 assert.equal(new Set(words).size,words.length);
 assert.equal(words.length,206);
 m.profiles[0].graphs[0].firstWords.length=0;
 assert.ok(selfIdentifyingManifest().profiles[0].graphs[0].firstWords.length);
});
test('size bands exhaustive small analogue, exact endpoints, no holes',()=>{
 const b=makeRankBands([1,2],0);
 assert.equal(b[0].end,256n);assert.equal(b[1].offset,256n);assert.equal(b[1].end,65792n);
 for(const band of b)for(let x=0n;x<band.target;x++)assert.deepEqual(unframeRank(b,frameRank(b,band.size,x)),{size:band.size,integer:x});
 assert.throws(()=>unframeRank(b,-1n));
 assert.throws(()=>unframeRank(b,b.at(-1).end));
 assert.throws(()=>frameRank(b,1,256n));
});
test('header-free exact bytes and profile across all sizes and boundary values',()=>{
 for(const id of SELF_IDENTIFYING_IDS)for(const size of SELF_IDENTIFYING_SIZES){
  const bound=selfIdentifyingBounds(id).sizes.find(r=>r.size===size).maxWords;
  for(const bytes of [new Uint8Array(size),new Uint8Array(size).fill(255),Uint8Array.from({length:size},(_,i)=>i%256)]){
   const story=encodeSyntheticSentence(bytes,id),decoded=decodeSyntheticSentence(story);
   assert.equal(decoded.profile,id);assert.deepEqual(decoded.bytes,bytes);
   assert.ok(!story.includes('\n')&&!story.includes(':'));
   assert.ok(story.split(' ').length<=bound);
   assert.equal(encodeSyntheticSentence(bytes,id),story);
   assert.throws(()=>decodeSyntheticSentence(story+' '));
   assert.throws(()=>decodeSyntheticSentence(story.toLowerCase()));
  }
 }
});
test('fixed independently generated SHA256-framed conformance vectors',()=>{
 const vectors=JSON.parse(readFileSync(new URL('../experiments/mnemonic/self-identifying-vectors-v1.json',import.meta.url),'utf8'));
 for(const v of vectors){
  const bytes=Uint8Array.from(Buffer.from(v.bytesHex,'hex'));
  assert.equal(encodeSyntheticSentence(bytes,v.id),v.story);
  assert.deepEqual(decodeSyntheticSentence(v.story),{profile:v.id,bytes});
 }
});
test('invalid or modified framing and old BFM0 syntax rejected',()=>{
 const bytes=new Uint8Array(32).fill(23),s=encodeSyntheticSentence(bytes);
 assert.throws(()=>decodeSyntheticSentence('BFM0:absurd-conditional-en-gb:32\n'+s));
 assert.throws(()=>decodeSyntheticSentence('Unallocatedword '+s.slice(s.indexOf(' ')+1)));
 assert.throws(()=>decodeSyntheticSentence(s.slice(0,-1)));
 assert.throws(()=>encodeSyntheticSentence(new Uint8Array(31)));
 assert.throws(()=>encodeSyntheticSentence(bytes,'unknown'));
 // Modify a valid first word within its own profile; the grammar may reject
 // the new continuation or the checksum must reject the modified rank.
 const roots=selfIdentifyingManifest().profiles.find(p=>p.id==='absurd-conditional-en-gb').graphs[0].firstWords;
 const current=s.split(' ')[0].toLowerCase(),other=roots.find(w=>w!==current);
 const modified=other[0].toUpperCase()+other.slice(1)+s.slice(s.indexOf(' '));
 assert.throws(()=>decodeSyntheticSentence(modified));
});
