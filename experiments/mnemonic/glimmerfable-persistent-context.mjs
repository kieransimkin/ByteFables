// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as parentResources,storyCoverage as parentCoverage,PACK,GOALS,PROGRESS,SETBACKS,COMPACT,DENSE} from './glimmerfable-coordinated-objects.mjs';
import {sceneResources as denseResources} from './glimmerfable-dense-scene-frames.mjs';
import {sceneResources as compactResources} from './glimmerfable-compact-recovery.mjs';
import {sceneResources as setbackResources} from './glimmerfable-setback-recovery.mjs';
import {sceneResources as progressResources} from './glimmerfable-goal-progress.mjs';
import {sceneResources as resolutionResources} from './glimmerfable-goal-resolution.mjs';
import {sceneResources as causeResources} from './glimmerfable-cause-response.mjs';
export {PACK,GOALS,PROGRESS,SETBACKS,COMPACT,DENSE};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-persistent-context/1';
const roleRaw=readFileSync(new URL('./bass-ben-character-actions-v1.json',import.meta.url));
const interactionRaw=readFileSync(new URL('./bass-ben-character-interactions-v1.json',import.meta.url));
const causeRaw=readFileSync(new URL('./bass-ben-cause-response-v1.json',import.meta.url));
const goalRaw=readFileSync(new URL('./bass-ben-goal-resolution-v1.json',import.meta.url));
const progressRaw=readFileSync(new URL('./bass-ben-goal-progress-v1.json',import.meta.url));
const setbackRaw=readFileSync(new URL('./bass-ben-setback-recovery-v1.json',import.meta.url));
const compactRaw=readFileSync(new URL('./bass-ben-compact-recovery-v1.json',import.meta.url));
const denseRaw=readFileSync(new URL('./bass-ben-dense-scene-frames-v1.json',import.meta.url));

const hash=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>[...x].sort();
// The focus is the most recent explicit ordinary-action subject, never
// an object or subordinate-clause subject. Entry and recovery reset it.
function subgraph(graph,start,actor=null){
 const nodes={};
 function visit(id){
  if(Object.hasOwn(nodes,id))return;
  nodes[id]=structuredClone(graph.nodes[id]);
  for(const e of nodes[id].edges)visit(e.to);
 }
 visit(start);
 if(actor===null)return {start,nodes};
 assert.ok(!Object.hasOwn(nodes,'namedRoot'));
 nodes.namedRoot={accept:false,edges:[{words:[actor],to:start}]};
 return {start:'namedRoot',nodes};
}
export function sceneResources(pack=PACK,dense=DENSE){
 const res=parentResources(pack,dense),n=pack.scenes.length;
 assert.equal(n,8);
 const states=[{accept:false,edges:[]}],sentences=res.sentences.filter(g=>!g.id.endsWith('-action'));
 const stateId=(phase,scene,focus)=>1+phase*n*5+scene*5+focus;
 const done=1+2*n*5;
 for(const [i,s] of pack.scenes.entries()){
  const graph=res.sentences.find(x=>x.id===s.id+'-action').graph;
  const actors=s.characters.map(x=>pack.aliases[x]);
  assert.equal(actors.length,4);
  for(const [j,actor] of actors.entries()){
   const root=graph.nodes[graph.start].edges.find(e=>e.words.includes(actor));
   assert.ok(root);
   sentences.push({id:s.id+'-named-'+j,graph:subgraph(graph,root.to,actor)});
   const continuation=subgraph(graph,root.to);
   const roots=continuation.nodes[continuation.start].edges.flatMap(e=>e.words);
   const closing=COMPACT.scenes.find(x=>x.id===s.id).closing[0];
   assert.ok(!roots.some(x=>actors.includes(x)||x==='then'||x===closing));
   sentences.push({id:s.id+'-implicit-'+j,graph:continuation});
  }
  states[0].edges.push({grammar:s.id+'-entry',to:stateId(0,i,0),maxWords:4});
 }
 for(const phase of [0,1])for(const [i,s] of pack.scenes.entries())for(let focus=0;focus<=4;focus++){
  const edges=s.characters.map((_,j)=>({grammar:s.id+'-named-'+j,to:stateId(phase,i,j+1),maxWords:7}));
  if(focus)edges.push({grammar:s.id+'-implicit-'+(focus-1),to:stateId(phase,i,focus),maxWords:6});
  edges.push(phase===0?{grammar:s.id+'-progress',to:stateId(1,i,0),maxWords:8}:{grammar:s.id+'-resolution',to:done,maxWords:3});
  states.push({accept:false,edges});
 }
 states.push({accept:true,edges:[]});
 return {sentences,stories:[{id:'story',states}]};
}
export function schedule(){
 const dp=counts(sceneResources(),1024);
 let prev=0;
 return [32,33,256,264].map(size=>{
  const target=1n<<BigInt(8*(size+4));
  const w=dp.findIndex((n,i)=>i>prev&&n>=target);
  assert.ok(w>prev);prev=w;return w;
 });
}
export function expandContext(text,trace=traceFor(sceneResources())){
 const path=trace(text);assert.ok(path);
 const s=PACK.scenes.find(x=>path[0]===x.id+'-entry');
 let implicitClauses=0,focus=null;
 const sentences=text.slice(0,-1).split('. ').map((c,i)=>{
  const named=path[i].match(/-named-([0-3])$/),implicit=path[i].match(/-implicit-([0-3])$/);
  if(named)focus=Number(named[1]);
  if(path[i].endsWith('-progress'))focus=null;
  if(!implicit)return c;
  assert.equal(focus,Number(implicit[1]));implicitClauses++;
  const actor=PACK.aliases[s.characters[focus]];
  return actor[0].toUpperCase()+actor.slice(1)+' '+c.toLowerCase();
 });
 return {text:sentences.join('. ')+'.',implicitClauses};
}
export function storyCoverage(text,trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),denseTrace=traceFor(denseResources()),compactTrace=traceFor(compactResources()),setbackTrace=traceFor(setbackResources()),progressTrace=traceFor(progressResources()),resolutionTrace=traceFor(resolutionResources()),causeTrace=traceFor(causeResources())){
 const expanded=expandContext(text,trace);
 const base=parentCoverage(expanded.text,parentTrace,denseTrace,compactTrace,setbackTrace,progressTrace,resolutionTrace,causeTrace);
 return {...base,implicitClauses:expanded.implicitClauses,contextExpandedSha256:hash(expanded.text)};
}
export function fixture(bytes,index){
 const d='BFL-glimmerfable-universe-scenes/1:'+bytes+':'+index; // matched panel
 return (hash(d)+hash(d+':extra')).slice(0,bytes*2);
}
function witness(genome){
 const c=compileGenome(genome),trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),denseTrace=traceFor(denseResources()),compactTrace=traceFor(compactResources()),setbackTrace=traceFor(setbackResources()),progressTrace=traceFor(progressResources()),resolutionTrace=traceFor(resolutionResources()),causeTrace=traceFor(causeResources()),rows=[];
 for(const bytes of [32,33])for(let index=0;index<64;index++){
  const payload=fixture(bytes,index),encoded=c.run('encode',[payload]).value;
  assert.equal(encoded.tag,'some');
  const text=encoded.value;
  assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:payload});
  rows.push({bytes,index,text,textSha256:hash(text),...storyCoverage(text,trace,parentTrace,denseTrace,compactTrace,setbackTrace,progressTrace,resolutionTrace,causeTrace)});
 }
 const byWidth=[32,33].map(bytes=>{
  const group=rows.filter(x=>x.bytes===bytes);
  const characterIds=sorted(new Set(group.flatMap(x=>x.characterIds))),settingIds=sorted(new Set(group.map(x=>x.settingId)));
  return {bytes,characterIds,settingIds,pairs:sorted(new Set(group.flatMap(x=>x.pairs.map(p=>x.settingId+':'+p)))),interactionClauses:group.reduce((n,x)=>n+x.interactionClauses,0),storiesWithInteractions:group.filter(x=>x.interactionClauses>0).length,causeClauses:group.reduce((n,x)=>n+x.causeClauses,0),storiesWithCauses:group.filter(x=>x.causeClauses>0).length,resolvedStories:group.filter(x=>x.goalResolved).length,progressStories:group.filter(x=>x.progressCount===1).length,recoveredStories:group.filter(x=>x.setbackRecovered).length,denseClauses:group.reduce((n,x)=>n+x.denseClauses,0),storiesWithDenseClauses:group.filter(x=>x.denseClauses>0).length,coordinatedClauses:group.reduce((n,x)=>n+x.coordinatedClauses,0),storiesWithCoordination:group.filter(x=>x.coordinatedClauses>0).length,implicitClauses:group.reduce((n,x)=>n+x.implicitClauses,0),storiesWithContext:group.filter(x=>x.implicitClauses>0).length,...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('persistent-context',sceneResources(),{schema:LARGE_SCHEMA,literalCapacity:true}));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'persistent-context',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),causeSha256:hash(causeRaw),goalSha256:hash(goalRaw),progressSha256:hash(progressRaw),setbackSha256:hash(setbackRaw),compactSha256:hash(compactRaw),denseSha256:hash(denseRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
