import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {canonicalJSON} from './functional-ir.mjs';
import {syntheticFixtures} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {makePayloadBlockCandidate} from './payload-block-candidate.mjs';
const dir=process.argv[2],l=JSON.parse(readFileSync(new URL('../../docs/research-paper/native-payload-block-qualification-results-v1.json',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex'),read=n=>readFileSync(join(dir,n)),checked=(n,h)=>{const b=read(n);assert.equal(hash(b),h,n);return JSON.parse(b);};
const r=checked('report.json',l.source.reportSha256),lock=checked('lock.json',l.source.lockSha256);
assert.equal(r.schema,'BFL-native-payload-block-qualification/1');assert.deepEqual(r.lock,lock);
assert.deepEqual(lock.models,l.models.map(({mode,id})=>({mode,id})));
assert.equal(lock.referenceId,l.models[0].id);assert.equal(lock.referenceFileSha256,l.models[0].fileSha256);
const fixtures=[...syntheticFixtures(0),...l.widths.flatMap(size=>Array.from({length:16},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>hash('BFL-native-payload-block-qualification/1:'+size+':'+i+':'+j)).join('').slice(0,2*size)))];
assert.equal(new Set(fixtures).size,76);assert.equal(hash(JSON.stringify(fixtures)),l.fixtureSha256);assert.equal(lock.fixtureSha256,l.fixtureSha256);
const files=l.models.map(m=>m.id+'.genome.json');
assert.deepEqual(readdirSync(dir).sort(),['report.json','lock.json',...files].sort());
const counts=Object.fromEntries(Object.keys(l.counts).map(k=>[k,0]));
assert.equal(r.models.length,l.models.length);
const ref=checked(files[0],l.models[0].fileSha256);
for(const [i,m] of l.models.entries()){
 const a=r.models[i],g=checked(files[i],m.fileSha256);
 assert.equal(hash(canonicalJSON(g)),m.id);assert.equal(a.id,m.id);assert.equal(a.mode,m.mode);
 if(i)assert.deepEqual(g,makePayloadBlockCandidate(ref,m.mode));
 assert.deepEqual(verifyConstruction(g),a.certificate);assert.equal(a.certificate.status,'construction-verified');assert.equal(a.certificate.checksumBits,l.checksumBits);
 assert.equal(a.certificate.shortRadix,l.shortRadix);assert.equal(a.certificate.longRadix,l.longRadix);
 assert.deepEqual(a.certificate.sizes.map(s=>s.size),l.widths);assert.deepEqual(a.certificate.sizes.map(s=>s.maxWords),l.caps);
 assert.equal(a.validation.status,'tested');assert.equal(a.validation.tests,76);assert.equal(a.validation.mutations,m.mutations);
 counts.recovery+=a.validation.tests;counts.ordinaryMutation+=a.validation.mutations;counts.acceptedCorruptions+=a.validation.mutationAccepts;
 for(const [j,w] of l.widths.entries()){
  const s=a.strata[w],c=a.certificate.sizes[j];assert.equal(s.capacity,c.capacity);assert.equal(s.fixtures,19);assert.equal(s.boundaryChecks,m.boundaryChecks[j]);assert.equal(s.holeChecks,m.holeChecks[j]);counts.boundary+=s.boundaryChecks;counts.holes+=s.holeChecks;
  for(const [kind,n,key] of [['checksum-bit',32,'checksumBit'],['payload-bit',4,'payloadBit']]){assert.deepEqual(s.corruption[kind],{attempted:19*n,rejected:19*n,accepted:0});counts[key]+=s.corruption[kind].attempted;}
  if(i){const x=r.mapping[m.mode][w];assert.deepEqual([x.n,x.exact,x.changed,x.changedFraction],[19,0,19,1]);assert.ok(Math.abs(x.meanNormalizedDistance-l.mapping[m.mode][j])<1e-12);}
 }
}
assert.equal(r.cross.length,6);
for(const a of l.models)for(const b of l.models.filter(m=>m!==a)){
 const rows=r.cross.filter(x=>x.from===a.mode&&x.to===b.mode);assert.equal(rows.length,1);
 for(const w of l.widths){assert.deepEqual(rows[0].byWidth[w],{attempted:19,rejected:19,samePayload:0,differentPayload:0});counts.crossDecode+=19;}
}
assert.deepEqual(counts,l.counts);console.log('Verified native payload-block qualification ledger.');
