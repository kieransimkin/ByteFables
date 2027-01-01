// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as parentResources,storyCoverage as parentCoverage,PACK,GOALS,PROGRESS,SETBACKS} from './glimmerfable-setback-recovery.mjs';
import {sceneResources as progressResources} from './glimmerfable-goal-progress.mjs';
import {sceneResources as resolutionResources} from './glimmerfable-goal-resolution.mjs';
import {sceneResources as causeResources} from './glimmerfable-cause-response.mjs';
export {PACK,GOALS,PROGRESS,SETBACKS};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-compact-recovery/1';
const roleRaw=readFileSync(new URL('./bass-ben-character-actions-v1.json',import.meta.url));
const interactionRaw=readFileSync(new URL('./bass-ben-character-interactions-v1.json',import.meta.url));
const causeRaw=readFileSync(new URL('./bass-ben-cause-response-v1.json',import.meta.url));
const goalRaw=readFileSync(new URL('./bass-ben-goal-resolution-v1.json',import.meta.url));
const progressRaw=readFileSync(new URL('./bass-ben-goal-progress-v1.json',import.meta.url));
const setbackRaw=readFileSync(new URL('./bass-ben-setback-recovery-v1.json',import.meta.url));
const compactRaw=readFileSync(new URL('./bass-ben-compact-recovery-v1.json',import.meta.url));
export const COMPACT=JSON.parse(compactRaw);
const hash=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>[...x].sort();
// Build a deterministic trie: distinct surface sentences have distinct paths.
function graphFor(rows){
 const nodes={root:{accept:false,edges:[]}};
 for(const row of rows){
  let at='root';
  for(const word of row){
   let edge=nodes[at].edges.find(e=>e.words[0]===word);
   if(!edge){
    const to='n'+Object.keys(nodes).length;
    nodes[to]={accept:false,edges:[]};edge={words:[word],to};nodes[at].edges.push(edge);
   }
   at=edge.to;
  }
  assert.equal(nodes[at].accept,false,'Duplicate compact surface sentence');
  nodes[at].accept=true;
 }
 return {start:'root',nodes};
}
export function sceneResources(pack=PACK,goals=GOALS,progress=PROGRESS,setbacks=SETBACKS,compact=COMPACT){
 const res=parentResources(pack,goals,progress,setbacks);
 assert.equal(compact.schema,'BFL-bass-ben-compact-recovery/1');
 assert.equal(compact.status,'authored-research-draft');
 assert.equal(compact.scenes.length,pack.scenes.length);
 for(const [i,s] of pack.scenes.entries()){
  const matches=compact.scenes.filter(x=>x.id===s.id);assert.equal(matches.length,1);
  const f=matches[0],goal=goals.scenes.find(x=>x.id===s.id),pairs=setbacks.scenes.find(x=>x.id===s.id).pairs;
  const actions=progress.scenes.find(x=>x.id===s.id).actions,actors=s.characters.map(x=>pack.aliases[x]);
  assert.equal(f.adjectives.length,4);
  assert.deepEqual(f.closing,goal.closing.slice(1));assert.equal(f.closing.length,3);
  assert.ok(!actors.includes(f.closing[0]));
  const rows=[];
  for(const [obstacle,failure,repair,object] of pairs){
   const adj=f.adjectives.filter(x=>x.obstacle===obstacle&&x.failure===failure);
   assert.equal(adj.length,1);assert.match(adj[0].adjective,/^[a-z]+$/);
   for(const actor of actors)for(const [verb,obj] of actions)rows.push(['then',actor,repair,adj[0].adjective,object,'and',verb,obj]);
  }
  assert.equal(rows.length,64);
  res.sentences.find(x=>x.id===s.id+'-progress').graph=graphFor(rows);
  res.sentences.find(x=>x.id===s.id+'-resolution').graph=graphFor([f.closing]);
  res.stories[0].states[i+1].edges.find(e=>e.grammar===s.id+'-progress').maxWords=8;
  res.stories[0].states[i+9].edges.find(e=>e.grammar===s.id+'-resolution').maxWords=3;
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
// Restore the exact parent surface choices for an independent coverage check.
export function expandStory(text,trace=traceFor(sceneResources())){
 const path=trace(text);assert.ok(path);
 const id=path[0].slice(0,-6),pos=path.indexOf(id+'-progress'),sentences=text.slice(0,-1).split('. ');
 assert.ok(pos>0&&pos<path.length-1);
 const words=sentences[pos].toLowerCase().split(' ');assert.equal(words.length,8);
 const f=COMPACT.scenes.find(x=>x.id===id),pairs=SETBACKS.scenes.find(x=>x.id===id).pairs;
 const found=pairs.filter(p=>p[2]===words[2]&&p[3]===words[4]&&f.adjectives.some(x=>x.obstacle===p[0]&&x.failure===p[1]&&x.adjective===words[3]));
 assert.equal(found.length,1);
 const [subject,failure,repair,object]=found[0];
 sentences[pos]=['Then',subject,failure,'but',words[1],repair,object,'and',words[6],words[7]].join(' ');
 sentences[sentences.length-1]='Finally '+f.closing.join(' ');
 return sentences.join('. ')+'.';
}
export function storyCoverage(text,trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),progressTrace=traceFor(progressResources()),resolutionTrace=traceFor(resolutionResources()),causeTrace=traceFor(causeResources())){
 const expanded=expandStory(text,trace);
 const base=parentCoverage(expanded,parentTrace,progressTrace,resolutionTrace,causeTrace);
 return {...base,parentTextSha256:hash(expanded),wordsSaved:3};
}
export function fixture(bytes,index){
 const d='BFL-glimmerfable-universe-scenes/1:'+bytes+':'+index; // matched panel
 return (hash(d)+hash(d+':extra')).slice(0,bytes*2);
}
function witness(genome){
 const c=compileGenome(genome),trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),progressTrace=traceFor(progressResources()),resolutionTrace=traceFor(resolutionResources()),causeTrace=traceFor(causeResources()),rows=[];
 for(const bytes of [32,33])for(let index=0;index<64;index++){
  const payload=fixture(bytes,index),encoded=c.run('encode',[payload]).value;
  assert.equal(encoded.tag,'some');
  const text=encoded.value;
  assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:payload});
  rows.push({bytes,index,text,textSha256:hash(text),...storyCoverage(text,trace,parentTrace,progressTrace,resolutionTrace,causeTrace)});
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
  ({record,genome}=evaluateResource('compact-recovery',sceneResources(),{schema:LARGE_SCHEMA}));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'compact-recovery',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),causeSha256:hash(causeRaw),goalSha256:hash(goalRaw),progressSha256:hash(progressRaw),setbackSha256:hash(setbackRaw),compactSha256:hash(compactRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
