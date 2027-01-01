// Frequency floor with fixed optimal unfiltered grounding gates.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,LARGE_SCHEMA,SIZES} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';
import {minimumSchedule,WIDTHS,BASE_ID} from './checksum-width-ablation.mjs';
import {validateLexicon} from './glimmerfable-grounded-density.mjs';
import {wordMachine,proveSegmentation} from './stateful-segmentation-proof.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
import {PACK_PATH} from './glimmerfable-finite-action-openings.mjs';
import {validateActionAnchors} from './glimmerfable-action-grounded-tails.mjs';
import {POLICIES,sumCounts,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
export const DOMAIN='BFL-glimmerfable-grounded-frequency-frontier/1';
import {audit as gateAudit,inspect as gateInspect,optimalCounts,MODES} from './glimmerfable-optimal-grounding-gates.mjs';
import {frequencyScores,pairCount,filterPairs,tailQuality,EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
export {MODES};
const sha=x=>createHash('sha256').update(x).digest('hex');
const at=(xs,i)=>xs[i]??0n;
const unique=xs=>[...new Set(xs)].sort();

const IDS=['global','unrestricted','early-anchor','defer-anchor'];
// Fixed gate partition is essential: reoptimising the complete block at
// each threshold can change partial-ending mass non-monotonically.
export function capacityAt(opening,A,F,H,M,mode,w){
 assert.ok(MODES.includes(mode));
 const l=w%2?3:2;if(w<l)return 0n;
 const n=(w-l)/2,B=H*F+M*A;
 const cycle=mode==='one-per-two'?B:A*F*F*B;
 const prefix=mode==='one-per-two'?[1n,H]:[1n,A,A*F,A*F*H,A*F*B];
 return 8n*opening[l-2]*cycle**BigInt(Math.floor(n/prefix.length))*prefix[n%prefix.length];
}
export function selectFloor(graphs,scores,opening,words,bits,mode){
 assert.ok(words.length===2&&words[0]<words[1]&&WIDTHS.includes(bits)&&MODES.includes(mode));
 assert.ok(words.every(w=>Number.isInteger(w)&&w>=4&&w<=64));
 const targets=[32,33].map(size=>1n<<BigInt(size*8+bits)),cache=new Map();
 function evaluate(floor){
  if(cache.has(floor))return cache.get(floor);
  const [A,F,H,M]=IDS.map(id=>graphs[id]?pairCount(graphs[id],scores,floor):0n);
  assert.ok(A<=F&&H<=A&&M<=F);
  const capacities=words.map(w=>capacityAt(opening,A,F,H,M,mode,w));
  const row={floor,A,F,H,M,capacities,feasible:capacities.every((n,i)=>n>=targets[i])};
  cache.set(floor,row);return row;
 }
 let lo=0,hi=901;
 assert.ok(evaluate(lo).feasible&&!evaluate(hi).feasible);
 while(hi-lo>1){const m=Math.floor((lo+hi)/2);if(evaluate(m).feasible)lo=m;else hi=m;}
 return {selected:evaluate(lo),next:evaluate(hi),unfiltered:evaluate(0)};
}
export function filterResource(resource,graphs,scores,row){
 const mass=new Map(IDS.map((id,i)=>[id,[row.A,row.F,row.H,row.M][i]]));
 assert.ok(row.A>0n&&row.F>0n&&row.H>0n,'Selected floor eliminated a required grammar');
 const sentences=resource.sentences.filter(s=>!mass.has(s.id)||mass.get(s.id)>0n).map(s=>mass.has(s.id)?{...s,graph:filterPairs(graphs[s.id],scores,row.floor)}:s);
 const old=resource.stories[0].states;
 // Deferred branch is the only optional debt state in these two modes.
 const kept=old.map((state,i)=>({state,i})).filter(({state,i})=>row.M>0n||state.accept||i===0);
 const mapping=new Map(kept.map(({i},j)=>[i,j]));
 const states=kept.map(({state})=>({...state,edges:state.edges.filter(e=>row.M>0n||e.grammar!=='defer-anchor').map(e=>({...e,to:mapping.get(e.to)}))}));
 return {sentences,stories:[{id:'story',states}]};
}
export function audit(graph,lex,anchorPack,extension,scores,policy,mode,bits){
 const parent=gateAudit(graph,lex,anchorPack,extension,policy,mode);
 const graphs=Object.fromEntries(parent.resource.sentences.filter(s=>IDS.includes(s.id)).map(s=>[s.id,s.graph]));
 const schedule=minimumSchedule(w=>at(parent.total,w),bits);
 const {selected,next,unfiltered}=selectFloor(graphs,scores,parent.openingRadices,schedule.slice(0,2),bits,mode);
 const resource=filterResource(parent.resource,graphs,scores,selected);
 const total=optimalCounts(parent.openingRadices,selected.A,selected.F,selected.H,selected.M,mode);
 assert.deepEqual(counts(resource,512),total);
 assert.ok(total.every((n,w)=>n<=parent.total[w]));
 assert.deepEqual(minimumSchedule(w=>at(total,w),bits).slice(0,2),schedule.slice(0,2));
 const vocab=new Set(Object.values(graphs.unrestricted.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 const actualVocab=new Set(Object.values(resource.sentences.find(s=>s.id==='unrestricted').graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 const record=r=>({floor:r.floor,A:String(r.A),F:String(r.F),H:String(r.H),M:String(r.M),block:String(r.H*r.F+r.M*r.A),capacities:r.capacities.map(String),feasible:r.feasible});
 return {...parent,resource,total,baselineTotal:parent.total,control:parent.resource,scores,floor:selected.floor,frontier:{selected:record(selected),next:record(next),unfiltered:record(unfiltered),tailVocabulary:vocab.size,retainedTailVocabulary:actualVocab.size,unknown:[...vocab].filter(w=>!scores.has(w)).length}};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const row=gateInspect(text,built,trace),quality=tailQuality(text,built.scores,built.floor);
 assert.equal(quality.belowFloor,0);
 return {...row,quality};
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>at(built.total,w),bits),baseline=minimumSchedule(w=>at(built.baselineTotal,w),bits);
 const fixedThree=minimumSchedule(w=>at(built.fixedThreeTotal,w),bits);
 assert.deepEqual(schedule.slice(0,2),baseline.slice(0,2));assert.ok(schedule.every((w,i)=>w>=baseline[i]));
 const proof=proveSegmentation(wordMachine(built.resource));
 assert.equal(proof.status,'unambiguous',JSON.stringify(proof));
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:built.resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const cert=verifyConstruction(genome);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,bits);assert.deepEqual(cert.sizes.map(s=>s.maxWords),schedule);
 const controlGenome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:built.control},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const control=compileGenome(controlGenome);
 const c=compileGenome(genome),layout=createStatefulWordLayout(genome),trace=traceFor(built.resource),witnesses=[];
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [i,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});
   const row=inspect(e.value,built,trace);
   if(size<=33){
    const r=layout.inspect(e.value.replaceAll('.',''));
    assert.equal(r.status,'unique-payload');assert.equal(r.parseCount,1);assert.equal(r.payload,payload);
    if(i>=2){const old=control.run('encode',[payload]).value;assert.equal(old.tag,'some');assert.deepEqual(control.run('decode',[old.value]).value,{tag:'some',value:payload});witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),...row,controlQuality:tailQuality(old.value,built.scores,built.floor)});}
   }
  }
 }
 const summarise=(ws,key)=>{const q=ws.map(x=>x[key]),tokens=q.reduce((n,x)=>n+x.tokens,0);return {tokens,meanZipf:q.reduce((n,x)=>n+x.sum,0)/(100*tokens),minimumZipf:Math.min(...q.map(x=>x.minimum))/100,belowFloor:q.reduce((n,x)=>n+x.belowFloor,0),missing:q.reduce((n,x)=>n+x.missing,0)};};
 const observed=[32,33].map(size=>{
  const ws=witnesses.filter(x=>x.size===size);assert.equal(ws.length,64);
  return {size,witnesses:64,quality:summarise(ws,'quality'),controlQuality:summarise(ws,'controlQuality'),characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length},earlyCount:ws.reduce((n,x)=>n+x.earlyCount,0),deferredCount:ws.reduce((n,x)=>n+x.deferredCount,0),secondWordSatisfied:ws.reduce((n,x)=>n+x.secondWordSatisfied,0),tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0)};
 });
 return {policy,mode:built.mode,frontier:built.frontier,controlId:control.id,quota:built.selected.quota,fixedThree,capacity22:built.total[22].toString(),genome,id:c.id,certificate:cert,proof,schedule,baseline,observed,witnesses,openingRadices:built.openingRadices.map(String),anchoredPairs:built.frontier.selected.A,fullPairs:built.frontier.selected.F};
}
function main(){
 const [input,lexPath,anchorPath,extensionPath,evidencePath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&anchorPath&&extensionPath&&evidencePath&&out&&WIDTHS.includes(bits));
 const raw=readFileSync(input),frozen=JSON.parse(raw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 const anchorRaw=readFileSync(anchorPath),anchorPack=JSON.parse(anchorRaw),extensionRaw=readFileSync(extensionPath),extension=JSON.parse(extensionRaw);validateActionAnchors(anchorPack,graph);
 assert.equal(anchorPack.baseSha256,sha(raw));assert.equal(anchorPack.actionPackSha256,sha(readFileSync(PACK_PATH)));assert.equal(extension.actionPackSha256,sha(readFileSync(PACK_PATH)));
 const evidenceRaw=readFileSync(evidencePath);assert.equal(sha(evidenceRaw),EVIDENCE_SHA);const scores=frequencyScores(JSON.parse(evidenceRaw));
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const mode of MODES){
  try{
   const built=audit(graph,lex,anchorPack,extension,scores,policy,mode,bits),{genome,...row}=qualify(built,policy,bits);
   const target=join(out,row.id+'.genome.json'),bytes=JSON.stringify(genome)+'\n';
   if(existsSync(target))assert.equal(readFileSync(target,'utf8'),bytes);else writeFileSync(target,bytes,{flag:'wx'});
   results.push({...row,status:'canonical-and-words-only-passed'});
  }catch(e){results.push({policy,mode,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),anchorPackSha256:sha(anchorRaw),extensionSha256:sha(extensionRaw),evidenceSha256:sha(evidenceRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Frequency threshold maximised only with fixed unfiltered root assignments. Tail lexical frequency and anchor counts are proxies, not human recall or narrative coherence. Larger smoke schedules may increase.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-and-words-only-passed'),'Inspect rejected grounded frequency arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
