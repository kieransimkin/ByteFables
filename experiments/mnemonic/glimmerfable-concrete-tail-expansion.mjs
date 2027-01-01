// Expand the frozen pair language, then recompute exact grounding gates.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,LARGE_SCHEMA,LARGE_RESOURCE_LIMITS,SIZES} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';
import {minimumSchedule,BASE_ID} from './checksum-width-ablation.mjs';
import {pairGraph} from './glimmerfable-parity-delimited-tails.mjs';
import {overlayPairs} from './pair-overlay.mjs';
import {anchoredGraph,validateLexicon,tokenSet} from './glimmerfable-grounded-density.mjs';
import {validateActionAnchors,expandAnchors} from './glimmerfable-action-grounded-tails.mjs';
import {rootGraph,rootMass} from './glimmerfable-delimited-triple-blocks.mjs';
import {optimiseGates,optimalCounts} from './glimmerfable-optimal-grounding-gates.mjs';
import {requiredAnchors} from './glimmerfable-adaptive-grounding.mjs';
import {frequencyScores,tailQuality,EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
import {syllableScores,syllableQuality,resourceSize} from './glimmerfable-syllable-budget.mjs';
import {combinedFrontier,combinedProject} from './glimmerfable-combined-tail-projection.mjs';
import {shareTailFragments} from './glimmerfable-shared-tail-fragments.mjs';
import {wordMachine,proveSegmentation} from './stateful-segmentation-proof.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
import {DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
export const DOMAIN='BFL-glimmerfable-concrete-tail-expansion/1';
const sha=x=>createHash('sha256').update(x).digest('hex'),IDS=['global','unrestricted','early-anchor','defer-anchor'];
const massOf=g=>compileCountedGrammar('tail',g).rows.find(r=>r.words===2).capacity;
export function gates(full,anchors){
 const anchored=anchoredGraph(full,anchors,'pairs'),g=optimiseGates(rootMass(full),rootMass(anchored));
 assert.equal(massOf(full),g.F);assert.equal(massOf(anchored),g.A);
 const graphs={global:anchored,unrestricted:full,'early-anchor':rootGraph(anchored,2,w=>g.early.has(w))};
 if(g.M)graphs['defer-anchor']=rootGraph(full,2,w=>g.defer.has(w));
 assert.equal(massOf(graphs['early-anchor']),g.H);
 if(g.M)assert.equal(massOf(graphs['defer-anchor']),g.M);
 return {graphs,mass:[g.A,g.F,g.H,g.M]};
}
export function resourceFor(parent,graphs,mode){
 const edge=(grammar,to)=>({grammar,to,maxWords:2}),state=(edges,accept=true)=>({accept,edges});
 const root=parent.stories[0].states[0];
 const states=mode==='one-per-two'?[root,state([edge('early-anchor',2),edge('defer-anchor',3)]),state([edge('unrestricted',1)]),state([edge('global',1)],false)]
 :[root,state([edge('global',2)]),state([edge('unrestricted',3)]),state([edge('early-anchor',4),edge('defer-anchor',5)]),state([edge('unrestricted',6)]),state([edge('global',6)],false),state([edge('unrestricted',1)])];
 // Reuse the existing omission/mapping rule for zero deferred mass.
 const keep=states.map((s,i)=>({s,i})).filter(({s,i})=>graphs['defer-anchor']||s.accept||i===0);
 const map=new Map(keep.map(({i},j)=>[i,j]));
 return {sentences:[...parent.sentences.filter(s=>!IDS.includes(s.id)),...Object.entries(graphs).map(([id,graph])=>({id,graph}))],stories:[{id:'story',states:keep.map(({s})=>({...s,edges:s.edges.filter(e=>graphs['defer-anchor']||e.grammar!=='defer-anchor').map(e=>({...e,to:map.get(e.to)}))}))}]};
}
// Keep the complete structured selection receipt even when the human-readable
// diagnostic is truncated in the archived report. Never treat a refusal as qualified.
export class ResourceSelectionError extends Error {
 constructor(attempts){
  super('No representable expanded syllable candidate: '+JSON.stringify(attempts));
  this.name='ResourceSelectionError';
  this.attempts=attempts;
 }
}
export function rejectionDetails(error){
 return {reason:String(error.stack??error).slice(0,1500),
  ...(error instanceof ResourceSelectionError?{attempts:error.attempts}:{})};
}
export function qualifyArm(parent,arm,full,expanded,anchors,scores,syllables,bits){
 const original=gates(full,anchors),next=gates(expanded,anchors),opening=arm.openingRadices.map(BigInt),mode=arm.mode;
 assert.deepEqual(original.mass.map(String),arm.syllableFrontier.find(r=>r.cap===6).mass);
 assert.ok(next.mass[0]>=original.mass[0]&&next.mass[1]>=original.mass[1]);
 const old=optimalCounts(opening,...original.mass,mode),total=optimalCounts(opening,...next.mass,mode);
 // Gate reoptimisation preserves complete block mass, but partial endings
 // need not grow monotonically. Compare actual certified schedules.
 const oldSchedule=minimumSchedule(w=>old[w]??0n,bits),schedule=minimumSchedule(w=>total[w]??0n,bits);
 const baseResource=resourceFor(parent,next.graphs,mode);
 assert.deepEqual(counts(baseResource,512),total);
 const rows=combinedFrontier(next.graphs,scores,syllables,opening,schedule.slice(0,2),bits,mode);
 assert.ok(rows.at(-1).feasible);
 const attempts=[];let chosen=null;
 for(const row of rows){
  if(!row.feasible){attempts.push({cap:row.cap,status:'capacity-infeasible'});continue;}
  const graphs={},projection=[];
  for(const [i,id] of IDS.entries()){
   if(!next.graphs[id]){assert.equal(row.selected.mass[i],'0');continue;}
   const p=combinedProject(next.graphs[id],scores,syllables,row.cap,row.selected.floor);
   assert.equal(String(p.capacity),row.selected.mass[i]);
   projection.push({id,capacity:String(p.capacity),rootEdges:p.rootEdges,reason:p.reason});
   if(p.graph)graphs[id]=p.graph;
  }
  if(projection.some(p=>p.reason)){
   attempts.push({cap:row.cap,status:'resource-infeasible',projection});continue;
  }
  let resource=resourceFor(parent,graphs,mode),size=resourceSize(resource);
  const [A,F,H,M]=row.selected.mass.map(BigInt),exact=optimalCounts(opening,A,F,H,M,mode);
  assert.deepEqual(counts(resource,512),exact);
  const oversized=s=>s.tokenOccurrences>LARGE_RESOURCE_LIMITS.tokenOccurrences||s.jsonChars>LARGE_RESOURCE_LIMITS.jsonChars;
  let sharing=null;
  // Preserve already representable candidate identities. Factor only the
  // otherwise rejected projection, without changing the selected language.
  if(oversized(size)){
   const shared=shareTailFragments(resource),{resource:factored,...receipt}=shared;
   sharing=receipt;
   if(factored){
    const factoredSize=resourceSize(factored);
    assert.deepEqual(counts(factored,512),exact);
    sharing={...receipt,originalSize:size,factoredSize};
    if(!oversized(factoredSize)){resource=factored;size=factoredSize;}
   }
  }
  if(oversized(size)){
   attempts.push({cap:row.cap,status:'resource-infeasible',size,projection,sharing});continue;
  }
  let genome;
  try{
   genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
   compileGenome(genome);
  }catch(error){
   if(!/Expanded grammar token occurrence budget exceeded|Large genome exceeds 32 MB/.test(String(error.message)))throw error;
   attempts.push({cap:row.cap,status:'resource-infeasible',size,projection,sharing,reason:String(error.message)});continue;
  }
  attempts.push({cap:row.cap,status:'selected',size,projection,sharing});
  chosen={row,resource,genome,attempts};break;
 }
 if(!chosen)throw new ResourceSelectionError(attempts);
 const genome=chosen.genome,c=compileGenome(genome),cert=verifyConstruction(genome),proof=proveSegmentation(wordMachine(chosen.resource));
 assert.equal(cert.status,'construction-verified');assert.equal(proof.status,'unambiguous');
 const finalSchedule=cert.sizes.map(s=>s.maxWords);
 assert.deepEqual(finalSchedule.slice(0,2),schedule.slice(0,2));
 const layout=createStatefulWordLayout(genome),trace=traceFor(chosen.resource),witnesses=[];
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [i,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');assert.equal(e.value.split(' ').length,finalSchedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});
   const clauses=e.value.slice(0,-1).toLowerCase().split('. ').map(s=>s.split(' ')),path=trace(e.value);
   assert.ok(path&&path.length===clauses.length);assert.equal(clauses[0].length,e.value.split(' ').length%2?3:2);
   const tails=clauses.slice(1);assert.ok(tails.every(ws=>ws.length===2));
   const anchored=tails.filter(ws=>ws.some(w=>anchors.has(w))).length,required=requiredAnchors(mode,tails.length);
   assert.ok(anchored>=required);
   const quality=tailQuality(e.value,scores,chosen.row.selected.floor),spoken=syllableQuality(e.value,syllables);
   assert.equal(quality.belowFloor,0);assert.equal(quality.missing,0);assert.ok(spoken.maximum<=chosen.row.cap);
   if(size<=33){
    const r=layout.inspect(e.value.replaceAll('.',''));assert.equal(r.status,'unique-payload');assert.equal(r.parseCount,1);assert.equal(r.payload,payload);
    if(i>=2)witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),anchored,required,quality,spoken,newPairs:tails.filter(ws=>massOfPair(full,ws)===null).length});
   }
  }
 }
 return {genome,id:c.id,certificate:cert,proof,oldSchedule,unfilteredSchedule:schedule,schedule:finalSchedule,oldMass:original.mass.map(String),expandedMass:next.mass.map(String),cap:chosen.row.cap,floor:chosen.row.selected.floor,attempts:chosen.attempts,frontier:rows,witnesses};
}
const pairRows=new WeakMap();
function massOfPair(graph,ws){
 if(!pairRows.has(graph))pairRows.set(graph,compileCountedGrammar('original-pairs',graph).rows.find(r=>r.words===2));
 return pairRows.get(graph).rankWords(ws);
}
function main(){
 const [frozenPath,lexPath,anchorPath,evidencePath,extensionPath,parentDir,out,width]=process.argv.slice(2),bits=Number(width);assert.ok([16,24].includes(bits)&&out);
 const raw=readFileSync(frozenPath),frozen=JSON.parse(raw),graph=frozen.resources.sentences[0].graph;
 assert.equal(compileGenome(frozen).id,BASE_ID);
 const lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw),anchorRaw=readFileSync(anchorPath),anchor=JSON.parse(anchorRaw);
 validateLexicon(lex,graph);validateActionAnchors(anchor,graph);assert.equal(anchor.baseSha256,sha(raw));
 const evRaw=readFileSync(evidencePath),evidence=JSON.parse(evRaw);assert.equal(sha(evRaw),EVIDENCE_SHA);
 const extRaw=readFileSync(extensionPath),extension=JSON.parse(extRaw);assert.equal(extension.schema,'BFL-concrete-tail-extension/1');assert.equal(extension.evidenceSha256,EVIDENCE_SHA);assert.equal(extension.wordnetVersion,'3.0');
 const scores=frequencyScores(evidence),syllables=syllableScores(evidence);
 for(const g of extension.groups)for(const w of [...g.first,...g.second]){assert.ok(scores.has(w)&&scores.get(w)>=250&&syllables.has(w));assert.ok(extension.words[w]);}
 const full=pairGraph(graph),expanded=overlayPairs(full,extension.groups);assert.ok(massOf(expanded)>=massOf(full));
 const parentRaw=readFileSync(join(parentDir,'report.json')),report=JSON.parse(parentRaw);
 assert.equal(report.schema,'BFL-glimmerfable-syllable-budget/1');assert.equal(report.bits,8);assert.equal(report.baseSha256,sha(raw));assert.equal(report.lexiconSha256,sha(lexRaw));assert.equal(report.anchorPackSha256,sha(anchorRaw));assert.equal(report.evidenceSha256,EVIDENCE_SHA);
 const anchors=expandAnchors(tokenSet(lex,255),anchor,'troponym');
 mkdirSync(out,{recursive:true});const results=[];
 for(const arm of report.results.filter(r=>r.policy==='broad')){
  assert.equal(arm.status,'canonical-and-words-only-passed');assert.equal(arm.proof.status,'unambiguous');
  assert.match(arm.id,/^[a-f0-9]{64}$/);
  const parent=JSON.parse(readFileSync(join(parentDir,arm.id+'.genome.json')));
  assert.equal(compileGenome(parent).id,arm.id);
  try{
   const {genome,...r}=qualifyArm(parent.resources,arm,full,expanded,anchors,scores,syllables,bits);
   writeFileSync(join(out,r.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
   results.push({policy:arm.policy,mode:arm.mode,parentId:arm.id,status:'qualified',...r});
  }catch(e){results.push({policy:arm.policy,mode:arm.mode,parentId:arm.id,status:'rejected',...rejectionDetails(e)});}
 }
 assert.equal(results.length,2);
 const outReport={schema:DOMAIN,bits,parentRun:53150102812,parentReportSha256:sha(parentRaw),extensionSha256:sha(extRaw),fullPairs:String(massOf(full)),expandedPairs:String(massOf(expanded)),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Class-level imaginative labels, not attested collocations. Same frozen broad grounding token set and opening resources; recomputed gates. No claim of attaining target until qualification; no canon or human recall claim.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(outReport,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...outReport,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='qualified'),'Inspect rejected expansion arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
