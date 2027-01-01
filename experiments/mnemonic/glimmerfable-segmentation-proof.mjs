// Check immutable qualified resources; no real secrets or codec changes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {compileGenome} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {traceFor} from './glimmerfable-bass-ben-stories.mjs';
import {wordMachine,proveSegmentation,LIMITS} from './stateful-segmentation-proof.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const [directory,output,width]=process.argv.slice(2),bits=Number(width);
assert.ok(directory&&output&&[8,16,24,32].includes(bits));
const raw=readFileSync(join(directory,'report.json')),report=JSON.parse(raw);
assert.equal(report.schema,'BFL-glimmerfable-finite-action-openings/1');assert.equal(report.bits,bits);
assert.equal(report.finalModelEligible,false);
const arms=report.results.filter(r=>r.policy==='broad'&&(r.mode==='both'||r.mode==='past'&&r.period===4));
assert.equal(arms.length,5);
const results=[];
for(const arm of arms){
 assert.equal(arm.status,'canonical-roundtrips-passed');assert.match(arm.id,/^[a-f0-9]{64}$/);
 const bytes=readFileSync(join(directory,arm.id+'.genome.json')),genome=JSON.parse(bytes),c=compileGenome(genome),cert=verifyConstruction(genome);
 assert.equal(c.id,arm.id);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,bits);
 assert.equal(cert.scheme,'exact-length+affine-bijection+optional-spread');
 assert.deepEqual(cert.sizes.map(s=>s.maxWords),arm.schedule);
 const machine=wordMachine(genome.resources),trace=traceFor(genome.resources);
 const all=proveSegmentation(machine),primary=cert.sizes.filter(s=>[32,33].includes(s.size)).map(s=>({
  size:s.size,words:s.maxWords,proof:all.status==='unambiguous'?{status:'unambiguous',derivedFromAllLengths:true}:proveSegmentation(machine,{exactWords:s.maxWords})
 }));
 for(const p of [all,...primary.map(s=>s.proof)])if(p.status==='ambiguous'){
  const {words,first,second}=p.witness;
  assert.notEqual(first,second);assert.ok(trace(first)&&trace(second));
  for(const t of [first,second])assert.equal(t.toLowerCase().replaceAll('.',''),words.join(' '));
  if(p.exactWords!==null)assert.equal(words.length,p.exactWords);
 }
 results.push({mode:arm.mode,period:arm.period,genomeId:arm.id,genomeSha256:sha(bytes),schedule:arm.schedule,machineStates:machine.states.length,all,primary});
}
const out={schema:'BFL-glimmerfable-segmentation-proof/1',bits,sourceReportSha256:sha(raw),limits:LIMITS,results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Proof concerns grammar segmentation before checksum and payload mapping. Ambiguity witnesses may not be emitted mnemonics. Inconclusive budget is not a proof; no typo recovery or human recall claim.'};
writeFileSync(output,JSON.stringify(out,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(out,null,2));
