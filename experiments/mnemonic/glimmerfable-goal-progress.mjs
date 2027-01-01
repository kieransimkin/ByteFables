// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as parentResources,storyCoverage as parentCoverage,PACK,GOALS} from './glimmerfable-goal-resolution.mjs';
import {sceneResources as causeResources} from './glimmerfable-cause-response.mjs';
export {PACK,GOALS};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-goal-progress/1';
const roleRaw=readFileSync(new URL('./bass-ben-character-actions-v1.json',import.meta.url));
const interactionRaw=readFileSync(new URL('./bass-ben-character-interactions-v1.json',import.meta.url));
const causeRaw=readFileSync(new URL('./bass-ben-cause-response-v1.json',import.meta.url));
const goalRaw=readFileSync(new URL('./bass-ben-goal-resolution-v1.json',import.meta.url));
const progressRaw=readFileSync(new URL('./bass-ben-goal-progress-v1.json',import.meta.url));
export const PROGRESS=JSON.parse(progressRaw);
const hash=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>[...x].sort();
export function sceneResources(pack=PACK,goals=GOALS,progress=PROGRESS){
 const res=parentResources(pack,goals),old=res.stories[0].states;
 assert.equal(progress.schema,'BFL-bass-ben-goal-progress/1');
 assert.equal(progress.status,'authored-research-draft');
 assert.equal(progress.scenes.length,pack.scenes.length);
 const n=pack.scenes.length,done=1+2*n,states=[{accept:false,edges:structuredClone(old[0].edges)}];
 for(const [i,s] of pack.scenes.entries()){
  const matches=progress.scenes.filter(x=>x.id===s.id);assert.equal(matches.length,1);
  const f=matches[0];assert.equal(f.actions.length,4);
  assert.equal(new Set(f.actions.map(x=>x[0])).size,4);
  assert.ok(f.actions.every(x=>x.length===2));
  const actors=s.characters.map(id=>pack.aliases[id]);assert.ok(!actors.includes('then')&&!actors.includes('finally'));
  const nodes={root:{accept:false,edges:[{words:['then'],to:'actor'}]},actor:{accept:false,edges:[{words:actors,to:'verb'}]},verb:{accept:false,edges:[]},end:{accept:true,edges:[]}};
  for(const [j,[v,o]] of f.actions.entries()){
   const node='object'+j;nodes.verb.edges.push({words:[v],to:node});nodes[node]={accept:false,edges:[{words:[o],to:'end'}]};
  }
  const id=s.id+'-progress';
  res.sentences.push({id,graph:{start:'root',nodes}});
  states.push({accept:false,edges:[{...old[i+1].edges[0],to:i+1},{grammar:id,to:i+1+n,maxWords:4}]});
 }
 for(const [i,s] of pack.scenes.entries())states.push({accept:false,edges:[{...old[i+1].edges[0],to:i+1+n},{...old[i+1].edges[1],to:done}]});
 states.push({accept:true,edges:[]});res.stories[0].states=states;return res;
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
export function storyCoverage(text,trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),causeTrace=traceFor(causeResources())){
 const path=trace(text);assert.ok(path&&path.length>=3);
 const id=path[0].slice(0,-6),pos=path.indexOf(id+'-progress');
 assert.ok(pos>0&&pos<path.length-1&&path.filter(x=>x===id+'-progress').length===1);
 const sentences=text.slice(0,-1).split('. '),actor=sentences[pos].toLowerCase().split(' ')[1];
 const character=Object.keys(PACK.aliases).find(k=>PACK.aliases[k]===actor);
 assert.ok(character);
 const without=sentences.filter((_,i)=>i!==pos);
 // Parent coverage requires at least one middle action; short abstract stories
 // with only a progress action still have a valid character witness.
 const base=without.length>2?parentCoverage(without.join('. ')+'.',parentTrace,causeTrace):{settingId:id,characterIds:[],pairs:[],interactionClauses:0,causeClauses:0,goalResolved:true};
 return {...base,characterIds:sorted(new Set([...base.characterIds,character])),progressCharacter:character,progressPosition:pos,progressCount:1};
}
export function fixture(bytes,index){
 const d='BFL-glimmerfable-universe-scenes/1:'+bytes+':'+index; // matched panel
 return (hash(d)+hash(d+':extra')).slice(0,bytes*2);
}
function witness(genome){
 const c=compileGenome(genome),trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),causeTrace=traceFor(causeResources()),rows=[];
 for(const bytes of [32,33])for(let index=0;index<64;index++){
  const payload=fixture(bytes,index),encoded=c.run('encode',[payload]).value;
  assert.equal(encoded.tag,'some');
  const text=encoded.value;
  assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:payload});
  rows.push({bytes,index,text,textSha256:hash(text),...storyCoverage(text,trace,parentTrace,causeTrace)});
 }
 const byWidth=[32,33].map(bytes=>{
  const group=rows.filter(x=>x.bytes===bytes);
  const characterIds=sorted(new Set(group.flatMap(x=>x.characterIds))),settingIds=sorted(new Set(group.map(x=>x.settingId)));
  return {bytes,characterIds,settingIds,pairs:sorted(new Set(group.flatMap(x=>x.pairs.map(p=>x.settingId+':'+p)))),interactionClauses:group.reduce((n,x)=>n+x.interactionClauses,0),storiesWithInteractions:group.filter(x=>x.interactionClauses>0).length,causeClauses:group.reduce((n,x)=>n+x.causeClauses,0),storiesWithCauses:group.filter(x=>x.causeClauses>0).length,resolvedStories:group.filter(x=>x.goalResolved).length,progressStories:group.filter(x=>x.progressCount===1).length,...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('goal-progress',sceneResources(),{schema:LARGE_SCHEMA}));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'goal-progress',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),causeSha256:hash(causeRaw),goalSha256:hash(goalRaw),progressSha256:hash(progressRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
