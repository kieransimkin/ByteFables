// Held out from the previous recovery experiments, not from encoding qualification.
// Public synthetic fixtures only; no secret input or production promotion.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome} from './functional-genome.mjs';
import {createStreamedErasureRecovery,STREAMED_ERASURE_LIMIT,countDistinct} from './stateful-parity-streamed-erasure.mjs';
import {canonicalParity} from './stateful-parity-lexical-recovery.mjs';
import {classify} from './glimmerfable-width-bound-lexical-recovery.mjs';
import {DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
export const DOMAIN='BFL-glimmerfable-heldout-erasure/1';
export const INDICES=Object.freeze(Array.from({length:32},(_,i)=>32+i));
const sha=x=>createHash('sha256').update(x).digest('hex');
// Alternate first and second word of the missing tail clause, with a
// common deterministic selector independent of candidate identity.
export function erasurePosition(size,index,wordCount){
 assert.ok([32,33].includes(size)&&INDICES.includes(index));
 assert.ok(Number.isInteger(wordCount)&&wordCount>=4&&wordCount<=64);
 const opening=wordCount%2?3:2,pairs=(wordCount-opening)/2;
 const n=Number.parseInt(sha(DOMAIN+':position:'+size+':'+index).slice(0,8),16);
 return opening+2*(n%pairs)+index%2;
}
export function comparePair(known,unknown){
 assert.ok(['correct-repair','payload-ambiguous','budget'].includes(known.outcome));
 assert.ok(['correct-repair','payload-ambiguous','budget'].includes(unknown.outcome));
 assert.ok(known.census.count<=unknown.census.count);
 if(known.outcome==='budget')assert.equal(unknown.outcome,'budget');
 if(unknown.outcome==='correct-repair')assert.equal(known.outcome,'correct-repair');
 if(known.outcome==='payload-ambiguous')assert.ok(['payload-ambiguous','budget'].includes(unknown.outcome));
}
export function summarize(rows){
 const outcomes=Object.fromEntries(['correct-repair','payload-ambiguous','budget'].map(k=>[k,rows.filter(r=>r.outcome===k).length]));
 assert.equal(Object.values(outcomes).reduce((a,b)=>a+b,0),rows.length);
 assert.ok(rows.length>0);
 return {cases:rows.length,outcomes,candidateCountMinimum:Math.min(...rows.map(r=>r.census.count)),candidateCountMaximumLowerBound:Math.max(...rows.map(r=>r.census.count)),censored:rows.filter(r=>!r.census.exact).length,examinedCandidates:rows.reduce((n,r)=>n+r.examinedCandidates,0),candidateComparisons:rows.reduce((n,r)=>n+r.candidateComparisons,0),totalElapsedMs:rows.reduce((n,r)=>n+r.elapsedMs,0)};
}
function audit(directory,bits){
 const raw=readFileSync(join(directory,'report.json')),report=JSON.parse(raw);
 assert.equal(report.schema,'BFL-glimmerfable-syllable-budget/1');assert.equal(report.bits,bits);assert.equal(report.results.length,4);
 assert.equal(report.finalModelEligible,false);assert.equal(report.selectedModel,null);
 const results=[];
 for(const arm of report.results){
  assert.equal(arm.status,'canonical-and-words-only-passed');assert.equal(arm.proof.status,'unambiguous');assert.equal(arm.certificate.status,'construction-verified');assert.equal(arm.certificate.checksumBits,bits);
  assert.match(arm.id,/^[a-f0-9]{64}$/);
  const genomeRaw=readFileSync(join(directory,arm.id+'.genome.json')),genome=JSON.parse(genomeRaw),c=compileGenome(genome);
  assert.equal(c.id,arm.id);
  const rows=[];
  for(const size of [32,33]){
   const recovery=createStreamedErasureRecovery(genome,size);
   assert.equal(recovery.wordCount,arm.schedule[size===32?0:1]);
   const witnesses=arm.witnesses.filter(w=>w.size===size&&INDICES.includes(w.index));
   assert.deepEqual(witnesses.map(w=>w.index),INDICES);
   for(const w of witnesses){
    const payload=Array.from({length:Math.ceil(size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+size+':'+w.index+':'+j)).join('').slice(0,size*2);
    assert.equal(sha(w.text),w.textSha256);assert.deepEqual(c.run('encode',[payload]).value,{tag:'some',value:w.text});
    const words=w.text.replaceAll('.','').toLowerCase().split(' '),pos=erasurePosition(size,w.index,words.length);
    const erased=words.filter((_,i)=>i!==pos),text=erased.join(' '),pair=[];
    for(const mode of ['known-position','unknown-position']){
     const position=mode==='known-position'?pos:null;
     const started=performance.now(),{result,stats}=recovery.recover(text,{position}),elapsedMs=performance.now()-started;
     const outcome=classify(result,payload);
     assert.ok(['correct-repair','payload-ambiguous','budget'].includes(outcome),'Unexpected '+outcome);
     const census=result.status==='budget'?{count:result.candidateLowerBound,exact:false}:{count:result.candidateCount,exact:true};
     assert.ok(census.count>=1);
     if(census.exact)assert.ok(census.count<=STREAMED_ERASURE_LIMIT);
     else{assert.equal(census.count,STREAMED_ERASURE_LIMIT+1);assert.equal(result.examinedCandidates,0);}
     if(outcome==='correct-repair'){
      assert.equal(result.payload,payload);
      assert.equal(result.examinedCandidates,census.count);
      assert.deepEqual(c.run('decode',[w.text]).value,{tag:'some',value:payload});
     }else assert.ok(!Object.hasOwn(result,'payload'));
     // One preregistered unknown-position witness per arm and size:
     // independently decode the complete bounded distinct stream, including
     // any candidates after the accelerated route's ambiguity early exit.
     let candidateComparisons=0;
     if(w.index===INDICES[0]&&position===null){
      const factory=()=>recovery.distinctInsertions(erased,null);
      assert.deepEqual(countDistinct(factory,STREAMED_ERASURE_LIMIT),census);
      if(census.exact){
       const valid=new Set();
       for(const ws of factory()){
        const decoded=c.run('decode',[canonicalParity(ws,words.length)]).value;
        if(decoded.tag==='some')valid.add(decoded.value);
        else assert.equal(decoded.tag,'none');
        candidateComparisons++;
       }
       assert.equal(candidateComparisons,census.count);assert.ok(valid.has(payload));
       assert.equal(result.status,valid.size===1?'repaired-payload':'payload-ambiguous');
      }
     }
     const row={size,index:w.index,mode,position:pos,tailWord:pos%2===(words.length%2)?'first':'second',textSha256:w.textSha256,erasedSha256:sha(text),census,outcome,elapsedMs,examinedCandidates:result.examinedCandidates,cache:stats,candidateComparisons};
     pair.push(row);rows.push(row);
    }
    comparePair(pair[0],pair[1]);
   }
  }
  const observed=[];
  for(const size of [32,33])for(const mode of ['known-position','unknown-position'])for(const tailWord of ['first','second']){
   const ws=rows.filter(r=>r.size===size&&r.mode===mode&&r.tailWord===tailWord);assert.equal(ws.length,16);
   observed.push({size,mode,tailWord,...summarize(ws)});
  }
  assert.equal(rows.length,128);
  results.push({policy:arm.policy,mode:arm.mode,genomeId:arm.id,genomeSha256:sha(genomeRaw),schedule:arm.schedule,observed,rows});
 }
 return {schema:DOMAIN,bits,sourceRun:53150102812,sourceReportSha256:sha(raw),indices:INDICES,limit:STREAMED_ERASURE_LIMIT,results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Archived public encoding witnesses 32–63, held out from earlier recovery panels. One no-hint tail erasure per witness, tested in two matched position conditions. Deterministic synthetic panel, no human recall or population success claim.'};
}
function main(){
 const [directory,output,width]=process.argv.slice(2),bits=Number(width);
 assert.ok(directory&&output&&[8,16,24,32].includes(bits));
 const out=audit(directory,bits);
 writeFileSync(output,JSON.stringify(out,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:out.results.map(({rows,...r})=>r)},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
