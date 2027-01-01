// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as parentResources,storyCoverage as parentCoverage,PACK,GOALS,PROGRESS} from './glimmerfable-goal-progress.mjs';
import {sceneResources as resolutionResources} from './glimmerfable-goal-resolution.mjs';
import {sceneResources as causeResources} from './glimmerfable-cause-response.mjs';
export {PACK,GOALS,PROGRESS};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-setback-recovery/1';
const roleRaw=readFileSync(new URL('./bass-ben-character-actions-v1.json',import.meta.url));
const interactionRaw=readFileSync(new URL('./bass-ben-character-interactions-v1.json',import.meta.url));
const causeRaw=readFileSync(new URL('./bass-ben-cause-response-v1.json',import.meta.url));
const goalRaw=readFileSync(new URL('./bass-ben-goal-resolution-v1.json',import.meta.url));
const progressRaw=readFileSync(new URL('./bass-ben-goal-progress-v1.json',import.meta.url));
const setbackRaw=readFileSync(new URL('./bass-ben-setback-recovery-v1.json',import.meta.url));
export const SETBACKS=JSON.parse(setbackRaw);
const hash=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>[...x].sort();
export function sceneResources(pack=PACK,goals=GOALS,progress=PROGRESS,setbacks=SETBACKS){
 const res=parentResources(pack,goals,progress);
 assert.equal(setbacks.schema,'BFL-bass-ben-setback-recovery/1');
 assert.equal(setbacks.status,'authored-research-draft');
 assert.equal(setbacks.scenes.length,pack.scenes.length);
 for(const [i,s] of pack.scenes.entries()){
  const frames=setbacks.scenes.filter(x=>x.id===s.id);assert.equal(frames.length,1);
  const pairs=frames[0].pairs;
  assert.equal(pairs.length,4);assert.equal(new Set(pairs.map(p=>p[0])).size,4);
  assert.ok(pairs.every(p=>p.length===4&&p[0]===p[3]));
  const graph=res.sentences.find(x=>x.id===s.id+'-progress').graph;
  const nodes=graph.nodes,actors=nodes.actor.edges[0].words;
  delete nodes.actor;
  nodes.root.edges=[{words:['then'],to:'obstacle'}];
  nodes.obstacle={accept:false,edges:[]};
  for(const [k,[subject,failure,repair,object]] of pairs.entries()){
   const words=[failure,'but',actors,repair,object,'and'];
   nodes.obstacle.edges.push({words:[subject],to:'setback'+k+'_0'});
   for(const [q,word] of words.entries()){
    const id='setback'+k+'_'+q,to=q===words.length-1?'verb':'setback'+k+'_'+(q+1);
    nodes[id]={accept:false,edges:[{words:Array.isArray(word)?word:[word],to}]};
   }
  }
  const edge=res.stories[0].states[i+1].edges.find(e=>e.grammar===s.id+'-progress');
  edge.maxWords=10;
 }
 return res;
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
export function storyCoverage(text,trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),resolutionTrace=traceFor(resolutionResources()),causeTrace=traceFor(causeResources())){
 const path=trace(text);assert.ok(path);
 const id=path[0].slice(0,-6),pos=path.indexOf(id+'-progress');
 assert.ok(pos>0&&pos<path.length-1);
 const sentences=text.slice(0,-1).split('. '),words=sentences[pos].toLowerCase().split(' ');
 assert.equal(words.length,10);
 const frame=SETBACKS.scenes.find(x=>x.id===id),pair=frame.pairs.find(p=>p[0]===words[1]);
 assert.deepEqual(pair,[words[1],words[2],words[5],words[6]]);
 sentences[pos]=['Then',words[4],words[8],words[9]].join(' ');
 const base=parentCoverage(sentences.join('. ')+'.',parentTrace,resolutionTrace,causeTrace);
 return {...base,setback:words[1],recoveryVerb:words[5],recoveryCharacter:base.progressCharacter,setbackRecovered:true};
}
export function fixture(bytes,index){
 const d='BFL-glimmerfable-universe-scenes/1:'+bytes+':'+index; // matched panel
 return (hash(d)+hash(d+':extra')).slice(0,bytes*2);
}
function witness(genome){
 const c=compileGenome(genome),trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),resolutionTrace=traceFor(resolutionResources()),causeTrace=traceFor(causeResources()),rows=[];
 for(const bytes of [32,33])for(let index=0;index<64;index++){
  const payload=fixture(bytes,index),encoded=c.run('encode',[payload]).value;
  assert.equal(encoded.tag,'some');
  const text=encoded.value;
  assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:payload});
  rows.push({bytes,index,text,textSha256:hash(text),...storyCoverage(text,trace,parentTrace,resolutionTrace,causeTrace)});
 }
 const byWidth=[32,33].map(bytes=>{
  const group=rows.filter(x=>x.bytes===bytes);
  const characterIds=sorted(new Set(group.flatMap(x=>x.characterIds))),settingIds=sorted(new Set(group.map(x=>x.settingId)));
  return {bytes,characterIds,settingIds,pairs:sorted(new Set(group.flatMap(x=>x.pairs.map(p=>x.settingId+':'+p)))),interactionClauses:group.reduce((n,x)=>n+x.interactionClauses,0),storiesWithInteractions:group.filter(x=>x.interactionClauses>0).length,causeClauses:group.reduce((n,x)=>n+x.causeClauses,0),storiesWithCauses:group.filter(x=>x.causeClauses>0).length,resolvedStories:group.filter(x=>x.goalResolved).length,progressStories:group.filter(x=>x.progressCount===1).length,recoveredStories:group.filter(x=>x.setbackRecovered).length,...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('setback-recovery',sceneResources(),{schema:LARGE_SCHEMA}));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'setback-recovery',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),causeSha256:hash(causeRaw),goalSha256:hash(goalRaw),progressSha256:hash(progressRaw),setbackSha256:hash(setbackRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
