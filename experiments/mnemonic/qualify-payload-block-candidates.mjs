// Fresh native qualification; neither allocation is promoted by finite checks.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {compileGenome,validateCandidate,syntheticFixtures,SIZES} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {makePayloadBlockCandidate,NATIVE_BLOCK_MODES} from './payload-block-candidate.mjs';
import {allocateRank,invertRank} from './checksum-rank-blocks.mjs';
import {compareEncodings,summarizeMapping} from './encoding-stability.mjs';
const [input,out]=process.argv.slice(2);assert.ok(input&&out,'Usage: qualify-payload-block-candidates.mjs QUALIFIED_SUFFIX OUT');
const hash=x=>createHash('sha256').update(x).digest('hex');
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/suffix-qualification-results-v1.json',import.meta.url)));
const raw=readFileSync(join(input,ledger.candidateId+'.genome.json'));assert.equal(hash(raw),ledger.source.candidateFileSha256);
assert.equal(hash(readFileSync(join(input,'report.json'))),ledger.source.reportSha256);
const reference=JSON.parse(raw),ref=compileGenome(reference);assert.equal(ref.id,ledger.candidateId);
const models=[{mode:'native-spread',genome:reference,codec:ref},...NATIVE_BLOCK_MODES.map(mode=>{
 const genome=makePayloadBlockCandidate(reference,mode),codec=compileGenome(genome);
 assert.equal(canonicalJSON(genome.resources),canonicalJSON(reference.resources));
 for(const f of reference.program.functions.filter(f=>!['mapRank','unmapRank'].includes(f.name)))assert.deepEqual(genome.program.functions.find(x=>x.name===f.name),f);
 return {mode,genome,codec};
})];
assert.equal(new Set(models.map(m=>m.codec.id)).size,models.length);
const fixtures=[...syntheticFixtures(0),...SIZES.flatMap(size=>Array.from({length:16},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>hash('BFL-native-payload-block-qualification/1:'+size+':'+i+':'+j)).join('').slice(0,2*size)))];
assert.equal(new Set(fixtures).size,76);
mkdirSync(out,{recursive:true});
const lock={schema:'BFL-native-payload-block-lock/1',referenceId:ref.id,referenceFileSha256:hash(raw),fixtureSha256:hash(JSON.stringify(fixtures)),models:models.map(({mode,codec})=>({mode,id:codec.id}))};
writeFileSync(join(out,'lock.json'),JSON.stringify(lock,null,2)+'\n',{flag:'wx'});
const caps=[23,24,163,168],Q=1n<<32n,none={tag:'none'},some=value=>({tag:'some',value});
const result=[],nativeTexts=new Map();
for(const {mode,genome,codec} of models){
 const certificate=verifyConstruction(genome);
 assert.equal(certificate.status,'construction-verified',certificate.reason);
 assert.equal(certificate.checksumBits,32);assert.deepEqual(certificate.sizes.map(r=>r.maxWords),caps);
 if(mode!=='native-spread'){
  assert.equal(certificate.scheme,'mixed-width-distinct-permutation+'+mode);
  // Recognizer must reject a changed inverse or checksum, not just a family name.
  for(const [name,body] of [['unmapRank',{op:'some',value:{op:'nat',value:'0'}}],['checksum',{op:'bytes',value:'00000000'}]]){
   const tampered=structuredClone(genome);tampered.program.functions.find(f=>f.name===name).body=body;
   assert.equal(verifyConstruction(tampered).status,'unproved');
  }
 }
 const validation=validateCandidate(genome,{fixtures});assert.equal(validation.status,'tested',validation.reason);assert.equal(validation.tests,76);assert.equal(validation.mutationAccepts,0);
 const strata={},texts=new Map();
 for(const size of SIZES){
  const s=BigInt(size),P=1n<<(s*8n),T=P*Q,words=codec.run('wordsFor',[s]).value,C=codec.run('mixCapacity',[words]).value,B=C/Q;
  assert.ok(C>=T&&B>=P);let boundaryChecks=0,holeChecks=0;
  if(mode!=='native-spread'){
   for(const p of [0n,1n,P/2n,P-1n])for(const t of [0n,1n,Q-1n]){
    const x=p*Q+t,r=codec.run('mapRank',[s,x]).value;
    assert.equal(r,allocateRank(mode,C,P,Q,x));assert.deepEqual(codec.run('unmapRank',[s,r]).value,some(x));
    assert.equal(invertRank(mode,C,P,Q,r),x);boundaryChecks++;
   }
   const holes=[C];
   if(mode==='direct'&&T<C)holes.push(T,C-1n);
   if(mode==='payload-block-spread'){if(B>P)holes.push((B-1n)*Q,B*Q-1n);if(B*Q<C)holes.push(B*Q,C-1n);}
   for(const r of new Set(holes)){assert.equal(invertRank(mode,C,P,Q,r),null);assert.deepEqual(codec.run('unmapRank',[s,r]).value,none);holeChecks++;}
  }
  const subset=fixtures.filter(x=>x.length/2===size),corruption={'checksum-bit':{attempted:0,rejected:0,accepted:0},'payload-bit':{attempted:0,rejected:0,accepted:0}};
  for(const x of subset){
   const tag=codec.run('checksum',[x]).value;assert.equal(tag,hash(Buffer.concat([Buffer.from('BFL/0:'+codec.id),Buffer.from(x,'hex')])).slice(0,8));
   const frame=BigInt('0x'+x+tag),rank=codec.run('mapRank',[s,frame]).value;
   if(mode!=='native-spread')assert.equal(rank,allocateRank(mode,C,P,Q,frame));
   const text=codec.run('encode',[x]).value;assert.equal(text.tag,'some');assert.equal(text.value.split(' ').length,caps[SIZES.indexOf(size)]);
   assert.deepEqual(codec.run('mixUnrank',[words,rank]).value,text);assert.deepEqual(codec.run('decode',[text.value]).value,some(x));texts.set(x,text.value);
   for(const [kind,bits] of [['checksum-bit',Array.from({length:32},(_,i)=>i)],['payload-bit',[0,7,Math.floor(size*8/2),size*8-1].map(i=>i+32)]]){
    for(const bit of bits){
     const changed=frame^(1n<<BigInt(bit)),r=codec.run('mapRank',[s,changed]).value;
     if(mode!=='native-spread')assert.equal(r,allocateRank(mode,C,P,Q,changed));
     const story=codec.run('mixUnrank',[words,r]).value;assert.equal(story.tag,'some');
     assert.deepEqual(codec.run('mixRank',[words,story.value]).value,some(r));assert.deepEqual(codec.run('unmapRank',[s,r]).value,some(changed));
     const decoded=codec.run('decode',[story.value]).value;corruption[kind].attempted++;
     if(decoded.tag==='none')corruption[kind].rejected++;else{corruption[kind].accepted++;assert.equal(decoded.tag,'some');}
    }
   }
  }
  for(const c of Object.values(corruption))assert.equal(c.accepted,0);
  strata[size]={fixtures:subset.length,capacity:C.toString(),boundaryChecks,holeChecks,corruption};
 }
 nativeTexts.set(mode,texts);
 writeFileSync(join(out,codec.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 result.push({mode,id:codec.id,certificate,validation,strata});
 console.log('Qualified '+mode+' '+codec.id);
}
const cross=[];
for(const a of models)for(const b of models.filter(x=>x!==a)){
 const byWidth={};
 for(const size of SIZES){
  const xs=fixtures.filter(x=>x.length/2===size),counts={attempted:xs.length,rejected:0,samePayload:0,differentPayload:0};
  for(const x of xs){const d=b.codec.run('decode',[nativeTexts.get(a.mode).get(x)]).value;if(d.tag==='none')counts.rejected++;else {assert.equal(d.tag,'some');counts[d.value===x?'samePayload':'differentPayload']++;}}
  assert.equal(counts.samePayload+counts.differentPayload,0);byWidth[size]=counts;
 }
 cross.push({from:a.mode,to:b.mode,byWidth});
}
const mapping=Object.fromEntries(NATIVE_BLOCK_MODES.map(mode=>[mode,Object.fromEntries(SIZES.map(size=>[size,summarizeMapping(fixtures.filter(x=>x.length/2===size).map(x=>compareEncodings(nativeTexts.get('native-spread').get(x),nativeTexts.get(mode).get(x))))]))]));
writeFileSync(join(out,'report.json'),JSON.stringify({schema:'BFL-native-payload-block-qualification/1',lock,models:result,cross,mapping,limitations:'Native qualification on public synthetic fixtures; finite corruption trials are not a universal error-detection proof. Migration distances are not within-layout stability. No quality superiority, compatibility or promotion.'},null,2)+'\n',{flag:'wx'});
