// Matched surplus-token experiment on public synthetic archived fixtures.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {compileGenome} from './functional-genome.mjs';
import {createParityRecovery,canonicalParity} from './stateful-parity-lexical-recovery.mjs';
import {classify} from './glimmerfable-width-bound-lexical-recovery.mjs';
import {DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export function surplusCandidates(words){
 const candidates=new Set();
 for(let i=0;i+1<words.length;i++)candidates.add([...words.slice(0,i),words[i]+words[i+1],...words.slice(i+2)].join(' '));
 for(let i=0;i<words.length;i++)candidates.add([...words.slice(0,i),...words.slice(i+1)].join(' '));
 return candidates;
}
const [directory,output,width]=process.argv.slice(2),bits=Number(width);
assert.ok(directory&&output&&[8,16,24,32].includes(bits));
const raw=readFileSync(join(directory,'report.json')),report=JSON.parse(raw);
assert.equal(report.schema,'BFL-glimmerfable-syllable-budget/1');assert.equal(report.bits,bits);assert.equal(report.results.length,4);assert.equal(report.finalModelEligible,false);
const KINDS=['extra-outside-vocabulary','extra-in-vocabulary','repeated-word','split-word'],results=[];
for(const arm of report.results){
 assert.equal(arm.status,'canonical-and-words-only-passed');assert.equal(arm.proof.status,'unambiguous');assert.equal(arm.certificate.checksumBits,bits);
 assert.match(arm.id,/^[a-f0-9]{64}$/);
 const genomeRaw=readFileSync(join(directory,arm.id+'.genome.json')),genome=JSON.parse(genomeRaw),c=compileGenome(genome);
 assert.equal(c.id,arm.id);
 const adapter=createParityRecovery(genome),rows=[];
 const vocabulary=new Set(genome.resources.sentences.flatMap(s=>Object.values(s.graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words))));
 let unknown='zzzzzzzz';while(vocabulary.has(unknown))unknown+='z';assert.ok(unknown.length<=64);
 const lex=[...vocabulary].sort();
 for(const size of [32,33]){
  const standard=adapter.forSize(size),surplus=adapter.forSize(size,{surplusRepair:true});
  assert.equal(standard.wordCount,surplus.wordCount);assert.equal(surplus.wordCount,arm.schedule[size===32?0:1]);
  const witnesses=arm.witnesses.filter(w=>w.size===size&&w.index<8);
  assert.deepEqual(witnesses.map(w=>w.index),Array.from({length:8},(_,i)=>i));
  for(const w of witnesses){
   const payload=Array.from({length:Math.ceil(size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+size+':'+w.index+':'+j)).join('').slice(0,size*2);
   assert.equal(sha(w.text),w.textSha256);assert.deepEqual(c.run('encode',[payload]).value,{tag:'some',value:w.text});
   const words=w.text.replaceAll('.','').toLowerCase().split(' '),pos=(w.index*7)%words.length;
   const insert=t=>[...words.slice(0,pos),t,...words.slice(pos)];
   const splitPos=words.findIndex((t,i)=>i>=pos&&t.length>1);
   assert.ok(splitPos>=0||words.some(t=>t.length>1));
   const k=splitPos<0?words.findIndex(t=>t.length>1):splitPos,token=words[k],cut=1+w.index%(token.length-1);
   const variants=[insert(unknown),insert(lex[(w.index*997)%lex.length]),insert(words[pos]),[...words.slice(0,k),token.slice(0,cut),token.slice(cut),...words.slice(k+1)]];
   for(const [i,damaged] of variants.entries()){
    assert.equal(damaged.length,words.length+1);
    const text=damaged.join(' '),baseline=classify(standard.recover(text),payload);
    const result=surplus.recover(text),outcome=classify(result,payload);
    // Exhaust the entire union independently, without vocabulary or grammar
    // pruning. Every candidate is checked by the original canonical VM.
    const candidates=surplusCandidates(damaged),valid=new Set();
    assert.ok(candidates.size<=2*damaged.length-1&&candidates.size<=129);
    for(const candidate of candidates){
     const canonical=canonicalParity(candidate.split(' '),words.length);
     if(canonical===null)continue;
     const decoded=c.run('decode',[canonical]).value;
     if(decoded.tag==='some')valid.add(decoded.value);
     else assert.equal(decoded.tag,'none');
    }
    assert.ok(valid.has(payload));
    assert.equal(result.status,valid.size===1?'repaired-payload':'payload-ambiguous');
    if(valid.size===1)assert.equal(result.payload,payload);
    else assert.ok(!Object.hasOwn(result,'payload'));
    rows.push({size,index:w.index,kind:KINDS[i],baseline,outcome,candidates:candidates.size,validPayloads:valid.size,examinedCandidates:result.examinedCandidates,originalSha256:w.textSha256,damagedSha256:sha(text)});
   }
  }
 }
 const outcomes=ws=>Object.fromEntries(['correct-repair','wrong-repair','payload-ambiguous','no-valid-payload','budget','invalid','correct-direct','wrong-direct'].map(k=>[k,ws.filter(w=>w===k).length]));
 const observed=[];
 for(const size of [32,33])for(const kind of KINDS){
  const ws=rows.filter(w=>w.size===size&&w.kind===kind);assert.equal(ws.length,8);
  observed.push({size,kind,cases:ws.length,baseline:outcomes(ws.map(w=>w.baseline)),surplus:outcomes(ws.map(w=>w.outcome)),candidateComparisons:ws.reduce((n,w)=>n+w.candidates,0),examinedCandidates:ws.reduce((n,w)=>n+w.examinedCandidates,0)});
 }
 results.push({policy:arm.policy,mode:arm.mode,genomeId:arm.id,genomeSha256:sha(genomeRaw),schedule:arm.schedule,observed,rows});
}
const out={schema:'BFL-glimmerfable-surplus-word-recovery/1',bits,sourceRun:53150102812,sourceReportSha256:sha(raw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Explicit opt-in surplus repair. One extra token or split word; complete joint candidate union, expected width supplied. Finite synthetic audit, not a general correction or human recall guarantee.'};
writeFileSync(output,JSON.stringify(out,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({bits,results:results.map(({rows,...r})=>r)},null,2));
