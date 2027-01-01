// Exact maximum-mass root gate partition for adaptive grounding.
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
import {audit as frameAudit,inspect as frameInspect} from './glimmerfable-frame-screened-openings.mjs';
import {rootGraph,rootMass} from './glimmerfable-delimited-triple-blocks.mjs';
import {POLICIES,sumCounts,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
export const DOMAIN='BFL-glimmerfable-optimal-grounding-gates/1';
import {audit as adaptiveAudit,requiredAnchors,MODES} from './glimmerfable-adaptive-grounding.mjs';
export {MODES};
const sha=x=>createHash('sha256').update(x).digest('hex');
const at=(xs,i)=>xs[i]??0n;
const unique=xs=>[...new Set(xs)].sort();

// For every first token, compare the two admissible disjoint assignments:
// anchored first * full second, or full first * anchored second.
// Ties prefer early satisfaction (more valid partial endings).
export function optimiseGates(fullRows,anchoredRows){
 const full=new Map(),anchor=new Map();
 for(const [rows,map] of [[fullRows,full],[anchoredRows,anchor]])for(const {word,pairs} of rows){
  assert.ok(typeof word==='string'&&!map.has(word)&&typeof pairs==='bigint'&&pairs>0n);map.set(word,pairs);
 }
 for(const [w,a] of anchor)assert.ok(full.has(w)&&a<=full.get(w));
 const F=[...full.values()].reduce((a,b)=>a+b,0n),A=[...anchor.values()].reduce((a,b)=>a+b,0n);
 assert.ok(A>0n&&A<=F);
 const early=new Set(),defer=new Set();let H=0n,M=0n,B=0n;
 for(const [w,f] of full){
  const a=anchor.get(w)??0n;
  if(a*F>=f*A){early.add(w);H+=a;B+=a*F;}
  else{defer.add(w);M+=f;B+=f*A;}
 }
 assert.equal(B,H*F+M*A);
 assert.ok(B>=A*F);
 return {early,defer,A,F,H,M,B};
}
export function optimalCounts(opening,A,F,H,M,mode,max=512){
 assert.ok(MODES.includes(mode)&&opening.length===2);
 assert.ok([A,F,H,M].every(x=>typeof x==='bigint'&&x>=0n)&&A>0n&&F>=A&&H<=A&&M<=F);
 const B=H*F+M*A;
 const cycle=mode==='one-per-two'?B:A*F*F*B;
 const prefix=mode==='one-per-two'?[1n,H]:[1n,A,A*F,A*F*H,A*F*B];
 const tail=n=>n<0?0n:cycle**BigInt(Math.floor(n/prefix.length))*prefix[n%prefix.length];
 return Array.from({length:max+1},(_,w)=>{
  const l=w%2?3:2;return w<l?0n:8n*opening[l-2]*tail((w-l)/2);
 });
}
export function audit(graph,lex,anchorPack,extension,policy,mode){
 assert.ok(POLICIES.includes(policy)&&MODES.includes(mode));
 const parent=adaptiveAudit(graph,lex,anchorPack,extension,policy,mode);
 const full=parent.resource.sentences.find(s=>s.id==='unrestricted').graph;
 const anchored=parent.resource.sentences.find(s=>s.id==='global').graph;
 const {early,defer,A,F,H,M,B}=optimiseGates(rootMass(full),rootMass(anchored));
 assert.equal(A,parent.globalRadices[0]);assert.equal(F,parent.fullRadices[0]);
 const oldR=BigInt(parent.rootMass.hit),oldB=BigInt(parent.rootMass.block);
 assert.ok(H>=oldR&&B>=oldB);
 const radix=g=>compileCountedGrammar('pair',g).rows[0].capacity;
 // Degenerate all-early partition is valid; omit empty grammar and
 // unreachable debt state instead of constructing a dead language.
 assert.ok(early.size&&H>0n);
 const earlyGraph=rootGraph(anchored,2,w=>early.has(w));assert.equal(radix(earlyGraph),H);
 const deferGraph=defer.size?rootGraph(full,2,w=>defer.has(w)):null;
 if(deferGraph)assert.equal(radix(deferGraph),M);else assert.equal(M,0n);
 const old=parent.resource.stories[0].states;
 const kept=old.map((state,i)=>({state,i})).filter(({state,i})=>deferGraph||state.accept||i===0);
 const mapping=new Map(kept.map(({i},j)=>[i,j]));
 const states=kept.map(({state})=>({...state,edges:state.edges.filter(e=>deferGraph||e.grammar!=='root-miss').map(e=>({...e,grammar:e.grammar==='root-hit'?'early-anchor':e.grammar==='root-miss'?'defer-anchor':e.grammar,to:mapping.get(e.to)}))}));
 const sentences=[...parent.resource.sentences.filter(s=>!['root-hit','root-miss'].includes(s.id)),{id:'early-anchor',graph:earlyGraph},...(deferGraph?[{id:'defer-anchor',graph:deferGraph}]:[])];
 const resource={sentences,stories:[{id:'story',states}]};
 const total=optimalCounts(parent.openingRadices,A,F,H,M,mode);
 assert.deepEqual(counts(resource,512),total);
 assert.ok(total.every((n,w)=>n>=parent.total[w]));
 return {...parent,resource,total,baselineTotal:parent.total,gates:{early,defer},gateMass:{anchored:String(A),full:String(F),earlyAnchored:String(H),deferredFull:String(M),block:String(B),oldBlock:String(oldB),oldRootHit:String(oldR),earlyRoots:early.size,deferredRoots:defer.size,earlyWords:[...early].sort(),deferredWords:[...defer].sort()}};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const path=trace(text),clauses=text.slice(0,-1).split('. ');assert.ok(path&&path.length===clauses.length);
 const opening=frameInspect(clauses[0]+'.',built,trace);
 assert.equal(opening.openingWords,text.split(' ').length%2?3:2);
 const tails=clauses.slice(1).map(c=>c.toLowerCase().split(' '));
 assert.ok(tails.every(ws=>ws.length===2));
 const hits=tails.map(ws=>ws.some(w=>built.global.has(w)));
 let earlyCount=0,deferredCount=0,secondWordSatisfied=0;
 for(let i=1;i<path.length;i++){
  if(path[i]==='early-anchor'){
   assert.ok(built.gates.early.has(tails[i-1][0])&&hits[i-1]);earlyCount++;
   if(!built.global.has(tails[i-1][0]))secondWordSatisfied++;
  }
  if(path[i]==='defer-anchor'){assert.ok(built.gates.defer.has(tails[i-1][0]));assert.equal(path[i+1],'global');deferredCount++;}
  if(path[i]==='global')assert.ok(hits[i-1]);
 }
 const required=requiredAnchors(built.mode,tails.length),anchored=hits.filter(Boolean).length;
 assert.ok(anchored>=required);
 return {...opening,tailClauses:tails.length,required,anchored,earlyCount,deferredCount,secondWordSatisfied};
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>at(built.total,w),bits),baseline=minimumSchedule(w=>at(built.baselineTotal,w),bits);
 const fixedThree=minimumSchedule(w=>at(built.fixedThreeTotal,w),bits);
 assert.ok(schedule.every((w,i)=>w<=baseline[i]));
 const proof=proveSegmentation(wordMachine(built.resource));
 assert.equal(proof.status,'unambiguous',JSON.stringify(proof));
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:built.resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const cert=verifyConstruction(genome);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,bits);assert.deepEqual(cert.sizes.map(s=>s.maxWords),schedule);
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
    if(i>=2)witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),...row});
   }
  }
 }
 const observed=[32,33].map(size=>{
  const ws=witnesses.filter(x=>x.size===size);assert.equal(ws.length,64);
  return {size,witnesses:64,characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length},earlyCount:ws.reduce((n,x)=>n+x.earlyCount,0),deferredCount:ws.reduce((n,x)=>n+x.deferredCount,0),secondWordSatisfied:ws.reduce((n,x)=>n+x.secondWordSatisfied,0),tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0)};
 });
 return {policy,mode:built.mode,gateMass:built.gateMass,quota:built.selected.quota,fixedThree,capacity22:built.total[22].toString(),genome,id:c.id,certificate:cert,proof,schedule,baseline,observed,witnesses,openingRadices:built.openingRadices.map(String),anchoredPairs:String(built.globalRadices[0]),fullPairs:String(built.fullRadices[0])};
}
function main(){
 const [input,lexPath,anchorPath,extensionPath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&anchorPath&&extensionPath&&out&&WIDTHS.includes(bits));
 const raw=readFileSync(input),frozen=JSON.parse(raw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 const anchorRaw=readFileSync(anchorPath),anchorPack=JSON.parse(anchorRaw),extensionRaw=readFileSync(extensionPath),extension=JSON.parse(extensionRaw);validateActionAnchors(anchorPack,graph);
 assert.equal(anchorPack.baseSha256,sha(raw));assert.equal(anchorPack.actionPackSha256,sha(readFileSync(PACK_PATH)));assert.equal(extension.actionPackSha256,sha(readFileSync(PACK_PATH)));
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const mode of MODES){
  try{
   const built=audit(graph,lex,anchorPack,extension,policy,mode),{genome,...row}=qualify(built,policy,bits);
   const target=join(out,row.id+'.genome.json'),bytes=JSON.stringify(genome)+'\n';
   if(existsSync(target))assert.equal(readFileSync(target,'utf8'),bytes);else writeFileSync(target,bytes,{flag:'wx'});
   results.push({...row,status:'canonical-and-words-only-passed'});
  }catch(e){results.push({policy,mode,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),anchorPackSha256:sha(anchorRaw),extensionSha256:sha(extensionRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Optimality is restricted to independent disjoint root assignments for a complete two-pair group. Lexical hits are not semantic coherence. Unfiltered tails, no human recall claim.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-and-words-only-passed'),'Inspect rejected optimal gate arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
