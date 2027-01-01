// Capacity-constrained syllable budgets for the qualified unified language.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,LARGE_SCHEMA,LARGE_RESOURCE_LIMITS,SIZES} from './functional-genome.mjs';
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
export const DOMAIN='BFL-glimmerfable-syllable-budget/1';
import {optimalCounts,MODES} from './glimmerfable-optimal-grounding-gates.mjs';
import {frequencyScores,tailQuality,EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
import {selectFloor,filterResource} from './glimmerfable-grounded-frequency-frontier.mjs';
import {audit as unifiedAudit,inspect as unifiedInspect} from './glimmerfable-unified-openings.mjs';
import {capacityAt} from './glimmerfable-grounded-frequency-frontier.mjs';
import {pruneLanguage} from './grammar-language-policy.mjs';
import {minimizeGrammar,grammarSize} from './grammar-minimization.mjs';
export {MODES};
const sha=x=>createHash('sha256').update(x).digest('hex');
const at=(xs,i)=>xs[i]??0n;
const unique=xs=>[...new Set(xs)].sort();

const IDS=['global','unrestricted','early-anchor','defer-anchor'];
export const CAPS=Object.freeze([2,3,4,5,6]);
export function syllableScores(evidence){
 assert.equal(evidence.schema,'BFL-lexical-evidence/0');
 const out=new Map();
 for(const [w,r] of Object.entries(evidence.words))if(Number.isInteger(r.syllables)&&r.syllables>=1&&r.syllables<=3)out.set(w,r.syllables);
 return out;
}
// Independent two-level count. Missing pronunciation evidence is excluded.
// Group by remaining budget and share suffix work; never enumerate pairs.
export function syllableCount(graph,syllables,cap){
 assert.ok(CAPS.includes(cap));
 const root=graph.nodes[graph.start],memo=new Map();
 function suffix(id,remaining){
  const key=id+':'+remaining;if(memo.has(key))return memo.get(key);
  const n=graph.nodes[id];assert.ok(!n.accept);
  const c=n.edges.reduce((sum,e)=>{
   assert.ok(graph.nodes[e.to].accept&&graph.nodes[e.to].edges.length===0);
   return sum+BigInt(e.words.filter(w=>syllables.has(w)&&syllables.get(w)<=remaining).length);
  },0n);memo.set(key,c);return c;
 }
 assert.ok(!root.accept);
 let count=0n;
 for(const e of root.edges)for(let k=1;k<=3;k++)
  count+=BigInt(e.words.filter(w=>syllables.get(w)===k).length)*suffix(e.to,cap-k);
 return count;
}
export function project(graph,syllables,cap){
 const expected=syllableCount(graph,syllables,cap);if(expected===0n)return null;
 const nodes={r:{accept:false,edges:[]},end:{accept:true,edges:[]}},memo=new Map();
 function suffix(id,remaining){
  const key=id+':'+remaining;if(memo.has(key))return memo.get(key);
  const out='s'+memo.size;memo.set(key,out);
  nodes[out]={accept:false,edges:graph.nodes[id].edges.map(e=>({to:'end',words:e.words.filter(w=>syllables.has(w)&&syllables.get(w)<=remaining)})).filter(e=>e.words.length)};
  return out;
 }
 for(const e of graph.nodes[graph.start].edges)for(let k=1;k<=3;k++){
  const words=e.words.filter(w=>syllables.get(w)===k);if(!words.length)continue;
  nodes.r.edges.push({words,to:suffix(e.to,cap-k)});
 }
 const out=pruneLanguage({start:'r',nodes});assert.ok(out);
 const rows=compileCountedGrammar('projected',out).rows;
 assert.deepEqual(rows.map(r=>[r.words,r.capacity]),[[2,expected]]);
 return out;
}
export function frontier(graphs,scores,syllables,opening,words,bits,mode){
 const targets=[32,33].map(size=>1n<<BigInt(size*8+bits)),rows=[];
 for(const cap of CAPS){
  const mass=IDS.map(id=>graphs[id]?syllableCount(graphs[id],syllables,cap):0n);
  const capacities=words.map(w=>capacityAt(opening,...mass,mode,w));
  const feasible=mass[0]>0n&&mass[1]>0n&&mass[2]>0n&&capacities.every((n,i)=>n>=targets[i]);
  const record={cap,mass:mass.map(String),capacities:capacities.map(String),feasible};
  if(feasible){
   const projected=Object.fromEntries(IDS.flatMap(id=>{const g=graphs[id]?project(graphs[id],syllables,cap):null;return g?[[id,g]]:[];}));
   const choice=selectFloor(projected,scores,opening,words,bits,mode);
   const serialise=r=>({floor:r.floor,mass:[r.A,r.F,r.H,r.M].map(String),capacities:r.capacities.map(String),feasible:r.feasible});
   rows.push({...record,selected:serialise(choice.selected),next:serialise(choice.next)});
  }else rows.push(record);
 }
 assert.ok(rows.at(-1).feasible,'Original tail pronunciation evidence cannot support primary schedule');
 const best=rows.find(r=>r.feasible);
 const projected=Object.fromEntries(IDS.flatMap(id=>{const g=graphs[id]?project(graphs[id],syllables,best.cap):null;return g?[[id,g]]:[];}));
 return {rows,best,projected};
}
// Exact graph compaction for new candidate identities only. The original
// qualified resource is never rewritten. At cap six, reuse its exact
// frequency-filtered representation (all known scores are at most three).
export function resourceSize(resource){
 return {tokenOccurrences:resource.sentences.reduce((n,s)=>n+grammarSize(s.graph).tokens,0),jsonChars:JSON.stringify(resource).length};
}
export function compactTails(resource){
 return {...resource,sentences:resource.sentences.map(s=>{
  if(!IDS.includes(s.id))return s;
  const reduced=minimizeGrammar(s.graph);
  const before=grammarSize(s.graph),after=grammarSize(reduced);
  return after.tokens<before.tokens||after.tokens===before.tokens&&after.chars<before.chars?{...s,graph:reduced}:s;
 })};
}
export function selectRepresentable(rows,build,limits=LARGE_RESOURCE_LIMITS,preflight=()=>null){
 const attempts=[];
 for(const row of rows){
  if(!row.feasible){attempts.push({cap:row.cap,status:'capacity-infeasible'});continue;}
  const {resource,total,rawSize}=build(row);
  const size=resourceSize(resource);
  if(size.tokenOccurrences>limits.tokenOccurrences||size.jsonChars>limits.jsonChars){
   attempts.push({cap:row.cap,status:'resource-infeasible',rawSize,size});continue;
  }
  // A resource-only JSON check is necessary but insufficient: the complete
  // genome also contains the program. Check the actual compiler as well.
  let genome;
  try{genome=preflight(resource);}catch(error){
   if(!/Expanded grammar token occurrence budget exceeded|Large genome exceeds 32 MB/.test(String(error.message)))throw error;
   attempts.push({cap:row.cap,status:'resource-infeasible',rawSize,size,reason:String(error.message)});continue;
  }
  attempts.push({cap:row.cap,status:'selected',rawSize,size});
  return {row,resource,total,attempts,genome};
 }
 throw Error('No representable feasible syllable candidate');
}
export function audit(graph,lex,anchorPack,extension,scores,syllables,policy,mode,bits){
 const parent=unifiedAudit(graph,lex,anchorPack,extension,scores,policy,mode,bits);
 const graphs=Object.fromEntries(parent.control.sentences.filter(s=>IDS.includes(s.id)).map(s=>[s.id,s.graph]));
 const schedule=minimumSchedule(w=>at(parent.total,w),bits);
 const vocab=new Set(Object.values(graphs.unrestricted.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 const unknown=[...vocab].filter(w=>!syllables.has(w));
 assert.equal(unknown.length,0,'Missing tail syllable evidence');
 const {rows,best}=frontier(graphs,scores,syllables,parent.openingRadices,schedule.slice(0,2),bits,mode);
 assert.equal(rows.at(-1).selected.floor,parent.floor);
 const choice=selectRepresentable(rows,row=>{
  const [A,F,H,M]=row.selected.mass.map(BigInt),selected={floor:row.selected.floor,A,F,H,M};
  const total=optimalCounts(parent.openingRadices,A,F,H,M,mode);
  // Cap six cannot remove any valid tail pair. Reuse the parent's
  // qualified graph instead of constructing a larger equivalent graph.
  if(row.cap===6){
   assert.deepEqual(total,parent.total);
   const size=resourceSize(parent.resource);
   return {resource:parent.resource,total,rawSize:size};
  }
  const projected=Object.fromEntries(IDS.flatMap(id=>{const g=graphs[id]?project(graphs[id],syllables,row.cap):null;return g?[[id,g]]:[];}));
  const raw=filterResource(parent.control,projected,scores,selected);
  const resource=compactTails(raw);
  assert.deepEqual(counts(raw,512),total);
  assert.deepEqual(counts(resource,512),total);
  return {resource,total,rawSize:resourceSize(raw)};
 },LARGE_RESOURCE_LIMITS,resource=>{
  const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
  compileGenome(genome);return genome;
 });
 const {row,resource,total,attempts}=choice;
 assert.deepEqual(counts(resource,512),total);
 assert.deepEqual(minimumSchedule(w=>at(total,w),bits).slice(0,2),schedule.slice(0,2));
 return {...parent,resource,total,control:parent.resource,baselineTotal:parent.total,syllables,cap:row.cap,floor:row.selected.floor,syllableFrontier:rows,parentFloor:parent.floor,unknownPronunciations:unknown.length,selectedMass:row.selected.mass,mathematicalCap:best.cap,resourceAttempts:attempts,preflightGenome:choice.genome};
}
export function syllableQuality(text,syllables){
 const pairs=text.slice(0,-1).toLowerCase().split('. ').slice(1).map(c=>c.split(' '));
 const values=pairs.map(ws=>{assert.equal(ws.length,2);return ws.reduce((n,w)=>{assert.ok(syllables.has(w));return n+syllables.get(w);},0);});
 return {pairs:values.length,sum:values.reduce((a,b)=>a+b,0),maximum:values.length?Math.max(...values):0,overFour:values.filter(n=>n>4).length};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const r=unifiedInspect(text,built,trace),spoken=syllableQuality(text,built.syllables);
 assert.ok(spoken.maximum<=built.cap);
 return {...r,spoken};
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>at(built.total,w),bits),baseline=minimumSchedule(w=>at(built.baselineTotal,w),bits);
 // Preserve both primary lengths, regardless of larger smoke schedules.
 assert.deepEqual(schedule.slice(0,2),baseline.slice(0,2));
 const proof=proveSegmentation(wordMachine(built.resource));
 assert.equal(proof.status,'unambiguous',JSON.stringify(proof));
 const genome=built.preflightGenome;assert.ok(genome);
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
    if(i>=2){const old=control.run('encode',[payload]).value;assert.equal(old.tag,'some');assert.deepEqual(control.run('decode',[old.value]).value,{tag:'some',value:payload});witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),...row,controlQuality:tailQuality(old.value,built.scores,built.floor),controlSpoken:syllableQuality(old.value,built.syllables)});}
   }
  }
 }
 const summarise=(ws,key)=>{const q=ws.map(x=>x[key]),tokens=q.reduce((n,x)=>n+x.tokens,0);return {tokens,meanZipf:q.reduce((n,x)=>n+x.sum,0)/(100*tokens),minimumZipf:Math.min(...q.map(x=>x.minimum))/100,belowFloor:q.reduce((n,x)=>n+x.belowFloor,0),missing:q.reduce((n,x)=>n+x.missing,0)};};
 const spokenSummary=(ws,key)=>{const q=ws.map(x=>x[key]),pairs=q.reduce((n,x)=>n+x.pairs,0);return {pairs,meanSyllables:q.reduce((n,x)=>n+x.sum,0)/pairs,maximum:Math.max(...q.map(x=>x.maximum)),overFour:q.reduce((n,x)=>n+x.overFour,0)};};
 const observed=[32,33].map(size=>{
  const ws=witnesses.filter(x=>x.size===size);assert.equal(ws.length,64);
  return {size,witnesses:64,quality:summarise(ws,'quality'),controlQuality:summarise(ws,'controlQuality'),spoken:spokenSummary(ws,'spoken'),controlSpoken:spokenSummary(ws,'controlSpoken'),characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length},forms:Object.fromEntries(['finite-action','character-label','scene-label','character-first','scene-first'].map(f=>[f,ws.filter(x=>x.form===f).length])),earlyCount:ws.reduce((n,x)=>n+x.earlyCount,0),deferredCount:ws.reduce((n,x)=>n+x.deferredCount,0),secondWordSatisfied:ws.reduce((n,x)=>n+x.secondWordSatisfied,0),tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0)};
 });
 return {policy,mode:built.mode,syllableFrontier:built.syllableFrontier,cap:built.cap,mathematicalCap:built.mathematicalCap,resourceAttempts:built.resourceAttempts,floor:built.floor,parentFloor:built.parentFloor,unknownPronunciations:built.unknownPronunciations,controlId:control.id,quota:built.selected.quota,labels:built.selectedLabels,capacity22:built.total[22].toString(),genome,id:c.id,certificate:cert,proof,schedule,baseline,observed,witnesses,openingRadices:built.openingRadices.map(String),anchoredPairs:built.selectedMass[0],fullPairs:built.selectedMass[1]};
}
function main(){
 const [input,lexPath,anchorPath,extensionPath,evidencePath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&anchorPath&&extensionPath&&evidencePath&&out&&WIDTHS.includes(bits));
 const raw=readFileSync(input),frozen=JSON.parse(raw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 const anchorRaw=readFileSync(anchorPath),anchorPack=JSON.parse(anchorRaw),extensionRaw=readFileSync(extensionPath),extension=JSON.parse(extensionRaw);validateActionAnchors(anchorPack,graph);
 assert.equal(anchorPack.baseSha256,sha(raw));assert.equal(anchorPack.actionPackSha256,sha(readFileSync(PACK_PATH)));assert.equal(extension.actionPackSha256,sha(readFileSync(PACK_PATH)));
 const evidenceRaw=readFileSync(evidencePath);assert.equal(sha(evidenceRaw),EVIDENCE_SHA);const evidence=JSON.parse(evidenceRaw),scores=frequencyScores(evidence),syllables=syllableScores(evidence);
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const mode of MODES){
  try{
   const built=audit(graph,lex,anchorPack,extension,scores,syllables,policy,mode,bits),{genome,...row}=qualify(built,policy,bits);
   const target=join(out,row.id+'.genome.json'),bytes=JSON.stringify(genome)+'\n';
   if(existsSync(target))assert.equal(readFileSync(target,'utf8'),bytes);else writeFileSync(target,bytes,{flag:'wx'});
   results.push({...row,status:'canonical-and-words-only-passed'});
  }catch(e){results.push({policy,mode,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),anchorPackSha256:sha(anchorRaw),extensionSha256:sha(extensionRaw),evidenceSha256:sha(evidenceRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Smallest representable cap among capacity-feasible maximal-frequency candidates, with fixed gates and primary lengths. Mathematical cap reported separately. Existing resource limits unchanged; no claim of global representation optimality or human recall.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-and-words-only-passed'),'Inspect rejected syllable budget arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
