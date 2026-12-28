// Qualification of the actual suffix construction on fresh public fixtures.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {compileGenome,validateCandidate,syntheticFixtures,SIZES} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {makeSuffixCandidate} from './suffix-candidate.mjs';
import {compareEncodings,summarizeMapping} from './encoding-stability.mjs';
const [input,out]=process.argv.slice(2);assert.ok(input&&out,'Usage: qualify-suffix-candidate.mjs FROZEN OUT');
const hash=x=>createHash('sha256').update(x).digest('hex');
const raw=readFileSync(join(input,'minimized-mixed.genome.json'));assert.equal(hash(raw),'2bbdaeda614f2b9757aee12c733b5cb3144416656393677e510aae94205cc77f');
const reference=JSON.parse(raw),candidate=makeSuffixCandidate(reference);
assert.equal(canonicalJSON(reference.resources),canonicalJSON(candidate.resources));
const ref=compileGenome(reference),suffix=compileGenome(candidate);assert.equal(ref.id,'b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117');assert.notEqual(ref.id,suffix.id);
const fixtures=[...syntheticFixtures(0),...SIZES.flatMap(size=>Array.from({length:16},(_,i)=>{
 const key='BFL-suffix-qualification/1:'+size+':'+i;
 return Array.from({length:Math.ceil(size/32)},(_,j)=>hash(key+':'+j)).join('').slice(0,2*size);
}))];assert.equal(new Set(fixtures).size,fixtures.length);
mkdirSync(out,{recursive:true});
const lock={schema:'BFL-suffix-qualification-lock/1',referenceId:ref.id,candidateId:suffix.id,referenceFileSha256:hash(raw),fixtureSha256:hash(JSON.stringify(fixtures)),fixturesPerWidth:19};
writeFileSync(join(out,'lock.json'),JSON.stringify(lock,null,2)+'\n',{flag:'wx'});
const caps=[23,24,163,168],results=[];
const expectedNone={tag:'none'};
const native=(codec,x)=>{const r=codec.run('encode',[x]).value;assert.equal(r.tag,'some');assert.deepEqual(codec.run('decode',[r.value]).value,{tag:'some',value:x});return r.value;};
function frameProbe(codec,placement,payload){
 const size=BigInt(payload.length/2),tag=codec.run('checksum',[payload]).value;assert.match(tag,/^[a-f0-9]{8}$/);
 const frame=BigInt('0x'+(placement==='prefix'?tag+payload:payload+tag)),words=codec.run('wordsFor',[size]).value;
 const shifts=placement==='prefix'?Number(size)*8:0,bodyShift=placement==='prefix'?0:32;
 const trials=[...Array.from({length:32},(_,i)=>({kind:'checksum-bit',bit:shifts+i})),...[0,7,Math.floor(Number(size)*8/2),Number(size)*8-1].map(i=>({kind:'payload-bit',bit:bodyShift+i}))];
 const counts={'checksum-bit':{attempted:0,rejected:0,accepted:0},'payload-bit':{attempted:0,rejected:0,accepted:0}};
 for(const {kind,bit} of trials){
  const corrupt=frame^(1n<<BigInt(bit)),rank=codec.run('mapRank',[size,corrupt]).value;
  const story=codec.run('mixUnrank',[words,rank]).value;assert.equal(story.tag,'some');
  assert.deepEqual(codec.run('mixRank',[words,story.value]).value,{tag:'some',value:rank});
  assert.deepEqual(codec.run('unmapRank',[size,rank]).value,{tag:'some',value:corrupt});
  const decoded=codec.run('decode',[story.value]).value;const row=counts[kind];row.attempted++;
  if(decoded.tag==='none')row.rejected++;else {assert.equal(decoded.tag,'some');row.accepted++;assert.deepEqual(codec.run('encode',[decoded.value]).value,story);}
 }
 return counts;
}
const byWidth=Object.fromEntries(SIZES.map(n=>[n,[]]));
for(const [placement,g,codec,other] of [['prefix',reference,ref,suffix],['suffix',candidate,suffix,ref]]){
 const cert=verifyConstruction(g);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);assert.deepEqual(cert.sizes.map(r=>r.maxWords),caps);
 const validation=validateCandidate(g,{fixtures});assert.equal(validation.status,'tested',validation.reason);assert.equal(validation.tests,fixtures.length);assert.equal(validation.mutationAccepts,0);
 const strata={};
 for(const size of SIZES){
  const subset=fixtures.filter(x=>x.length/2===size),counts={'checksum-bit':{attempted:0,rejected:0,accepted:0},'payload-bit':{attempted:0,rejected:0,accepted:0}},cross={attempted:0,rejected:0,samePayload:0,differentPayload:0};
  for(const x of subset){
   const text=native(codec,x);assert.equal(text.split(' ').length,caps[SIZES.indexOf(size)]);
   const r=frameProbe(codec,placement,x);
   for(const k of Object.keys(counts))for(const field of Object.keys(counts[k]))counts[k][field]+=r[k][field];
   const back=other.run('decode',[text]).value;cross.attempted++;
   if(back.tag==='none')cross.rejected++;else{assert.equal(back.tag,'some');cross[back.value===x?'samePayload':'differentPayload']++;}
   if(placement==='suffix')byWidth[size].push(compareEncodings(native(ref,x),text));
  }
  assert.equal(counts['checksum-bit'].accepted,0);
  assert.equal(counts['payload-bit'].accepted,0);
  assert.equal(cross.differentPayload,0);assert.equal(cross.samePayload,0);
  strata[size]={fixtures:subset.length,frameCorruption:counts,crossDecode:cross};
 }
 results.push({placement,id:codec.id,certificate:cert,validation,strata});
}
writeFileSync(join(out,suffix.id+'.genome.json'),JSON.stringify(candidate,null,2)+'\n',{flag:'wx'});
writeFileSync(join(out,'report.json'),JSON.stringify({schema:'BFL-suffix-qualification/1',lock,models:results,nativeMappingByWidth:Object.fromEntries(SIZES.map(n=>[n,summarizeMapping(byWidth[n])])),limitations:'New distinct experimental genome; all checks are finite except the recognized construction inverse and capacity certificate. No proof of universal corruption detection, cross-version compatibility, human memory or promotion.'},null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({lock,models:results.map(({placement,id,validation,strata})=>({placement,id,validation,strata}))},null,2));
