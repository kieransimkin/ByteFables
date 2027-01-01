// Adaptive root-gated grounding; public synthetic fixtures only.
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
import {rootGraph} from './glimmerfable-delimited-triple-blocks.mjs';
import {POLICIES,sumCounts,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
export const DOMAIN='BFL-glimmerfable-adaptive-grounding/1';
export const MODES=Object.freeze(['four-of-ten','one-per-two']);
const sha=x=>createHash('sha256').update(x).digest('hex');
const at=(xs,i)=>xs[i]??0n;
const unique=xs=>[...new Set(xs)].sort();

// A root-hit pair already carries an anchor, so the next pair can be free.
// A root-miss pair requires an anchored successor and cannot terminate early.
export function blockMass(A,F,R){
 assert.ok([A,F,R].every(n=>typeof n==='bigint')&&A>0n&&R>0n&&R<=A&&A<=F&&R<F);
 return R*F+(F-R)*A;
}
export function requiredAnchors(mode,pairs){
 assert.ok(MODES.includes(mode)&&Number.isInteger(pairs)&&pairs>=0);
 return mode==='one-per-two'?Math.ceil(pairs/2):2*Math.floor(pairs/5)+[0,1,1,2,2][pairs%5];
}
export function adaptiveCounts(opening,A,F,R,mode,max=512){
 assert.ok(MODES.includes(mode)&&opening.length===2);
 const B=blockMass(A,F,R);
 const cycle=mode==='one-per-two'?B:A*F*F*B;
 const prefix=mode==='one-per-two'?[1n,R]:[1n,A,A*F,A*F*R,A*F*B];
 const tail=n=>n<0?0n:cycle**BigInt(Math.floor(n/prefix.length))*prefix[n%prefix.length];
 return Array.from({length:max+1},(_,w)=>{
  const l=w%2?3:2;return w<l?0n:8n*opening[l-2]*tail((w-l)/2);
 });
}
export function audit(graph,lex,anchorPack,extension,policy,mode){
 assert.ok(POLICIES.includes(policy)&&MODES.includes(mode));
 const parent=frameAudit(graph,lex,anchorPack,extension,policy,4);
 const fixed=frameAudit(graph,lex,anchorPack,extension,policy,3);
 const full=parent.resource.sentences.find(s=>s.id==='unrestricted').graph;
 const hit=rootGraph(full,2,w=>parent.global.has(w)),miss=rootGraph(full,2,w=>!parent.global.has(w));
 const radix=g=>compileCountedGrammar('pair',g).rows[0].capacity;
 const A=parent.globalRadices[0],F=parent.fullRadices[0],R=radix(hit),M=radix(miss),B=blockMass(A,F,R);
 assert.equal(R+M,F);assert.equal(radix(full),F);
 const e=(grammar,to)=>({grammar,to,maxWords:2}),state=(edges,accept=true)=>({accept,edges});
 const root=parent.resource.stories[0].states[0];
 // 0 opening, 1 split, 2 free successor, 3 required successor.
 const states=mode==='one-per-two'?[root,
  state([e('root-hit',2),e('root-miss',3)]),
  state([e('unrestricted',1)]),
  state([e('global',1)],false)
 ]:[root,
  state([e('global',2)]),state([e('unrestricted',3)]),
  state([e('root-hit',4),e('root-miss',5)]),
  state([e('unrestricted',6)]),state([e('global',6)],false),
  state([e('unrestricted',1)])
 ];
 const resource={sentences:[...parent.resource.sentences,{id:'root-hit',graph:hit},{id:'root-miss',graph:miss}],stories:[{id:'story',states}]};
 const total=adaptiveCounts(parent.openingRadices,A,F,R,mode);
 assert.deepEqual(counts(resource,512),total);
 // Compare complete groups only; partial root-miss branches cannot stop.
 return {...parent,resource,mode,total,baselineTotal:parent.total,fixedThreeTotal:fixed.total,rootMass:{anchored:String(A),full:String(F),hit:String(R),miss:String(M),block:String(B)}};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const path=trace(text),clauses=text.slice(0,-1).split('. ');assert.ok(path&&path.length===clauses.length);
 const opening=frameInspect(clauses[0]+'.',built,trace);
 assert.equal(opening.openingWords,text.split(' ').length%2?3:2);
 const tails=clauses.slice(1).map(c=>c.toLowerCase().split(' '));
 assert.ok(tails.every(ws=>ws.length===2));
 const hits=tails.map(ws=>ws.some(w=>built.global.has(w)));
 const rootHits=path.slice(1).filter(id=>id==='root-hit').length;
 const rootMisses=path.slice(1).filter(id=>id==='root-miss').length;
 for(let i=1;i<path.length;i++){
  if(path[i]==='root-hit')assert.ok(built.global.has(tails[i-1][0]));
  if(path[i]==='root-miss'){assert.ok(!built.global.has(tails[i-1][0]));assert.equal(path[i+1],'global');}
  if(path[i]==='global')assert.ok(hits[i-1]);
 }
 const required=requiredAnchors(built.mode,tails.length),anchored=hits.filter(Boolean).length;
 assert.ok(anchored>=required);
 return {...opening,tailClauses:tails.length,required,anchored,rootHits,rootMisses};
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>at(built.total,w),bits),baseline=minimumSchedule(w=>at(built.baselineTotal,w),bits);
 const fixedThree=minimumSchedule(w=>at(built.fixedThreeTotal,w),bits);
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
  return {size,witnesses:64,characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length},rootHits:ws.reduce((n,x)=>n+x.rootHits,0),rootMisses:ws.reduce((n,x)=>n+x.rootMisses,0),tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0)};
 });
 return {policy,mode:built.mode,rootMass:built.rootMass,quota:built.selected.quota,fixedThree,capacity22:built.total[22].toString(),genome,id:c.id,certificate:cert,proof,schedule,baseline,observed,witnesses,openingRadices:built.openingRadices.map(String),anchoredPairs:String(built.globalRadices[0]),fullPairs:String(built.fullRadices[0])};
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
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),anchorPackSha256:sha(anchorRaw),extensionSha256:sha(extensionRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Adaptive guarantees count lexical anchor hits, not scene continuity or grammatical quality. Root-miss branches must complete. Unfiltered tails, no human recall claim.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-and-words-only-passed'),'Inspect rejected adaptive grounding arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
