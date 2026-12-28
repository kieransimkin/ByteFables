import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {canonicalJSON} from './functional-ir.mjs';
import {syntheticFixtures} from './functional-genome.mjs';
const [dir,ledger]=process.argv.slice(2);
const d=JSON.parse(readFileSync(ledger)),hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{const b=readFileSync(join(dir,p));assert.equal(hash(b),h,p);return JSON.parse(b);};
const r=checked('report.json',d.source.reportSha256),lock=checked('lock.json',d.source.lockSha256),g=checked(d.candidateId+'.genome.json',d.source.candidateFileSha256);
assert.deepEqual(r.lock,lock);assert.equal(hash(canonicalJSON(g)),d.candidateId);assert.equal(lock.referenceId,d.referenceId);assert.equal(lock.candidateId,d.candidateId);
const fixtures=[...syntheticFixtures(0),...d.widths.flatMap(n=>Array.from({length:16},(_,i)=>Array.from({length:Math.ceil(n/32)},(_,j)=>hash('BFL-suffix-qualification/1:'+n+':'+i+':'+j)).join('').slice(0,2*n)))];
assert.equal(hash(JSON.stringify(fixtures)),d.fixtureSha256);assert.equal(lock.fixtureSha256,d.fixtureSha256);assert.equal(fixtures.length,76);
assert.deepEqual(r.models[0].certificate,r.models[1].certificate);
const fall=(n,k)=>{let p=1n;for(let i=0;i<k;i++)p*=n-BigInt(i);return p;};
const choose=(n,k)=>{let p=1n;for(let i=1;i<=k;i++)p=p*BigInt(n-k+i)/BigInt(i);return p;};
for(const [i,m] of r.models.entries()){
 const e=d.models[i],c=m.certificate;assert.equal(m.placement,e.placement);assert.equal(m.id,i?d.candidateId:d.referenceId);assert.equal(c.status,'construction-verified');assert.equal(c.checksumBits,d.checksumBits);assert.deepEqual(c.payloadSizes,d.widths);assert.deepEqual(c.sizes.map(x=>x.maxWords),d.wordCeilings);assert.equal(c.shortWords,2);assert.equal(c.longWords,3);assert.equal(c.shortRadix,String(d.shortRadix));assert.equal(c.longRadix,String(d.longRadix));
 for(const row of c.sizes){let cap=0n;for(let a=0;2*a<=row.maxWords;a++){const b=(row.maxWords-2*a)/3;if(Number.isInteger(b))cap+=choose(a+b,a)*fall(BigInt(d.shortRadix),a)*fall(BigInt(d.longRadix),b);}assert.equal(cap.toString(),row.capacity);const frames=1n<<BigInt(8*(row.size+4));assert.equal(frames.toString(),row.frameCount);assert.ok(cap>=frames);}
 assert.equal(m.validation.status,'tested');assert.equal(m.validation.tests,e.tests);assert.equal(m.validation.mutations,e.storyMutations);assert.equal(m.validation.mutationAccepts,0);
 for(const w of d.widths){const s=m.strata[w];assert.equal(s.fixtures,19);assert.deepEqual(s.frameCorruption['checksum-bit'],{attempted:608,rejected:608,accepted:0});assert.deepEqual(s.frameCorruption['payload-bit'],{attempted:76,rejected:76,accepted:0});assert.deepEqual(s.crossDecode,{attempted:19,rejected:19,samePayload:0,differentPayload:0});}
 for(const [k,v] of [['checksumBitRejections',2432],['payloadBitRejections',304],['crossDecodeRejections',76]])assert.equal(e[k],v);
}
for(const [i,w] of d.widths.entries()){const v=r.nativeMappingByWidth[w];assert.equal(v.n,d.nativeLayoutChange.n);assert.equal(v.changed,d.nativeLayoutChange.changedPerWidth[i]);assert.equal(v.meanNormalizedDistance,d.nativeLayoutChange.meanNormalizedDistance[i]);}
console.log('Verified suffix qualification artifact and exact capacity arithmetic.');
