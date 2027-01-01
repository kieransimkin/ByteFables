// Reuse archived qualified finite-action genomes; only public synthetic witnesses.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {compileGenome} from './functional-genome.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
import {DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const [directory,output,width]=process.argv.slice(2),bits=Number(width);
assert.ok(directory&&output&&[8,16,24,32].includes(bits));
const reportRaw=readFileSync(join(directory,'report.json')),report=JSON.parse(reportRaw);
assert.equal(report.schema,'BFL-glimmerfable-finite-action-openings/1');assert.equal(report.bits,bits);
assert.equal(report.finalModelEligible,false);assert.equal(report.humanMemorabilityMeasured,false);
const arms=report.results.filter(r=>r.policy==='broad'&&(r.mode==='both'||r.mode==='past'&&r.period===4));
assert.equal(arms.length,5);
const results=[];
for(const arm of arms){
 assert.equal(arm.status,'canonical-roundtrips-passed');assert.match(arm.id,/^[a-f0-9]{64}$/);
 const raw=readFileSync(join(directory,arm.id+'.genome.json')),genome=JSON.parse(raw),c=compileGenome(genome);
 assert.equal(c.id,arm.id);assert.equal(arm.certificate.checksumBits,bits);
 const layout=createStatefulWordLayout(genome),witnesses=arm.witnesses;
 assert.deepEqual(witnesses.map(w=>[w.size,w.index]),[32,33].flatMap(size=>Array.from({length:64},(_,i)=>[size,i])));
 const rows=[];
 for(const w of witnesses){
  assert.equal(sha(w.text),w.textSha256);assert.equal(w.text.split(' ').length,arm.schedule[w.size===32?0:1]);
  const payload=Array.from({length:Math.ceil(w.size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+w.size+':'+w.index+':'+j)).join('').slice(0,w.size*2);
  assert.deepEqual(c.run('encode',[payload]).value,{tag:'some',value:w.text});
  assert.deepEqual(c.run('decode',[w.text]).value,{tag:'some',value:payload});
  const flat=w.text.replaceAll('.',''),result=layout.inspect(flat);
  if(result.status==='unique-payload')assert.equal(result.payload,payload,'Wrong unique recovery');
  else assert.ok(['payload-ambiguous','budget'].includes(result.status),'Original valid parse vanished');
  const {payload:discard,...counts}=result;
  rows.push({size:w.size,index:w.index,textSha256:w.textSha256,...counts});
 }
 const observed=[32,33].map(size=>{
  const ws=rows.filter(r=>r.size===size),exhausted=ws.filter(r=>r.status!=='budget');
  const statuses=Object.fromEntries(['unique-payload','payload-ambiguous','budget'].map(s=>[s,ws.filter(r=>r.status===s).length]));
  return {size,witnesses:ws.length,statuses,grammaticallyAmbiguous:exhausted.filter(r=>r.parseCount>1).length,
   maxParses:Math.max(0,...exhausted.map(r=>r.parseCount)),meanParses:exhausted.length?exhausted.reduce((n,r)=>n+r.parseCount,0)/exhausted.length:null};
 });
 results.push({mode:arm.mode,period:arm.period,genomeId:arm.id,genomeSha256:sha(raw),schedule:arm.schedule,observed,rows});
}
const out={schema:'BFL-glimmerfable-stateful-word-recovery/1',bits,sourceReportSha256:sha(reportRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Only matching public canonical witnesses, not universal punctuation-free recovery or typo correction. Rejects ambiguity and budget exhaustion. No production selection.'};
writeFileSync(output,JSON.stringify(out,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({bits,results:results.map(({rows,...r})=>r)},null,2));
