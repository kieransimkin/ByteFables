// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as parentResources,storyCoverage as parentCoverage,PACK,ROLES,INTERACTIONS,CAUSES} from './glimmerfable-cause-response.mjs';
export {PACK,ROLES,INTERACTIONS,CAUSES};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-goal-resolution/1';
const roleRaw=readFileSync(new URL('./bass-ben-character-actions-v1.json',import.meta.url));
const interactionRaw=readFileSync(new URL('./bass-ben-character-interactions-v1.json',import.meta.url));
const causeRaw=readFileSync(new URL('./bass-ben-cause-response-v1.json',import.meta.url));
const goalRaw=readFileSync(new URL('./bass-ben-goal-resolution-v1.json',import.meta.url));
export const GOALS=JSON.parse(goalRaw);
const hash=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>[...x].sort();
function fixedGraph(words){
 assert.equal(words.length,4);
 const nodes={};
 for(const [i,word] of words.entries())nodes['n'+i]={accept:false,edges:[{words:[word],to:'n'+(i+1)}]};
 nodes.n4={accept:true,edges:[]};
 return {start:'n0',nodes};
}
export function sceneResources(pack=PACK,goals=GOALS){
 const res=parentResources(pack),states=res.stories[0].states;
 assert.equal(goals.schema,'BFL-bass-ben-goal-resolution/1');
 assert.equal(goals.status,'authored-research-draft');
 assert.equal(goals.scenes.length,pack.scenes.length);
 assert.equal(new Set(goals.scenes.map(x=>x.closing.join(' '))).size,pack.scenes.length);
 const done=states.length;
 for(const [i,s] of pack.scenes.entries()){
  const matches=goals.scenes.filter(g=>g.id===s.id);assert.equal(matches.length,1);
  const g=matches[0];assert.equal(g.opening[0],s.opener[0]);assert.equal(g.closing[0],'finally');
  assert.ok(!s.characters.map(id=>pack.aliases[id]).includes('finally'));
  res.sentences.find(x=>x.id===s.id+'-entry').graph=fixedGraph(g.opening);
  const id=s.id+'-resolution';
  res.sentences.push({id,graph:fixedGraph(g.closing)});
  states[i+1].accept=false;
  states[i+1].edges.push({grammar:id,to:done,maxWords:4});
 }
 states.push({accept:true,edges:[]});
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
export function storyCoverage(text,trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources())){
 const path=trace(text);assert.ok(path&&path.length>2);
 const id=path[0].slice(0,-6),s=PACK.scenes.find(x=>x.id===id);
 assert.ok(s&&path.at(-1)===id+'-resolution'&&path.slice(1,-1).every(x=>x===id+'-action'));
 const sentences=text.slice(0,-1).split('. ');
 const opening=s.opener.join(' '),parentText=opening[0].toUpperCase()+opening.slice(1)+'. '+sentences.slice(1,-1).join('. ')+'.';
 return {...parentCoverage(parentText,parentTrace),goalResolved:true};
}
export function fixture(bytes,index){
 const d='BFL-glimmerfable-universe-scenes/1:'+bytes+':'+index; // matched panel
 return (hash(d)+hash(d+':extra')).slice(0,bytes*2);
}
function witness(genome){
 const c=compileGenome(genome),trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),rows=[];
 for(const bytes of [32,33])for(let index=0;index<64;index++){
  const payload=fixture(bytes,index),encoded=c.run('encode',[payload]).value;
  assert.equal(encoded.tag,'some');
  const text=encoded.value;
  assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:payload});
  rows.push({bytes,index,text,textSha256:hash(text),...storyCoverage(text,trace,parentTrace)});
 }
 const byWidth=[32,33].map(bytes=>{
  const group=rows.filter(x=>x.bytes===bytes);
  const characterIds=sorted(new Set(group.flatMap(x=>x.characterIds))),settingIds=sorted(new Set(group.map(x=>x.settingId)));
  return {bytes,characterIds,settingIds,pairs:sorted(new Set(group.flatMap(x=>x.pairs.map(p=>x.settingId+':'+p)))),interactionClauses:group.reduce((n,x)=>n+x.interactionClauses,0),storiesWithInteractions:group.filter(x=>x.interactionClauses>0).length,causeClauses:group.reduce((n,x)=>n+x.causeClauses,0),storiesWithCauses:group.filter(x=>x.causeClauses>0).length,resolvedStories:group.filter(x=>x.goalResolved).length,...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('goal-resolution',sceneResources(),{schema:LARGE_SCHEMA}));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'goal-resolution',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),causeSha256:hash(causeRaw),goalSha256:hash(goalRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
