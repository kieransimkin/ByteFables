// Public synthetic witnesses; explicit erasure-only operation, not normal decoding.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {compileGenome} from './functional-genome.mjs';
import {createErasureRecovery,CENSUS_LIMIT} from './stateful-parity-erasure.mjs';
import {classify} from './glimmerfable-width-bound-lexical-recovery.mjs';
import {DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const [directory,output,width]=process.argv.slice(2),bits=Number(width);
assert.ok(directory&&output&&[8,16,24,32].includes(bits));
const raw=readFileSync(join(directory,'report.json')),report=JSON.parse(raw);
assert.equal(report.schema,'BFL-glimmerfable-syllable-budget/1');assert.equal(report.bits,bits);assert.equal(report.results.length,4);
assert.equal(report.finalModelEligible,false);
const results=[];
const HINTS=['none','length','initial','initial-length','two-initials'];
for(const arm of report.results){
 assert.equal(arm.status,'canonical-and-words-only-passed');assert.equal(arm.proof.status,'unambiguous');assert.equal(arm.certificate.checksumBits,bits);
 assert.match(arm.id,/^[a-f0-9]{64}$/);
 const genomeRaw=readFileSync(join(directory,arm.id+'.genome.json')),genome=JSON.parse(genomeRaw),c=compileGenome(genome);
 assert.equal(c.id,arm.id);
 const rows=[];
 for(const size of [32,33]){
  const r=createErasureRecovery(genome,size);
  const witnesses=arm.witnesses.filter(w=>w.size===size&&w.index<8);
  assert.deepEqual(witnesses.map(w=>w.index),Array.from({length:8},(_,i)=>i));
  assert.equal(r.wordCount,arm.schedule[size===32?0:1]);
  for(const w of witnesses){
   const payload=Array.from({length:Math.ceil(size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+size+':'+w.index+':'+j)).join('').slice(0,size*2);
   assert.equal(sha(w.text),w.textSha256);assert.deepEqual(c.run('encode',[payload]).value,{tag:'some',value:w.text});
   const words=w.text.replaceAll('.','').toLowerCase().split(' ');
   const opening=words.length%2?3:2;
   for(const [location,pos] of [['opening',w.index%opening],['tail',opening+(w.index*7)%(words.length-opening)]]){
    const erased=words.filter((_,i)=>i!==pos);
    for(const mode of ['known-position','unknown-position']){
     for(const hintKind of HINTS){
     const word=words[pos];
     const hint=hintKind==='none'?null:hintKind==='length'?{length:word.length}:hintKind==='initial'?{prefix:word[0]}:hintKind==='initial-length'?{prefix:word[0],length:word.length}:{prefix:word.slice(0,2)};
     const options={position:mode==='known-position'?pos:null,hint};
     const census=r.census(erased,options);assert.ok(census.count>=1);
     const result=r.recover(erased.join(' '),options),outcome=classify(result,payload);
     assert.equal(result.status==='budget',census.count>256);
     assert.ok(outcome!=='wrong-repair'&&outcome!=='no-valid-payload'&&outcome!=='invalid');
     const {payload:discard,...details}=result;
     rows.push({size,index:w.index,location,pos,mode,hintKind,hint,textSha256:w.textSha256,erasedSha256:sha(erased.join(' ')),census,outcome,...details});
     }
    }
   }
  }
 }
 // More accurate supplied constraints may only remove candidates. Exact or
 // censored counts are treated as lower bounds where necessary.
 for(const row of rows){
  const base=rows.find(x=>x.size===row.size&&x.index===row.index&&x.location===row.location&&x.mode===row.mode&&x.hintKind==='none');
  assert.ok(base&&row.census.count<=base.census.count);
 }
 const observed=[];
 for(const size of [32,33])for(const location of ['opening','tail'])for(const mode of ['known-position','unknown-position'])for(const hintKind of HINTS){
  const ws=rows.filter(w=>w.size===size&&w.location===location&&w.mode===mode&&w.hintKind===hintKind);assert.equal(ws.length,8);
  observed.push({size,location,mode,hintKind,cases:ws.length,minimum:Math.min(...ws.map(w=>w.census.count)),maximum:Math.max(...ws.map(w=>w.census.count)),meanLowerBound:ws.reduce((n,w)=>n+w.census.count,0)/ws.length,censored:ws.filter(w=>!w.census.exact).length,outcomes:Object.fromEntries(['correct-repair','payload-ambiguous','budget'].map(k=>[k,ws.filter(w=>w.outcome===k).length]))});
 }
 results.push({policy:arm.policy,mode:arm.mode,genomeId:arm.id,genomeSha256:sha(genomeRaw),schedule:arm.schedule,observed,rows});
}
const out={schema:'BFL-glimmerfable-erasure-hints/1',bits,sourceRun:53150102812,hintKinds:HINTS,sourceReportSha256:sha(raw),censusLimit:CENSUS_LIMIT,results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Explicit one-word erasure with supplied expected payload width. Known position and exact remembered spelling/length hints are additional inputs. Synthetic hints are always correct, not evidence of human recollection. Grammar candidates capped before checksum decoding; separate census is bounded. Finite synthetic panel, no production or general recovery claim.'};
writeFileSync(output,JSON.stringify(out,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({bits,results:results.map(({rows,...r})=>r)},null,2));
