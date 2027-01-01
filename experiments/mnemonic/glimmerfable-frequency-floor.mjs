// Capacity-constrained tail vocabulary frequency floor. Public research only.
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
import {pruneLanguage} from './grammar-language-policy.mjs';
import {wordMachine,proveSegmentation} from './stateful-segmentation-proof.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
import {PACK_PATH} from './glimmerfable-finite-action-openings.mjs';
import {audit as actionAudit,inspect as actionInspect,validateActionAnchors} from './glimmerfable-action-grounded-tails.mjs';
import {pairGraph,parityCounts} from './glimmerfable-parity-delimited-tails.mjs';
import {POLICIES,sumCounts,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
export const DOMAIN='BFL-glimmerfable-frequency-floor/1';
export const MODES=Object.freeze(['noun-only','troponym']);
export const EVIDENCE_SHA='59c74871bb47ab164089a4b5935ba482c702a3b4ad74707c952350420fc509e3';
const sha=x=>createHash('sha256').update(x).digest('hex');
const at=(xs,i)=>xs[i]??0n;
const unique=xs=>[...new Set(xs)].sort();

// Use integer centi-Zipf values for monotone exact search. Unknown values
// are explicitly zero, not inferred. The opening vocabulary is untouched.
export function frequencyScores(evidence){
 assert.equal(evidence.schema,'BFL-lexical-evidence/0');
 assert.equal(evidence.provenance.wordfreqVersion,'3.1.1');
 const scores=new Map();
 for(const [word,record] of Object.entries(evidence.words)){
  if(typeof record.zipf==='number'&&Number.isFinite(record.zipf)&&record.zipf>=0&&record.zipf<=9)
   scores.set(word,Math.round(record.zipf*100));
 }
 return scores;
}
export function pairCount(graph,scores,floor){
 const memo=new Map();
 function visit(id,n){
  const key=id+':'+n;if(memo.has(key))return memo.get(key);
  const node=graph.nodes[id];
  const value=n===0?BigInt(node.accept):node.edges.reduce((sum,e)=>sum+BigInt(e.words.filter(w=>(scores.get(w)??0)>=floor).length)*visit(e.to,n-1),0n);
  memo.set(key,value);return value;
 }
 return visit(graph.start,2);
}
export function filterPairs(graph,scores,floor){
 const g={start:graph.start,nodes:Object.fromEntries(Object.entries(graph.nodes).map(([id,n])=>[id,{accept:n.accept,edges:n.edges.map(e=>({to:e.to,words:e.words.filter(w=>(scores.get(w)??0)>=floor)})).filter(e=>e.words.length)}]))};
 const out=pruneLanguage(g);assert.ok(out);
 assert.equal(compileCountedGrammar('filtered',out).rows[0].capacity,pairCount(graph,scores,floor));
 return out;
}
// Maximum discrete floor meeting both primary exact-length targets.
// Other payload sizes are deliberately not constrained by this objective.
export function selectFloor(anchored,full,scores,opening,words,bits,period=4){
 assert.ok(words.length===2&&words[0]<words[1]&&[8,16,24,32].includes(bits));
 assert.ok(words.every(w=>Number.isInteger(w)&&w>=2&&w<=64));
 const cache=new Map();
 function evaluate(floor){
  if(cache.has(floor))return cache.get(floor);
  const A=pairCount(anchored,scores,floor),F=pairCount(full,scores,floor);
  assert.ok(A<=F);
  const capacities=words.map(w=>{
   const l=w%2?3:2,k=(w-l)/2,r=Math.ceil(k/period);
   return 8n*opening[l-2]*A**BigInt(r)*F**BigInt(k-r);
  });
  const targets=[32,33].map(size=>1n<<BigInt(size*8+bits));
  const row={floor,A,F,capacities,feasible:capacities.every((c,i)=>c>=targets[i])};
  cache.set(floor,row);return row;
 }
 let lo=0,hi=901;
 assert.ok(evaluate(lo).feasible&&!evaluate(hi).feasible);
 while(hi-lo>1){const m=Math.floor((lo+hi)/2);if(evaluate(m).feasible)lo=m;else hi=m;}
 return {selected:evaluate(lo),next:evaluate(hi),control:evaluate(0)};
}
const pairRadix=g=>compileCountedGrammar('pair',g).rows[0].capacity;
export function audit(graph,lex,anchorPack,scores,policy,mode,bits){
 assert.ok(POLICIES.includes(policy)&&MODES.includes(mode)&&WIDTHS.includes(bits));
 const period=4,parent=actionAudit(graph,lex,anchorPack,policy,mode,period);
 const control={sentences:parent.resource.sentences.map(s=>['global','unrestricted'].includes(s.id)?{id:s.id,graph:pairGraph(s.graph)}:s),
  stories:parent.resource.stories.map(s=>({...s,states:s.states.map((state,i)=>({...state,edges:state.edges.map(e=>({...e,maxWords:i===0?e.maxWords:2}))}))}))};
 const anchored=control.sentences.find(s=>s.id==='global').graph,full=control.sentences.find(s=>s.id==='unrestricted').graph;
 const controlTotal=parityCounts(parent.openingRadices,pairRadix(anchored),pairRadix(full),period).map(n=>8n*n);
 assert.deepEqual(counts(control,512),controlTotal);
 const schedule=minimumSchedule(w=>at(controlTotal,w),bits);
 const {selected,next,control:unfiltered}=selectFloor(anchored,full,scores,parent.openingRadices,schedule.slice(0,2),bits,period);
 const resource={...control,sentences:control.sentences.map(s=>['global','unrestricted'].includes(s.id)?{id:s.id,graph:filterPairs(s.graph,scores,selected.floor)}:s)};
 const total=parityCounts(parent.openingRadices,selected.A,selected.F,period).map(n=>8n*n);
 assert.deepEqual(counts(resource,512),total);assert.ok(total.every((n,w)=>n<=controlTotal[w]));
 assert.deepEqual(minimumSchedule(w=>at(total,w),bits).slice(0,2),schedule.slice(0,2));
 const vocab=new Set(Object.values(full.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 const record=r=>({floor:r.floor,anchoredPairs:String(r.A),fullPairs:String(r.F),capacities:r.capacities.map(String),feasible:r.feasible});
 return {...parent,mode,resource,control,total,baselineTotal:controlTotal,scores,floor:selected.floor,frontier:{selected:record(selected),next:record(next),unfiltered:record(unfiltered),tailVocabulary:vocab.size,missingFrequency:[...vocab].filter(w=>!scores.has(w)).length,allowedVocabulary:[...vocab].filter(w=>(scores.get(w)??0)>=selected.floor).length}};
}
export function tailQuality(text,scores,floor){
 const words=text.slice(0,-1).toLowerCase().split('. ').slice(1).flatMap(c=>c.split(' '));
 const values=words.map(w=>scores.get(w)??0);
 return {tokens:words.length,sum:values.reduce((a,b)=>a+b,0),minimum:values.length?Math.min(...values):null,belowFloor:values.filter(n=>n<floor).length,missing:words.filter(w=>!scores.has(w)).length};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const r=actionInspect(text,built,trace),clauses=text.slice(0,-1).split('. ');
 assert.equal(r.openingWords,text.split(' ').length%2?3:2);
 assert.ok(clauses.slice(1).every(c=>c.split(' ').length===2));
 const quality=tailQuality(text,built.scores,built.floor);assert.equal(quality.belowFloor,0);
 return {...r,quality};
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>at(built.total,w),bits),baseline=minimumSchedule(w=>at(built.baselineTotal,w),bits);
 assert.deepEqual(schedule.slice(0,2),baseline.slice(0,2));
 assert.ok(schedule.every((w,i)=>w>=baseline[i]));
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
    if(i>=2){const original=control.run('encode',[payload]).value;assert.equal(original.tag,'some');assert.deepEqual(control.run('decode',[original.value]).value,{tag:'some',value:payload});witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),...row,controlQuality:tailQuality(original.value,built.scores,built.floor)});}
   }
  }
 }
 const qualitySummary=(ws,key)=>{const q=ws.map(x=>x[key]),tokens=q.reduce((n,x)=>n+x.tokens,0);return {tokens,meanZipf:q.reduce((n,x)=>n+x.sum,0)/(100*tokens),minimumZipf:Math.min(...q.map(x=>x.minimum))/100,belowFloor:q.reduce((n,x)=>n+x.belowFloor,0),missing:q.reduce((n,x)=>n+x.missing,0)};};
 const observed=[32,33].map(size=>{
  const ws=witnesses.filter(x=>x.size===size);assert.equal(ws.length,64);
  return {size,witnesses:64,quality:qualitySummary(ws,'quality'),controlQuality:qualitySummary(ws,'controlQuality'),characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length},tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0)};
 });
 return {policy,mode:built.mode,frontier:built.frontier,controlId:control.id,genome,id:c.id,certificate:cert,proof,schedule,baseline,observed,witnesses,openingRadices:built.openingRadices.map(String),anchoredPairs:built.frontier.selected.anchoredPairs,fullPairs:built.frontier.selected.fullPairs};
}
function main(){
 const [input,lexPath,anchorPath,evidencePath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&anchorPath&&evidencePath&&out&&WIDTHS.includes(bits));
 const raw=readFileSync(input),frozen=JSON.parse(raw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 const anchorRaw=readFileSync(anchorPath),anchorPack=JSON.parse(anchorRaw),evidenceRaw=readFileSync(evidencePath);validateActionAnchors(anchorPack,graph);
 assert.equal(anchorPack.baseSha256,sha(raw));assert.equal(anchorPack.actionPackSha256,sha(readFileSync(PACK_PATH)));assert.equal(sha(evidenceRaw),EVIDENCE_SHA);
 const scores=frequencyScores(JSON.parse(evidenceRaw));
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const mode of MODES){
  try{
   const built=audit(graph,lex,anchorPack,scores,policy,mode,bits),{genome,...row}=qualify(built,policy,bits);
   const target=join(out,row.id+'.genome.json'),bytes=JSON.stringify(genome)+'\n';
   if(existsSync(target))assert.equal(readFileSync(target,'utf8'),bytes);else writeFileSync(target,bytes,{flag:'wx'});
   results.push({...row,status:'canonical-and-words-only-passed'});
  }catch(e){results.push({policy,mode,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),anchorPackSha256:sha(anchorRaw),evidenceSha256:sha(evidenceRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Tail frequency is a lexical proxy, not phrase familiarity, grammatical quality or human recall. Primary schedules preserved; larger schedules may change. New experimental identities only.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-and-words-only-passed'),'Inspect rejected frequency-floor arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
