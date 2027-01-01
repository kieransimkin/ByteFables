// Public synthetic witnesses; explicit erasure-only operation, not normal decoding.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {compileGenome} from './functional-genome.mjs';
import {createErasureRecovery,EXTENDED_ERASURE_LIMIT,CENSUS_LIMIT} from './stateful-parity-erasure.mjs';
import {createCachedExtendedErasureRecovery} from './stateful-parity-cached-decoder.mjs';
import {createStreamedErasureRecovery,STREAMED_ERASURE_LIMIT} from './stateful-parity-streamed-erasure.mjs';
import {canonicalParity} from './stateful-parity-lexical-recovery.mjs';
import {classify} from './glimmerfable-width-bound-lexical-recovery.mjs';
import {DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const [directory,output,width]=process.argv.slice(2),bits=Number(width);
assert.ok(directory&&output&&[8,16,24,32].includes(bits));
const raw=readFileSync(join(directory,'report.json')),report=JSON.parse(raw);
assert.equal(report.schema,'BFL-glimmerfable-syllable-budget/1');assert.equal(report.bits,bits);assert.equal(report.results.length,4);
assert.equal(report.finalModelEligible,false);
const results=[];
for(const arm of report.results){
 assert.equal(arm.status,'canonical-and-words-only-passed');assert.equal(arm.proof.status,'unambiguous');assert.equal(arm.certificate.checksumBits,bits);
 assert.match(arm.id,/^[a-f0-9]{64}$/);
 const genomeRaw=readFileSync(join(directory,arm.id+'.genome.json')),genome=JSON.parse(genomeRaw),c=compileGenome(genome);
 assert.equal(c.id,arm.id);
 const rows=[];
 for(const size of [32,33]){
  const r=createErasureRecovery(genome,size),cached=createCachedExtendedErasureRecovery(genome,size),same=createStreamedErasureRecovery(genome,size,{maxCandidates:EXTENDED_ERASURE_LIMIT}),wide=createStreamedErasureRecovery(genome,size);
  assert.ok([cached,same,wide].every(x=>x.wordCount===r.wordCount));
  const witnesses=arm.witnesses.filter(w=>w.size===size&&w.index<2);
  assert.deepEqual(witnesses.map(w=>w.index),Array.from({length:2},(_,i)=>i));
  assert.equal(r.wordCount,arm.schedule[size===32?0:1]);
  for(const w of witnesses){
   const payload=Array.from({length:Math.ceil(size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+size+':'+w.index+':'+j)).join('').slice(0,size*2);
   assert.equal(sha(w.text),w.textSha256);assert.deepEqual(c.run('encode',[payload]).value,{tag:'some',value:w.text});
   const words=w.text.replaceAll('.','').toLowerCase().split(' ');
   const opening=words.length%2?3:2;
   for(const [location,pos] of [['tail',opening+(w.index*7)%(words.length-opening)]]){
    const erased=words.filter((_,i)=>i!==pos);
    for(const mode of ['unknown-position']){
     const options={position:mode==='known-position'?pos:null};
     const census=r.census(erased,options);assert.ok(census.count>=1);
     const text=erased.join(' '),started=performance.now(),baseline=cached.recover(text,options),baselineMs=performance.now()-started;
     const sameStart=performance.now(),equal=same.recover(text,options),sameMs=performance.now()-sameStart;
     assert.deepEqual(equal,baseline);
     const wideStart=performance.now(),fast=wide.recover(text,options),wideMs=performance.now()-wideStart;
     const result=fast.result,outcome=classify(result,payload),baselineOutcome=classify(baseline.result,payload);
     assert.equal(baseline.result.status==='budget',census.count>EXTENDED_ERASURE_LIMIT);
     assert.equal(result.status==='budget',census.count>STREAMED_ERASURE_LIMIT);
     if(baseline.result.status!=='budget')assert.deepEqual(fast,baseline);
     assert.ok(!['wrong-repair','no-valid-payload','invalid'].includes(outcome));
     // Independent bounded Set reference in the audit only, not the new
     // recovery path. Compare the exact ordered union and every decoded
     // candidate, even after a safe ambiguity rejection.
     let compared=0;
     if(census.exact&&census.count<=STREAMED_ERASURE_LIMIT){
      const seen=new Set(),session=cached.session(),valid=new Set();
      const stream=wide.distinctInsertions(erased,null);
      for(const ws of cached.insertions(erased,null)){
       const key=ws.join(' ');if(seen.has(key))continue;seen.add(key);
       assert.ok(seen.size<=STREAMED_ERASURE_LIMIT);
       assert.deepEqual(stream.next(),{value:ws,done:false});
       const canonical=c.run('decode',[canonicalParity(ws,r.wordCount)]).value;
       assert.deepEqual(session.decodeWords(ws),canonical);
       if(canonical.tag==='some')valid.add(canonical.value);
       compared++;
      }
      assert.equal(stream.next().done,true);assert.equal(compared,census.count);
      assert.ok(valid.has(payload));
      assert.equal(result.status,valid.size===1?'repaired-payload':'payload-ambiguous');
     }
     const {payload:discard,...details}=result;
     rows.push({size,index:w.index,location,pos,mode,textSha256:w.textSha256,erasedSha256:sha(text),census,baselineOutcome,outcome,baselineMs,sameMs,wideMs,cache:fast.stats,compared,...details});
    }
   }
  }
 }
 const observed=[];
 for(const size of [32,33])for(const location of ['tail'])for(const mode of ['unknown-position']){
  const ws=rows.filter(w=>w.size===size&&w.location===location&&w.mode===mode);assert.equal(ws.length,2);
  observed.push({size,location,mode,cases:ws.length,minimum:Math.min(...ws.map(w=>w.census.count)),maximum:Math.max(...ws.map(w=>w.census.count)),censored:ws.filter(w=>!w.census.exact).length,baselineOutcomes:Object.fromEntries(['correct-repair','payload-ambiguous','budget'].map(k=>[k,ws.filter(w=>w.baselineOutcome===k).length])),baselineElapsedMs:ws.reduce((n,w)=>n+w.baselineMs,0),sameCapElapsedMs:ws.reduce((n,w)=>n+w.sameMs,0),streamedElapsedMs:ws.reduce((n,w)=>n+w.wideMs,0),cacheHits:ws.reduce((n,w)=>n+w.cache.hits,0),cacheMisses:ws.reduce((n,w)=>n+w.cache.misses,0),candidateComparisons:ws.reduce((n,w)=>n+w.compared,0),examinedCandidates:ws.reduce((n,w)=>n+w.examinedCandidates,0),outcomes:Object.fromEntries(['correct-repair','payload-ambiguous','budget'].map(k=>[k,ws.filter(w=>w.outcome===k).length]))});
 }
 results.push({policy:arm.policy,mode:arm.mode,genomeId:arm.id,genomeSha256:sha(genomeRaw),schedule:arm.schedule,observed,rows});
}
const out={schema:'BFL-glimmerfable-streamed-erasure/1',bits,sourceRun:53150102812,standardLimit:256,extendedLimit:EXTENDED_ERASURE_LIMIT,streamedLimit:STREAMED_ERASURE_LIMIT,sourceReportSha256:sha(raw),censusLimit:CENSUS_LIMIT,results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Explicit unknown-position single-erasure experiment; same-cap equality and wider bounded streaming, independent canonical candidate comparisons. No persisted candidate collection in streamed path; bounded rank cache remains. Synthetic panel, no universal recovery guarantee.'};
writeFileSync(output,JSON.stringify(out,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({bits,results:results.map(({rows,...r})=>r)},null,2));
