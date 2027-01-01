// Collision-free union of finite actions and balanced nominal openings.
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
export const DOMAIN='BFL-glimmerfable-unified-openings/1';
import {audit as gateAudit,inspect as gateInspect,optimalCounts,MODES} from './glimmerfable-optimal-grounding-gates.mjs';
import {frequencyScores,tailQuality,EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
import {selectFloor,filterResource} from './glimmerfable-grounded-frequency-frontier.mjs';
import {CAPTIONS} from './glimmerfable-compact-scene-openings.mjs';
import {PACK} from './glimmerfable-vivid-role-objects.mjs';
import {overlayPairs} from './pair-overlay.mjs';
import {requiredAnchors} from './glimmerfable-adaptive-grounding.mjs';
export {MODES};
const sha=x=>createHash('sha256').update(x).digest('hex');
const at=(xs,i)=>xs[i]??0n;
const unique=xs=>[...new Set(xs)].sort();

const IDS=['global','unrestricted','early-anchor','defer-anchor'];
const roles=i=>PACK.scenes.find(s=>s.id===CAPTIONS.groups[i].setting).characters.map(c=>PACK.aliases[c]);
const radices=g=>{const rows=compileCountedGrammar('opening',g).rows;return [2,3].map(w=>rows.find(r=>r.words===w)?.capacity??0n);};
export function selectLabels(subjects,actions,scores){
 assert.equal(subjects.length,8);
 assert.equal(new Set(subjects.flat()).size,subjects.flat().length);
 const aliases=new Set(Object.values(PACK.aliases));
 const pools=subjects.map(ws=>ws.filter(w=>!actions.has(w)&&!aliases.has(w)).sort((a,b)=>(scores.get(b)??0)-(scores.get(a)??0)||(a<b?-1:a>b?1:0)));
 const quota=Math.min(...pools.map(p=>p.length));
 const labels=pools.map(p=>p.slice(0,quota).sort());
 assert.ok(labels.every(p=>p.length===quota));
 return {labels,quota,poolSizes:pools.map(p=>p.length),excluded:subjects.map((p,i)=>p.length-pools[i].length)};
}
export function expand(parent,scores){
 const selected=selectLabels(parent.subjects,parent.actions,scores),{labels,quota}=selected;
 const S=BigInt(quota);
 const sentences=parent.resource.sentences.map(s=>{
  if(!quota||s.id!=='character-first'&&!/^opening-[0-7]$/.test(s.id))return s;
  let groups;
  if(s.id==='character-first')groups=Object.values(PACK.aliases).map((alias,i)=>({id:'label-role-'+i,first:[alias],second:labels.flatMap((ws,j)=>roles(j).includes(alias)?ws:[])}));
  else {const i=Number(s.id.slice(8));groups=[{id:'label-scene-'+i,first:labels[i],second:roles(i)}];}
  const g=overlayPairs(s.graph,groups),before=radices(s.graph),after=radices(g);
  assert.deepEqual(after,[before[0]+(s.id==='character-first'?32n:4n)*S,before[1]]);
  return {...s,graph:g};
 });
 return {resource:{...parent.resource,sentences},openingRadices:[parent.openingRadices[0]+8n*S,parent.openingRadices[1]],selectedLabels:selected};
}
export function audit(graph,lex,anchorPack,extension,scores,policy,mode,bits){
 const parent=gateAudit(graph,lex,anchorPack,extension,policy,mode);
 const expanded=expand(parent,scores);
 const graphs=Object.fromEntries(expanded.resource.sentences.filter(s=>IDS.includes(s.id)).map(s=>[s.id,s.graph]));
 const {anchored,full,earlyAnchored,deferredFull}=parent.gateMass;
 const oldMass=[anchored,full,earlyAnchored,deferredFull].map(BigInt);
 const unfilteredTotal=optimalCounts(expanded.openingRadices,...oldMass,mode);
 assert.deepEqual(counts(expanded.resource,512),unfilteredTotal);
 assert.ok(unfilteredTotal.every((n,w)=>n>=parent.total[w]));
 const schedule=minimumSchedule(w=>at(unfilteredTotal,w),bits);
 const {selected,next,unfiltered}=selectFloor(graphs,scores,expanded.openingRadices,schedule.slice(0,2),bits,mode);
 const resource=filterResource(expanded.resource,graphs,scores,selected),total=optimalCounts(expanded.openingRadices,selected.A,selected.F,selected.H,selected.M,mode);
 assert.deepEqual(counts(resource,512),total);assert.ok(total.every((n,w)=>n<=unfilteredTotal[w]));
 assert.deepEqual(minimumSchedule(w=>at(total,w),bits).slice(0,2),schedule.slice(0,2));
 const vocab=new Set(Object.values(graphs.unrestricted.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 const actualVocab=new Set(Object.values(resource.sentences.find(s=>s.id==='unrestricted').graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 const record=r=>({floor:r.floor,A:String(r.A),F:String(r.F),H:String(r.H),M:String(r.M),block:String(r.H*r.F+r.M*r.A),capacities:r.capacities.map(String),feasible:r.feasible});
 return {...parent,...expanded,resource,total,baselineTotal:unfilteredTotal,control:expanded.resource,finiteOnlyTotal:parent.total,scores,floor:selected.floor,frontier:{selected:record(selected),next:record(next),unfiltered:record(unfiltered),tailVocabulary:vocab.size,retainedTailVocabulary:actualVocab.size,unknown:[...vocab].filter(w=>!scores.has(w)).length}};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const path=trace(text),clauses=text.slice(0,-1).split('. ');assert.ok(path&&path.length===clauses.length);
 const op=clauses[0].toLowerCase().split(' ');
 let row;
 if(op.length===3||path[0]==='character-first'&&built.actions.has(op[1]))row=gateInspect(text,built,trace);
 else{
  assert.equal(op.length,2);
  const reverse=path[0]==='character-first',subject=op[reverse?1:0],alias=op[reverse?0:1];
  const i=built.selectedLabels.labels.findIndex(xs=>xs.includes(subject));
  assert.ok(i>=0&&roles(i).includes(alias));if(!reverse)assert.equal(path[0],'opening-'+i);
  // The tail is unchanged. Validate its constraints using a legal
  // finite-action opening of the same character and setting.
  const action=[...built.actions].find(([,r])=>r.scene===i)?.[0];assert.ok(action);
  const prefix=alias[0].toUpperCase()+alias.slice(1)+' '+action+'.';
  const check=gateInspect([prefix,...clauses.slice(1).map(c=>c+'.')].join(' '),built,trace);
  row={...check,form:reverse?'character-label':'scene-label',tense:null,newAction:false};
  assert.equal(row.setting,CAPTIONS.groups[i].setting);
 }
 const quality=tailQuality(text,built.scores,built.floor);assert.equal(quality.belowFloor,0);
 assert.equal(row.required,requiredAnchors(built.mode,clauses.length-1));
 return {...row,quality};
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>at(built.total,w),bits),baseline=minimumSchedule(w=>at(built.baselineTotal,w),bits);
 const finiteOnly=minimumSchedule(w=>at(built.finiteOnlyTotal,w),bits);
 assert.ok(schedule.slice(0,2).every((w,i)=>w<=finiteOnly[i]));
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
  return {size,witnesses:64,quality:summarise(ws,'quality'),controlQuality:summarise(ws,'controlQuality'),characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length},forms:Object.fromEntries(['finite-action','character-label','scene-label','character-first','scene-first'].map(f=>[f,ws.filter(x=>x.form===f).length])),earlyCount:ws.reduce((n,x)=>n+x.earlyCount,0),deferredCount:ws.reduce((n,x)=>n+x.deferredCount,0),secondWordSatisfied:ws.reduce((n,x)=>n+x.secondWordSatisfied,0),tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0)};
 });
 return {policy,mode:built.mode,frontier:built.frontier,controlId:control.id,quota:built.selected.quota,labels:built.selectedLabels,finiteOnly,capacity22:built.total[22].toString(),genome,id:c.id,certificate:cert,proof,schedule,baseline,observed,witnesses,openingRadices:built.openingRadices.map(String),anchoredPairs:built.frontier.selected.A,fullPairs:built.frontier.selected.F};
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
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),anchorPackSha256:sha(anchorRaw),extensionSha256:sha(extensionRaw),evidenceSha256:sha(evidenceRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Nominal labels are not complete sentences. Collision-free balanced union with finite openings; fixed-gate frequency floor is conditional. Tail lexical proxies are not human recall or narrative coherence.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-and-words-only-passed'),'Inspect rejected unified opening arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
