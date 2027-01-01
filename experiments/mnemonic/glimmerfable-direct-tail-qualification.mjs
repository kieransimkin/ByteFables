// Qualify the directly materialized broad-tail candidates from the census.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {compileGenome,LARGE_SCHEMA,SIZES} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {pairGraph} from './glimmerfable-parity-delimited-tails.mjs';
import {validateLexicon,tokenSet} from './glimmerfable-grounded-density.mjs';
import {validateActionAnchors,expandAnchors} from './glimmerfable-action-grounded-tails.mjs';
import {frequencyScores,EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
import {syllableScores} from './glimmerfable-syllable-budget.mjs';
import {BASE_ID,minimumSchedule} from './checksum-width-ablation.mjs';
import {projectedMass} from './glimmerfable-broad-tail-census.mjs';
import {materializeProjected} from './glimmerfable-direct-tail-materialization.mjs';
import {wordMachine,proveSegmentation} from './stateful-segmentation-proof.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
import {requiredAnchors} from './glimmerfable-adaptive-grounding.mjs';
import {traceFor} from './glimmerfable-bass-ben-stories.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const DOMAIN='BFL-glimmerfable-direct-tail-qualification/1';
const IDS={'four-of-ten':'4311fd4f6ada4139c06a9dd71d62f2d327ad3b88526ad8600ce812696695fab7','one-per-two':'ceb6f340867aa3735eebf3801779818f884ff523ab567bd88f2ebe042eb43bf2'};
function qualify(resource,total,mode,anchors,scores,syllables,cap,floor){
 const schedule=minimumSchedule(w=>total[w]??0n,16);
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:2,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),cert=verifyConstruction(genome),proof=proveSegmentation(wordMachine(resource));
 assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,16);
 assert.deepEqual(cert.sizes.map(s=>s.maxWords),schedule);assert.equal(proof.status,'unambiguous');
 const layout=createStatefulWordLayout(genome),trace=traceFor(resource),witnesses=[];
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [index,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');assert.ok(trace(e.value));
   assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});
   const tails=e.value.slice(0,-1).toLowerCase().split('. ').slice(1).map(s=>s.split(' '));
   assert.ok(tails.every(ws=>ws.length===2&&ws.every(w=>scores.has(w)&&scores.get(w)>=floor&&syllables.has(w))&&ws.reduce((n,w)=>n+syllables.get(w),0)<=cap));
   assert.ok(tails.filter(ws=>ws.some(w=>anchors.has(w))).length>=requiredAnchors(mode,tails.length));
   if(size<=33){const r=layout.inspect(e.value.replaceAll('.',''));assert.equal(r.status,'unique-payload');assert.equal(r.parseCount,1);assert.equal(r.payload,payload);if(index>=2)witnesses.push({size,index:index-2,text:e.value,textSha256:sha(e.value)});}
  }
 }
 return {genome,id:c.id,certificate:cert,proof,schedule,witnesses};
}
const [frozenPath,lexPath,anchorPath,evidencePath,manifestPath,censusPath,openingDir,out]=process.argv.slice(2);assert.ok(out);
const raw=readFileSync(frozenPath),frozen=JSON.parse(raw),graph=frozen.resources.sentences[0].graph;assert.equal(compileGenome(frozen).id,BASE_ID);
const lex=JSON.parse(readFileSync(lexPath)),pack=JSON.parse(readFileSync(anchorPath));validateLexicon(lex,graph);validateActionAnchors(pack,graph);assert.equal(pack.baseSha256,sha(raw));
const evRaw=readFileSync(evidencePath),ev=JSON.parse(evRaw);assert.equal(sha(evRaw),EVIDENCE_SHA);
const mRaw=readFileSync(manifestPath),m=JSON.parse(mRaw),cRaw=readFileSync(censusPath),census=JSON.parse(cRaw),oRaw=readFileSync(join(openingDir,'report.json')),o=JSON.parse(oRaw);
assert.equal(census.schema,'BFL-glimmerfable-broad-tail-census/1');assert.equal(census.manifestSha256,sha(mRaw));assert.equal(census.openingReportSha256,sha(oRaw));
assert.equal(m.groups.length,24);assert.equal(census.rows.at(-1).groups,24);
const full=pairGraph(graph),anchors=expandAnchors(tokenSet(lex,255),pack,'troponym'),scores=frequencyScores(ev),syllables=syllableScores(ev);
mkdirSync(out,{recursive:true});const results=[];
for(const [mode,id] of Object.entries(IDS)){
 const record=o.results.find(r=>r.mode===mode);assert.equal(record.id,id);assert.equal(record.status,'qualified');
 const parent=JSON.parse(readFileSync(join(openingDir,id+'.genome.json')));assert.equal(compileGenome(parent).id,id);
 // Always attempt the densest measured projection, then a high-frequency
 // control with the same best schedule, preferring shorter syllable cap.
 const options=census.rows.at(-1).projections.filter(p=>p.modes.some(x=>x.mode===mode)).map(p=>({...p,row:p.modes.find(x=>x.mode===mode)}));
 const dense=options.find(p=>p.cap===6&&p.floor===250);assert.ok(dense);
 const best=options.filter(p=>JSON.stringify(p.row.schedules[0].words)===JSON.stringify(dense.row.schedules[0].words)).sort((a,b)=>b.floor-a.floor||a.cap-b.cap)[0];
 const selected=[dense,...(best.cap===dense.cap&&best.floor===dense.floor?[]:[best])];
 for(const {cap,floor,mass,row} of selected){
  const u=projectedMass(full,m.groups,anchors,scores,syllables,cap,floor,{retainLanguages:true});
  const built=materializeProjected(parent.resources,u,mode),{resource,total,...receipt}=built;assert.deepEqual(receipt.mass,mass);
  if(!resource){results.push({mode,cap,floor,status:'representation-refused',...receipt});continue;}
  assert.equal(String(total[21]),row.capacity21);assert.equal(String(total[22]),row.capacity22);assert.equal(String(total[23]),row.capacity23);
  try{
   const {genome,...q}=qualify(resource,total,mode,anchors,scores,syllables,cap,floor);
   assert.deepEqual(q.schedule.slice(0,2),row.schedules[0].words);
   writeFileSync(join(out,q.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});results.push({mode,cap,floor,status:'qualified',...receipt,...q});
  }catch(e){results.push({mode,cap,floor,status:'rejected',...receipt,error:String(e.stack??e).slice(0,2500)});}
 }
}
const report={schema:DOMAIN,manifestSha256:sha(mRaw),censusSha256:sha(cRaw),openingReportSha256:sha(oRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false};
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({...report,results:results.map(({certificate,witnesses,...r})=>r)},null,2));
assert.ok(results.every(r=>r.status!=='rejected'),'Inspect rejected constructed arms');
