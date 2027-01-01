// Matched experiment: constrain the first two events to compatible authored frame classes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {SOURCE,stageGraph,counts,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {trioResources} from './glimmerfable-bass-ben-trio.mjs';
export const DOMAIN='BFL-glimmerfable-bass-ben-sequence/1';
export function sequenceResources(){
 const resource=trioResources();
 const states=resource.stories[0].states;
 for(const [i,t] of SOURCE.themes.entries()){
  const opening=t.id==='racing'?1:0;
  const required=1+3*i;
  resource.sentences.push(
   {id:t.id+'-prep',graph:stageGraph({...t.opening,frames:[t.opening.frames[opening]]})},
   {id:t.id+'-action',graph:stageGraph({...t.middle,frames:[t.middle.frames[1]]})}
  );
  states[0].edges[i].grammar=t.id+'-prep';
  states[required].edges[0].grammar=t.id+'-action';
 }
 return resource;
}
export function predictedSchedule(){
 const dp=counts(sequenceResources(),1024);
 let prev=0;
 return [32,33,256,264].map(size=>{
  const target=1n<<BigInt(8*(size+4));
  const words=dp.findIndex((n,w)=>w>prev&&n>=target);
  assert.ok(words>prev);prev=words;return words;
 });
}
function main(){
 const [out]=process.argv.slice(2);
 assert.ok(out&&process.argv.length===3,'Usage: glimmerfable-bass-ben-sequence.mjs OUTPUT');
 mkdirSync(out);
 const sourceSha256=createHash('sha256').update(readFileSync(new URL('./bass-ben-story-sources-v1.json',import.meta.url))).digest('hex');
 let record,genome;
 try {
  ({record,genome}=evaluateResource('sequence',sequenceResources()));
 }catch(e){record={mode:'sequence',status:'construction-error',reason:String(e.message).slice(0,240)};}
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256,records:[record],selectedModel:null,humanMemorabilityMeasured:false,limitations:'Matched authored fictional clauses; the initial two event classes are selected for thematic compatibility, not verified causal links, intentionality or human recall.'},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified','Inspect report');
 assert.deepEqual(record.capacity.map(c=>c.words),predictedSchedule());
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
