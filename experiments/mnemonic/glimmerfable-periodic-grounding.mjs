// Periodic lexical grounding ablation. Public synthetic fixtures only.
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
import {CAPTIONS} from './glimmerfable-compact-scene-openings.mjs';
import {POLICIES,sumCounts,shares,DOMAIN as FIXTURE_DOMAIN} from './glimmerfable-local-scene-density.mjs';
import {audit as orientationAudit,inspect as orientationInspect} from './glimmerfable-character-led-events.mjs';

export const DOMAIN='BFL-glimmerfable-periodic-grounding/1';
export const PERIODS=Object.freeze([1,2,3,4]);
const sha=x=>createHash('sha256').update(x).digest('hex');
const unique=xs=>[...new Set(xs)].sort();
const at=(xs,i)=>xs[i]??0n;
const radices=g=>{const r=compileCountedGrammar('tail',g).rows;return [2,3].map(w=>r.find(x=>x.words===w)?.capacity??0n);};

// Restrict the inherited frozen graph to exactly two or three words.
// Copy by (node,depth); remove dead paths without inventing phrases.
export function shortGraph(graph){
 const nodes={},memo=new Map();
 function visit(id,depth){
  const key=id+':'+depth;
  if(memo.has(key))return memo.get(key);
  const out='s'+memo.size;memo.set(key,out);
  const n=graph.nodes[id],edges=depth===3?[]:n.edges.map(e=>({words:[...e.words],to:visit(e.to,depth+1)}));
  nodes[out]={accept:n.accept&&(depth===2||depth===3),edges};
  return out;
 }
 const restricted=pruneLanguage({start:visit(graph.start,0),nodes});
 assert.ok(restricted);
 assert.deepEqual(radices(restricted),radices(graph));
 return restricted;
}
// A period of 1 is the unchanged all-anchored comparator.
// For k>1 the last phase of each k-clause block is unrestricted.
// Every prefix starts anchored; any unfinished block can end freely.
export function periodicCounts(anchored,full,period,max=512){
 assert.ok(PERIODS.includes(period)&&Number.isInteger(max)&&max>=0&&max<=1024);
 assert.ok([anchored,full].every(r=>r.length===2&&r.every(x=>typeof x==='bigint'&&x>=0n)&&r.some(x=>x>0n)));
 assert.ok(anchored.every((n,i)=>n<=full[i]));
 const rows=Array.from({length:period},()=>[1n]);
 for(let w=1;w<=max;w++)for(let i=0;i<period;i++){
  const [a,b]=period>1&&i===period-1?full:anchored,next=rows[(i+1)%period];
  rows[i].push(a*at(next,w-2)+b*at(next,w-3));
 }
 return rows;
}
// Exact one-axis capacity targets for a fixed opening and word budget.
// These are cardinality requirements, not a proposal to invent lexical rows.
export function densityFrontier(opening,tail,words,targetBits){
 assert.ok(typeof opening==='bigint'&&opening>0n&&tail.length===2&&tail.every(n=>typeof n==='bigint'&&n>0n));
 assert.ok(Number.isInteger(words)&&words>=6&&words<=64&&Number.isInteger(targetBits)&&targetBits>=1&&targetBits<=2304);
 const target=1n<<BigInt(targetBits),remaining=words-3;
 const count=([a,b])=>{
  const d=[1n];for(let w=1;w<=remaining;w++)d.push(a*at(d,w-2)+b*at(d,w-3));
  return opening*d[remaining];
 };
 const threshold=i=>{
  const f=n=>count(i===0?[n,tail[1]]:[tail[0],n]);
  // No pair occurs in a three-word tail, for example.
  const possible=i===0?remaining>=2&&(remaining%2===0||remaining>=5):remaining>=3&&(remaining%3===0||remaining>=5);
  if(!possible)return f(0n)>=target?'0':null;
  if(f(0n)>=target)return '0';
  let lo=0n,hi=tail[i];
  while(f(hi)<target)hi*=2n;
  while(hi-lo>1n){const m=(hi+lo)/2n;if(f(m)>=target)hi=m;else lo=m;}
  return hi.toString();
 };
 const capacity=count(tail);
 return {words,targetBits,opening:opening.toString(),capacity:capacity.toString(),floorBits:capacity.toString(2).length-1,
  minimumPairsWithTriplesFixed:threshold(0),minimumTriplesWithPairsFixed:threshold(1)};
}
export function buildResources(parent,fullGraph,period){
 assert.ok(PERIODS.includes(period));
 if(period===1)return parent.resource;
 const source=parent.resource,open=source.stories[0].states[0];
 assert.equal(source.stories[0].states.length,2);
 assert.ok(open.edges.every(e=>e.to===1));
 const states=[open];
 for(let i=0;i<period;i++)states.push({accept:true,edges:[{grammar:i===period-1?'unrestricted':'global',to:1+(i+1)%period,maxWords:3}]});
 assert.ok(!source.sentences.some(s=>s.id==='unrestricted'));
 return {sentences:[...source.sentences,{id:'unrestricted',graph:fullGraph}],stories:[{id:'story',states}]};
}
export function audit(graph,lex,policy,period){
 assert.ok(POLICIES.includes(policy)&&PERIODS.includes(period));
 const parent=orientationAudit(graph,lex,policy,'bidirectional');
 const fullGraph=shortGraph(graph),full=radices(fullGraph),anchored=parent.globalRadices;
 const tails=periodicCounts(anchored,full,period),[a,b]=parent.openingRadices;
 assert.equal(a,0n);assert.ok(b>0n);
 const byBranch=parent.subjects.map(()=>tails[0].map((_,w)=>b*at(tails[0],w-3)));
 const total=sumCounts(byBranch),resource=buildResources(parent,fullGraph,period);
 assert.deepEqual(counts(resource,512),total);
 if(period===1)assert.deepEqual(total,parent.total);
 assert.ok(total.every((n,w)=>n>=parent.total[w]));
 // Fully unrestricted tail is a capacity ceiling for these periodic arms.
 const unrestricted=periodicCounts(full,full,1)[0];
 const upper=unrestricted.map((_,w)=>8n*b*at(unrestricted,w-3));
 assert.ok(total.every((n,w)=>n<=upper[w]));
 return {...parent,resource,period,fullRadices:full,byBranch,total,baselineTotal:parent.total,upper};
}
export function inspect(text,built,trace=traceFor(built.resource)){
 const path=trace(text);assert.ok(path);
 const clauses=text.slice(0,-1).split('. ');assert.equal(clauses.length,path.length);
 // Reuse parent opening inspection with just its first complete sentence.
 const opening=orientationInspect(clauses[0]+'.',built,'bidirectional',trace);
 let required=0,anchored=0,unrestricted=0;
 for(const [i,clause] of clauses.slice(1).entries()){
  const free=built.period>1&&i%built.period===built.period-1;
  assert.equal(path[i+1],free?'unrestricted':'global');
  const hit=clause.toLowerCase().split(' ').some(w=>built.global.has(w));
  if(!free){required++;assert.ok(hit);}else unrestricted++;
  if(hit)anchored++;
 }
 assert.ok(required>=Math.ceil((clauses.length-1)*(built.period-1)/built.period));
 return {...opening,tailClauses:clauses.length-1,required,anchored,unrestricted};
}
function qualify(built,policy,bits){
 const schedule=minimumSchedule(w=>built.total[w]??0n,bits),baseline=minimumSchedule(w=>built.baselineTotal[w]??0n,bits),unrestrictedLowerBound=minimumSchedule(w=>built.upper[w]??0n,bits);
 assert.ok(schedule.every((w,i)=>w<=baseline[i]&&w>=unrestrictedLowerBound[i]));
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:built.resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const cert=verifyConstruction(genome);assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,bits);assert.deepEqual(cert.sizes.map(x=>x.maxWords),schedule);
 const c=compileGenome(genome),trace=traceFor(built.resource),witnesses=[];
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(FIXTURE_DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [i,payload] of fixtures.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});
   const row=inspect(e.value,built,trace);
   if(size<=33&&i>=2)witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),...row});
  }
 }
 const observed=[32,33].map(size=>{
  const ws=witnesses.filter(x=>x.size===size);assert.equal(ws.length,64);
  return {size,witnesses:64,characters:unique(ws.map(x=>x.character)),settings:unique(ws.map(x=>x.setting)),tailClauses:ws.reduce((n,x)=>n+x.tailClauses,0),required:ws.reduce((n,x)=>n+x.required,0),anchored:ws.reduce((n,x)=>n+x.anchored,0),unrestricted:ws.reduce((n,x)=>n+x.unrestricted,0)};
 });
 const distribution=[32,33].map((size,i)=>({size,words:schedule[i],settings:shares(built.byBranch,schedule[i]).map((r,j)=>({setting:CAPTIONS.groups[j].setting,...r}))}));
 assert.ok(distribution.every(d=>d.settings.every(s=>s.ppm===125000)));
 const capacityFloorBits=Object.fromEntries([21,22,23,24,25].map(w=>[w,{actual:built.total[w].toString(2).length-1,unrestricted:built.upper[w].toString(2).length-1}]));
 const frontier=densityFrontier(8n*built.openingRadices[1],built.fullRadices,22,256+bits);
 return {policy,period:built.period,frontier,genome,id:c.id,certificate:cert,schedule,baseline,unrestrictedLowerBound,capacityFloorBits,observed,distribution,witnesses,openingRadices:built.openingRadices.map(String),anchoredRadices:built.globalRadices.map(String),fullRadices:built.fullRadices.map(String)};
}
function main(){
 const [input,lexPath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&out&&WIDTHS.includes(bits));
 const frozenRaw=readFileSync(input),frozen=JSON.parse(frozenRaw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);
 const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 mkdirSync(out,{recursive:true});const results=[];
 for(const policy of POLICIES)for(const period of PERIODS){
  try{
   const built=audit(graph,lex,policy,period),{genome,...row}=qualify(built,policy,bits);
   writeFileSync(join(out,row.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
   results.push({...row,status:'canonical-roundtrips-passed'});
  }catch(e){results.push({policy,period,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(frozenRaw),lexiconSha256:sha(lexRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Periodic global anchor constraints, not semantic coherence. Unrestricted phases can still happen to contain anchors. Upper bound is specific to this opening and frozen short tail. Canonical recovery only.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-roundtrips-passed'),'Inspect rejected periodic arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
