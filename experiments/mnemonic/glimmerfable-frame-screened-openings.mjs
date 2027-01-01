// Frame-screened additional finite actions; public synthetic fixtures only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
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
import {ACTIONS,PACK_PATH} from './glimmerfable-finite-action-openings.mjs';
import {audit as actionAudit,inspect as actionInspect,validateActionAnchors} from './glimmerfable-action-grounded-tails.mjs';
import {pairGraph,parityCounts} from './glimmerfable-parity-delimited-tails.mjs';
import {assignBalanced} from './glimmerfable-fused-scene-events.mjs';
import {CAPTIONS} from './glimmerfable-compact-scene-openings.mjs';
import {PACK} from './glimmerfable-vivid-role-objects.mjs';
import {overlayPairs} from './pair-overlay.mjs';
import {EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
import {POLICIES,sumCounts,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
export const DOMAIN='BFL-glimmerfable-frame-screened-openings/1';
export const PERIODS=Object.freeze([3,4]);
const sha=x=>createHash('sha256').update(x).digest('hex');
const at=(xs,i)=>xs[i]??0n;
const unique=xs=>[...new Set(xs)].sort();

const roles=i=>PACK.scenes.find(s=>s.id===CAPTIONS.groups[i].setting).characters.map(c=>PACK.aliases[c]);
const radices=g=>{const r=compileCountedGrammar('radix',g).rows;return [2,3].map(w=>r.find(x=>x.words===w)?.capacity??0n);};
export function selectExtension(pack){
 assert.equal(pack.schema,'BFL-frame-screened-openings/1');assert.equal(pack.wordnetVersion,'3.0');
 assert.equal(pack.evidenceSha256,EVIDENCE_SHA);
 assert.deepEqual(pack.groups.map(g=>g.setting),CAPTIONS.groups.map(g=>g.setting));
 const reserved=new Set([...ACTIONS.groups.flatMap(g=>g.forms.flat()),...Object.values(PACK.aliases)]);
 const pools=pack.groups.map(g=>{
  const words=new Set(),roots=new Set(g.roots);
  for(const r of g.candidates){
   assert.match(r.word,/^[a-z]{2,40}$/);assert.match(r.lemma,/^[a-z]+$/);
   assert.ok(!words.has(r.word)&&!ACTIONS.groups.some(g=>g.forms.flat().includes(r.word)));
   assert.ok(['past','present'].includes(r.tense)&&r.frames.includes(2));
   assert.ok(['primary-synset','direct-troponym'].includes(r.relation)&&roots.has(r.root));
   if(r.relation==='primary-synset')assert.equal(r.sense,r.root);
   assert.ok(Number.isFinite(r.zipf)&&r.zipf>=2.5&&Number.isInteger(r.syllables)&&r.syllables>=1&&r.syllables<=3);
   words.add(r.word);
  }
  return [...words].filter(w=>!reserved.has(w));
 });
 const {quota,assigned}=assignBalanced(pools,104);
 return {quota,poolSizes:pools.map(p=>p.length),assigned,records:assigned.map((xs,i)=>xs.map(w=>pack.groups[i].candidates.find(r=>r.word===w)))};
}
export function audit(graph,lex,anchorPack,extension,policy,period){
 assert.ok(POLICIES.includes(policy)&&PERIODS.includes(period));
 const parent=actionAudit(graph,lex,anchorPack,policy,'troponym',period),selected=selectExtension(extension);
 const actions=new Map(parent.actions),newActions=new Set();
 for(const [i,rs] of selected.records.entries())for(const r of rs){
  assert.ok(!actions.has(r.word));actions.set(r.word,{scene:i,tense:r.tense});newActions.add(r.word);
 }
 const openingRadices=[parent.openingRadices[0]+4n*BigInt(selected.quota),parent.openingRadices[1]];
 const sentences=parent.resource.sentences.map(s=>{
  if(['global','unrestricted'].includes(s.id))return {...s,graph:pairGraph(s.graph)};
  if(s.id!=='character-first'||selected.quota===0)return s;
  const pairs=Object.values(PACK.aliases).map((alias,i)=>({id:'extra-action-'+i,first:[alias],second:selected.assigned.flatMap((ws,j)=>roles(j).includes(alias)?ws:[])}));
  const next=overlayPairs(s.graph,pairs),before=radices(s.graph),after=radices(next);
  assert.deepEqual(after,[before[0]+32n*BigInt(selected.quota),before[1]]);
  return {...s,graph:next};
 });
 const resource={sentences,stories:parent.resource.stories.map(s=>({...s,states:s.states.map((state,i)=>({...state,edges:state.edges.map(e=>({...e,maxWords:i===0?e.maxWords:2}))}))}))};
 const A=parent.globalRadices[0],F=parent.fullRadices[0];
 const total=parityCounts(openingRadices,A,F,period).map(n=>8n*n);
 const baselineTotal=parityCounts(parent.openingRadices,A,F,period).map(n=>8n*n);
 assert.deepEqual(counts(resource,512),total);assert.ok(total.every((n,w)=>n>=baselineTotal[w]));
 return {...parent,resource,openingRadices,actions,newActions,selected,total,baselineTotal};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const r=actionInspect(text,built,trace),clauses=text.slice(0,-1).split('. ');
 assert.equal(r.openingWords,text.split(' ').length%2?3:2);
 assert.ok(clauses.slice(1).every(c=>c.split(' ').length===2));
 return {...r,newAction:r.openingWords===2&&built.newActions.has(clauses[0].toLowerCase().split(' ')[1])};
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>at(built.total,w),bits),baseline=minimumSchedule(w=>at(built.baselineTotal,w),bits);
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
  return {size,witnesses:64,characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length},newActions:ws.filter(x=>x.newAction).length,tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0)};
 });
 return {policy,period:built.period,selection:built.selected,capacity22:built.total[22].toString(),genome,id:c.id,certificate:cert,proof,schedule,baseline,observed,witnesses,openingRadices:built.openingRadices.map(String),anchoredPairs:String(built.globalRadices[0]),fullPairs:String(built.fullRadices[0])};
}
function main(){
 const [input,lexPath,anchorPath,extensionPath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&anchorPath&&extensionPath&&out&&WIDTHS.includes(bits));
 const raw=readFileSync(input),frozen=JSON.parse(raw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 const anchorRaw=readFileSync(anchorPath),anchorPack=JSON.parse(anchorRaw),extensionRaw=readFileSync(extensionPath),extension=JSON.parse(extensionRaw);validateActionAnchors(anchorPack,graph);
 assert.equal(anchorPack.baseSha256,sha(raw));assert.equal(anchorPack.actionPackSha256,sha(readFileSync(PACK_PATH)));assert.equal(extension.actionPackSha256,sha(readFileSync(PACK_PATH)));
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const period of PERIODS){
  try{
   const built=audit(graph,lex,anchorPack,extension,policy,period),{genome,...row}=qualify(built,policy,bits);
   writeFileSync(join(out,row.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
   results.push({...row,status:'canonical-and-words-only-passed'});
  }catch(e){results.push({policy,period,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),anchorPackSha256:sha(anchorRaw),extensionSha256:sha(extensionRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Frame 2 and lexical relations screen additional forms but do not certify role-specific meaning, actual recall, or contextual sense. Unfiltered tails to isolate opening effect.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-and-words-only-passed'),'Inspect rejected frame-screened arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
