// Optional two-triple blocks in a parity-delimited tail. Public research only.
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
import {audit as finiteAudit,inspect as finiteInspect} from './glimmerfable-finite-action-openings.mjs';
import {audit as parityAudit} from './glimmerfable-parity-delimited-tails.mjs';
import {POLICIES,sumCounts,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
export const DOMAIN='BFL-glimmerfable-delimited-triple-blocks/1';
export const MODES=Object.freeze(['quarter-percent','one-percent']);
const sha=x=>createHash('sha256').update(x).digest('hex');
const at=(xs,i)=>xs[i]??0n;
const unique=xs=>[...new Set(xs)].sort();

// Count suffixes independently and attribute exact pair/triple mass to
// each first token. Prefer high triple gain per removed pair.
export function rootMass(graph){
 const memo=new Map();
 function count(id,n){
  const key=id+':'+n;if(memo.has(key))return memo.get(key);
  const g=graph.nodes[id],c=n===0?BigInt(g.accept):g.edges.reduce((v,e)=>v+BigInt(e.words.length)*count(e.to,n-1),0n);
  memo.set(key,c);return c;
 }
 return graph.nodes[graph.start].edges.flatMap(e=>e.words.map(word=>({word,pairs:count(e.to,1),triples:count(e.to,2)})));
}
export function selectRoots(graph,mode){
 assert.ok(MODES.includes(mode));
 const rows=rootMass(graph),full=rows.reduce((n,r)=>n+r.pairs,0n);
 const budget=full/BigInt(mode==='quarter-percent'?400:100);
 const order=rows.filter(r=>r.triples>0n).sort((a,b)=>{
  if((a.pairs===0n)!==(b.pairs===0n))return a.pairs===0n?-1:1;
  const x=a.triples*b.pairs,y=b.triples*a.pairs;
  return x>y?-1:x<y?1:a.word<b.word?-1:a.word>b.word?1:0;
 });
 const roots=new Set();let lost=0n,gained=0n;
 for(const r of order){
  if(lost+r.pairs>budget)continue;
  roots.add(r.word);lost+=r.pairs;gained+=r.triples;
 }
 assert.ok(roots.size&&gained>0n&&lost<full,'No affordable triple root set');
 return {roots,lost,gained,full,budget};
}
// Restrict the first token and accepted length; no added lexical rows.
export function rootGraph(graph,length,allow){
 assert.ok([2,3].includes(length));
 const nodes={},memo=new Map();
 function visit(id,depth){
  const key=id+':'+depth;if(memo.has(key))return memo.get(key);
  const out='r'+memo.size;memo.set(key,out);const n=graph.nodes[id];
  nodes[out]={accept:depth===length&&n.accept,edges:depth===length?[]:n.edges.map(e=>({words:depth===0?e.words.filter(allow):[...e.words],to:visit(e.to,depth+1)})).filter(e=>e.words.length)};
  return out;
 }
 const result=pruneLanguage({start:visit(graph.start,0),nodes});
 assert.ok(result);return result;
}
const radix=(g,length)=>compileCountedGrammar('row',g).rows.find(r=>r.words===length)?.capacity??0n;
// Four virtual pair slots per period: one anchored pair followed by
// three free slots. At the first free slot, either consume three pairs
// or two triples (six words in either case). Intermediate triple cannot
// terminate. Ending after any ordinary pair remains legal.
export function blockCounts(opening,A,F,P,T,U,max=512){
 assert.ok([A,F,P,T,U].every(n=>typeof n==='bigint'&&n>0n)&&P<=F);
 const d=Array.from({length:4},()=>[1n]);
 for(let w=1;w<=max;w++){
  d[0].push(A*at(d[1],w-2));
  d[1].push(P*at(d[2],w-2)+T*U*at(d[0],w-6));
  d[2].push(F*at(d[3],w-2));
  d[3].push(F*at(d[0],w-2));
 }
 return d[0].map((_,w)=>opening[0]*at(d[0],w-2)+opening[1]*at(d[0],w-3));
}
export function audit(graph,lex,policy,mode){
 assert.ok(POLICIES.includes(policy)&&MODES.includes(mode));
 const parent=finiteAudit(graph,lex,policy,'both',4),control=parityAudit(graph,lex,policy,4);
 const source=parent.resource.sentences.find(s=>s.id==='unrestricted').graph;
 const selected=selectRoots(source,mode),{roots,lost,gained,full,budget}=selected;
 const reduced=rootGraph(source,2,w=>!roots.has(w)),first=rootGraph(source,3,w=>roots.has(w)),second=rootGraph(source,3,()=>true);
 const P=radix(reduced,2),T=radix(first,3),U=radix(second,3),A=parent.globalRadices[0];
 assert.equal(P,full-lost);assert.equal(T,gained);assert.equal(full,parent.fullRadices[0]);assert.equal(U,parent.fullRadices[1]);
 const sentences=control.resource.sentences.concat([{id:'reduced-pair',graph:reduced},{id:'triple-first',graph:first},{id:'triple-second',graph:second}]);
 const states=control.resource.stories[0].states.map(s=>({...s,edges:s.edges.map(e=>({...e}))}));
 assert.equal(states.length,5);
 states[2].edges=[{grammar:'reduced-pair',to:3,maxWords:2},{grammar:'triple-first',to:5,maxWords:3}];
 states.push({accept:false,edges:[{grammar:'triple-second',to:1,maxWords:3}]});
 const resource={sentences,stories:[{id:'story',states}]};
 const byBranch=parent.subjects.map(()=>blockCounts(parent.openingRadices,A,full,P,T,U)),total=sumCounts(byBranch);
 assert.deepEqual(counts(resource,512),total);
 return {...parent,mode,resource,byBranch,total,baselineTotal:control.total,selected:{roots:[...roots].sort(),lost:String(lost),gained:String(gained),budget:String(budget),full:String(full),second:String(U),completeBlockTripleMass:String(T*U),completeBlockPairMass:String(P*full*full)}};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const clauses=text.slice(0,-1).split('. '),path=trace(text);assert.ok(path&&path.length===clauses.length);
 const opening=finiteInspect(clauses[0]+'.',built,trace);
 assert.equal(opening.openingWords,text.split(' ').length%2?3:2);
 let slot=0,required=0,anchored=0,tripleBlocks=0;
 for(let i=1;i<path.length;i++){
  const hit=c=>c.toLowerCase().split(' ').some(w=>built.global.has(w));
  if(path[i]==='triple-first'){
   assert.equal(slot%4,1);assert.equal(path[i+1],'triple-second');
   assert.ok(clauses.slice(i,i+2).every(c=>c.split(' ').length===3));
   anchored+=Number(hit(clauses[i]))+Number(hit(clauses[i+1]));tripleBlocks++;slot+=3;i++;
  }else{
   assert.equal(clauses[i].split(' ').length,2);
   assert.equal(path[i],slot%4===0?'global':slot%4===1?'reduced-pair':'unrestricted');
   if(slot%4===0){required++;assert.ok(hit(clauses[i]));}
   if(hit(clauses[i]))anchored++;slot++;
  }
 }
 assert.equal(required,Math.ceil(slot/4));
 return {...opening,tailClauses:clauses.length-1,required,anchored,tripleBlocks,virtualSlots:slot};
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>at(built.total,w),bits),baseline=minimumSchedule(w=>at(built.baselineTotal,w),bits);
 // Capacity can rise or fall: root reservation trades pair mass for triple mass.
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
  return {size,witnesses:64,characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length},tripleBlocks:ws.reduce((n,x)=>n+x.tripleBlocks,0),storiesWithTriples:ws.filter(x=>x.tripleBlocks>0).length,tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0)};
 });
 return {policy,mode:built.mode,rootSelection:built.selected,capacity22:built.total[22].toString(),genome,id:c.id,certificate:cert,proof,schedule,baseline,observed,witnesses,openingRadices:built.openingRadices.map(String),anchoredPairs:String(built.globalRadices[0]),fullPairs:String(built.fullRadices[0])};
}
function main(){
 const [input,lexPath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&out&&WIDTHS.includes(bits));
 const raw=readFileSync(input),frozen=JSON.parse(raw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const mode of MODES){
  try{
   const built=audit(graph,lex,policy,mode),{genome,...row}=qualify(built,policy,bits);
   const target=join(out,row.id+'.genome.json'),bytes=JSON.stringify(genome)+'\n';
   if(existsSync(target))assert.equal(readFileSync(target,'utf8'),bytes);else writeFileSync(target,bytes,{flag:'wx'});
   results.push({...row,status:'canonical-and-words-only-passed'});
  }catch(e){results.push({policy,mode,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Triple blocks reserve first tokens and preserve even tail length; frequency and quality are unqualified. New experimental identities only.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-and-words-only-passed'),'Inspect rejected triple-block arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
