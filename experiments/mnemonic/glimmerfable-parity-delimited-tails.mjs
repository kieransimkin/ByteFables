// Mixed-length opening + fixed two-word tail: parity uniquely determines
// the opening length without punctuation. Public research only.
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
import {pruneLanguage} from './grammar-language-policy.mjs';
import {wordMachine,proveSegmentation} from './stateful-segmentation-proof.mjs';
import {createStatefulWordLayout} from './stateful-word-layout.mjs';
import {audit as finiteAudit,inspect as finiteInspect} from './glimmerfable-finite-action-openings.mjs';
import {POLICIES,sumCounts,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
export const DOMAIN='BFL-glimmerfable-parity-delimited-tails/1';
export const PERIODS=Object.freeze([1,2,3,4]);
const sha=x=>createHash('sha256').update(x).digest('hex');
const at=(xs,i)=>xs[i]??0n;
const unique=xs=>[...new Set(xs)].sort();

// Preserve exactly the two-word language (including rank order).
export function pairGraph(graph){
 const original=compileCountedGrammar('original',graph).rows.find(r=>r.words===2);
 assert.ok(original&&original.capacity>0n);
 const nodes={},memo=new Map();
 function visit(id,depth){
  const key=id+':'+depth;if(memo.has(key))return memo.get(key);
  const out='p'+memo.size;memo.set(key,out);const n=graph.nodes[id];
  nodes[out]={accept:depth===2&&n.accept,edges:depth===2?[]:n.edges.map(e=>({words:[...e.words],to:visit(e.to,depth+1)}))};
  return out;
 }
 const restricted=pruneLanguage({start:visit(graph.start,0),nodes});
 assert.ok(restricted);
 const rows=compileCountedGrammar('pair-only',restricted).rows;
 assert.deepEqual(rows.map(r=>[r.words,r.capacity]),[[2,original.capacity]]);
 return restricted;
}
export function parityCounts(opening,anchored,full,period,max=512){
 assert.ok(PERIODS.includes(period)&&Number.isInteger(max)&&max>=0&&max<=1024);
 assert.ok(opening.length===2&&opening.every(x=>typeof x==='bigint'&&x>0n));
 assert.ok(typeof anchored==='bigint'&&typeof full==='bigint'&&anchored>0n&&full>=anchored);
 const tail=[1n];
 for(let k=1;k<=Math.floor(max/2);k++)tail.push(tail[k-1]*((k-1)%period===0?anchored:full));
 return Array.from({length:max+1},(_,w)=>{
  const length=w%2?3:2;if(w<length)return 0n;
  return opening[length-2]*at(tail,(w-length)/2);
 });
}
export function audit(graph,lex,policy,period){
 assert.ok(POLICIES.includes(policy)&&PERIODS.includes(period));
 const parent=finiteAudit(graph,lex,policy,'both',period);
 const resource={sentences:parent.resource.sentences.map(s=>['global','unrestricted'].includes(s.id)?{id:s.id,graph:pairGraph(s.graph)}:s),
  stories:parent.resource.stories.map(s=>({...s,states:s.states.map((state,i)=>({...state,edges:state.edges.map(e=>({...e,maxWords:i===0?e.maxWords:2}))}))}))};
 const byBranch=parent.subjects.map(()=>parityCounts(parent.openingRadices,parent.globalRadices[0],parent.fullRadices[0],period));
 const total=sumCounts(byBranch);
 assert.deepEqual(counts(resource,512),total);assert.ok(total.every((n,w)=>n<=parent.total[w]));
 assert.ok(byBranch.every(row=>row.every((n,w)=>n===byBranch[0][w])));
 return {...parent,resource,byBranch,total,baselineTotal:parent.total};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const r=finiteInspect(text,built,trace),clauses=text.slice(0,-1).split('. ');
 const n=text.split(' ').length;
 assert.equal(r.openingWords,n%2?3:2);
 assert.ok(clauses.slice(1).every(c=>c.split(' ').length===2));
 return r;
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>at(built.total,w),bits),baseline=minimumSchedule(w=>at(built.baselineTotal,w),bits);
 assert.ok(schedule.every((w,i)=>w>=baseline[i]));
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
  return {size,witnesses:64,characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),openingCounts:{two:ws.filter(x=>x.openingWords===2).length,three:ws.filter(x=>x.openingWords===3).length},tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0)};
 });
 return {policy,period:built.period,genome,id:c.id,certificate:cert,proof,schedule,baseline,observed,witnesses,openingRadices:built.openingRadices.map(String),anchoredPairs:String(built.globalRadices[0]),fullPairs:String(built.fullRadices[0])};
}
function main(){
 const [input,lexPath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&out&&WIDTHS.includes(bits));
 const raw=readFileSync(input),frozen=JSON.parse(raw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const period of PERIODS){
  try{
   const built=audit(graph,lex,policy,period),{genome,...row}=qualify(built,policy,bits);
   writeFileSync(join(out,row.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
   results.push({...row,status:'canonical-and-words-only-passed'});
  }catch(e){results.push({policy,period,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Fixed two-word tails remove grammatical segmentation ambiguity, not transcription errors or semantic problems. New genome identities only.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-and-words-only-passed'),'Inspect rejected parity arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
