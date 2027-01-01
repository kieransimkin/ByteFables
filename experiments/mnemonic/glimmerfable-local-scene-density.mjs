// Compact scene-bound GlimmerFable ablations. Public synthetic data only.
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
import {SUBJECTS} from './glimmerfable-density-first.mjs';
import {PACK,JOURNEYS} from './glimmerfable-vivid-role-objects.mjs';
import {openingGraph,anchoredCounts,anchoredGraph,validateLexicon,tokenSet} from './glimmerfable-grounded-density.mjs';

export const DOMAIN='BFL-glimmerfable-local-scene-density/1';
export const MODES=Object.freeze(['local','linked','local-first']);
export const POLICIES=Object.freeze(['strict','broad']);
const sha=x=>createHash('sha256').update(x).digest('hex');
const sorted=xs=>[...new Set(xs)].sort();
const key=xs=>JSON.stringify(sorted(xs));
const openingChoices=16n;

export function pools(lex,policy,mode){
 assert.ok(POLICIES.includes(policy)&&MODES.includes(mode));
 assert.deepEqual(lex.groups.map(g=>g.setting),SUBJECTS.groups.map(g=>g.setting));
 const byScene=new Map(lex.groups.map(g=>[g.setting,g[policy]]));
 assert.ok([...byScene.values()].every(xs=>Array.isArray(xs)&&xs.length>0));
 const global=tokenSet(lex,policy==='strict'?0:255);
 return {global,scenes:SUBJECTS.groups.map(g=>{
  const route=JOURNEYS.routes.find(x=>x.from===g.setting);assert.ok(route&&byScene.has(route.to));
  const local=new Set(byScene.get(g.setting));
  const tail=mode==='linked'?new Set([...local,...byScene.get(route.to)]):local;
  return {setting:g.setting,partner:route.to,local,tail};
 })};
}
function sceneOpening(i){
 const full=openingGraph(),e=full.nodes.root.edges[i],nodes={root:{accept:false,edges:[e]}};
 function walk(id){if(Object.hasOwn(nodes,id))return;nodes[id]=full.nodes[id];for(const e of nodes[id].edges)walk(e.to);}
 walk(e.to);
 const graph={start:'root',nodes};
 const rows=compileCountedGrammar('opening-'+i,graph).rows;
 assert.deepEqual(rows.map(r=>[r.words,r.capacity]),[[3,openingChoices]]);
 return graph;
}
export function makeResources(graph,lex,policy,mode){
 const {global,scenes}=pools(lex,policy,mode);
 const sentences=[],states=[{accept:false,edges:[]}],memo=new Map(),radices=new Map();
 function add(graph,id){
  assert.ok(!sentences.some(s=>s.id===id));
  sentences.push({id,graph});return id;
 }
 function grammar(tokens){
  const k=key(tokens);
  if(!memo.has(k)){
   const id='grounded-'+memo.size,filtered=anchoredGraph(graph,tokens);
   const actual=compileCountedGrammar(id,filtered).rows;
   const expected=anchoredCounts(graph,tokens);
   assert.deepEqual([2,3].map(w=>actual.find(r=>r.words===w)?.capacity??0n),expected);
   add(filtered,id);memo.set(k,id);radices.set(id,expected);
  }
  return memo.get(k);
 }
 const edge=(id,to)=>({grammar:id,to,maxWords:3});
 // Reserve all scene states before assigning the shared global state.
 for(let i=0;i<scenes.length;i++)states.push({accept:false,edges:[]});
 const globalState=mode==='local-first'?states.length:null;
 if(globalState!==null)states.push({accept:true,edges:[edge(grammar(global),globalState)]});
 const branches=[];
 for(const [i,s] of scenes.entries()){
  const id=add(sceneOpening(i),'opening-'+i),tail=grammar(s.tail),state=i+1;
  states[0].edges.push(edge(id,state));
  states[state]={accept:mode!=='local-first',edges:[edge(tail,globalState??state)]};
  branches.push({...s,tailId:tail,radices:radices.get(tail)});
 }
 const resource={sentences,stories:[{id:'story',states}]};
 const stats={grammars:sentences.length,states:states.length,
  tokenOccurrences:sentences.reduce((n,s)=>n+Object.values(s.graph.nodes).reduce((m,v)=>m+v.edges.reduce((k,e)=>k+e.words.length,0),0),0)};
 return {resource,branches,global,globalRadices:globalState===null?null:radices.get(states[globalState].edges[0].grammar),stats};
}
// Independently compute each setting's capacity by convolution, not by
// traversing the compiled state machine.
export function repeated([a,b],max){
 assert.ok(a>=0n&&b>=0n&&a+b>0n);
 const d=[1n];for(let w=1;w<=max;w++)d.push(a*(d[w-2]??0n)+b*(d[w-3]??0n));return d;
}
export function branchCounts(radices,globalRadices=null,max=512){
 assert.ok(Array.isArray(radices)&&radices.length>0&&Number.isInteger(max)&&max>=3&&max<=1024);
 const global=globalRadices?repeated(globalRadices,max):null;
 return radices.map(([a,b])=>{
  const d=global?global.map((_,w)=>a*(global[w-2]??0n)+b*(global[w-3]??0n)):repeated([a,b],max);
  return d.map((_,w)=>openingChoices*(d[w-3]??0n));
 });
}
export function sumCounts(branches){
 assert.ok(branches.length>0&&branches.every(b=>b.length===branches[0].length));
 return branches[0].map((_,w)=>branches.reduce((n,b)=>n+b[w],0n));
}
export function shares(branches,w){
 const n=branches.reduce((s,b)=>s+b[w],0n);assert.ok(n>0n);
 return branches.map(b=>({capacity:b[w].toString(),ppm:Number(b[w]*1000000n/n)}));
}
export function audit(graph,lex,policy,mode,bits){
 assert.ok(WIDTHS.includes(bits));
 const built=makeResources(graph,lex,policy,mode),{resource,branches,globalRadices}=built;
 const byBranch=branchCounts(branches.map(x=>x.radices),globalRadices),total=sumCounts(byBranch);
 assert.deepEqual(counts(resource,512),total);
 const schedule=minimumSchedule(w=>total[w]??0n,bits);
 return {...built,schedule,distribution:[32,33].map((size,i)=>({size,words:schedule[i],total:total[schedule[i]].toString(),settings:shares(byBranch,schedule[i]).map((s,j)=>({setting:branches[j].setting,...s}))}))};
}
export function inspectStory(text,built,mode,trace){
 const path=trace(text);assert.ok(path);
 const i=Number(path[0].replace('opening-','')),branch=built.branches[i];assert.ok(branch&&path[0]==='opening-'+i);
 const clauses=text.slice(0,-1).toLowerCase().split('. ').map(s=>s.split(' '));
 const cue=SUBJECTS.groups[i].cue,role=PACK.scenes.find(s=>s.id===branch.setting).characters.find(c=>PACK.aliases[c]===clauses[0][2]);
 assert.equal(clauses[0][0],cue);assert.ok(role);assert.equal(path.length,clauses.length);
 if(mode==='local-first')assert.ok(clauses.length>=2);
 let localClauses=0,partnerOrLocalClauses=0;
 for(const [j,ws] of clauses.slice(1).entries()){
  const required=mode==='local-first'&&j>0?built.global:branch.tail;
  assert.ok(ws.some(w=>required.has(w)),'Ungrounded tail clause');
  if(ws.some(w=>branch.local.has(w)))localClauses++;
  if(ws.some(w=>branch.tail.has(w)))partnerOrLocalClauses++;
  if(mode==='local-first'&&j===0)assert.ok(ws.some(w=>branch.local.has(w)));
 }
 return {setting:branch.setting,character:role,tailClauses:clauses.length-1,localClauses,partnerOrLocalClauses};
}
function qualify(graph,lex,policy,mode,bits){
 const built=audit(graph,lex,policy,mode,bits),{resource,schedule,distribution,stats}=built;
 // Do not widen compiler ceilings to accommodate a new experimental arm.
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const cert=verifyConstruction(genome);assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,bits);assert.deepEqual(cert.sizes.map(x=>x.maxWords),schedule);
 const c=compileGenome(genome),trace=traceFor(resource),witnesses=[];
 for(const size of SIZES){
  const payloads=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [i,payload] of payloads.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');
   assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});
   const row=inspectStory(e.value,built,mode,trace);
   if(size<=33&&i>=2)witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),...row});
  }
 }
 const observed=[32,33].map(size=>{
  const g=witnesses.filter(x=>x.size===size);assert.equal(g.length,64);
  return {size,witnesses:g.length,characters:sorted(g.map(x=>x.character)),settings:sorted(g.map(x=>x.setting)),
   settingCounts:Object.fromEntries(SUBJECTS.groups.map(s=>[s.setting,g.filter(x=>x.setting===s.setting).length])),
   tailClauses:g.reduce((n,x)=>n+x.tailClauses,0),localClauses:g.reduce((n,x)=>n+x.localClauses,0),partnerOrLocalClauses:g.reduce((n,x)=>n+x.partnerOrLocalClauses,0)};
 });
 return {genome,id:c.id,certificate:cert,schedule,distribution,stats,observed,witnesses,nearBip39:schedule[0]<=30&&schedule[1]<=31};
}
function main(){
 const [input,lexPath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&out&&WIDTHS.includes(bits));
 const raw=readFileSync(input),frozen=JSON.parse(raw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);
 const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 mkdirSync(out,{recursive:true});const results=[];
 for(const mode of MODES)for(const policy of POLICIES){
  try{
   const {genome,...record}=qualify(graph,lex,policy,mode,bits);
   results.push({mode,policy,status:'canonical-roundtrips-passed',...record});
   writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
  }catch(e){results.push({mode,policy,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Surface category constraints, not disambiguation or human coherence. Exact grammar shares are not guaranteed payload shares. Canonical recovery only.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-roundtrips-passed'),'Inspect rejected scene arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
