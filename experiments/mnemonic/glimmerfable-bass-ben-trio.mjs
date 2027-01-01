// Matched Bass Ben experiment: all three actors may rejoin; the closing actor must act last.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {SOURCE,resources,counts,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
export const DOMAIN='BFL-glimmerfable-bass-ben-trio/1';
export function trioResources(){
 const resource=resources('staged');
 const states=[{accept:false,edges:[]}];
 for(const [i,t] of SOURCE.themes.entries()){
  const required=1+3*i,loop=required+1,closing=required+2;
  const edge=(stage,to)=>({grammar:t.id+'-'+stage,to,maxWords:4});
  states[0].edges.push(edge('opening',required));
  states.push({accept:false,edges:[edge('middle',loop)]});
  for(const accept of [false,true]){
   states.push({accept,edges:[edge('middle',loop),edge('opening',loop),edge('ending',closing)]});
  }
 }
 resource.stories[0].states=states;
 return resource;
}
export function predictedSchedule(){
 const dp=counts(trioResources(),1024);
 let prev=0;
 return [32,33,256,264].map(size=>{
  const target=1n<<BigInt(8*(size+4));
  const words=dp.findIndex((n,w)=>w>prev&&n>=target);
  assert.ok(words>prev);prev=words;return words;
 });
}
function main(){
 const [out]=process.argv.slice(2);
 assert.ok(out&&process.argv.length===3,'Usage: glimmerfable-bass-ben-trio.mjs OUTPUT');
 mkdirSync(out);
 const sourceSha256=createHash('sha256').update(readFileSync(new URL('./bass-ben-story-sources-v1.json',import.meta.url))).digest('hex');
 let record,genome;
 try {
  ({record,genome}=evaluateResource('trio',trioResources()));
 }catch(e){record={mode:'trio',status:'construction-error',reason:String(e.message).slice(0,240)};}
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256,records:[record],selectedModel:null,humanMemorabilityMeasured:false,limitations:'Matched authored fictional clauses; all three actors can recur after the mandatory companion; the last actor is fixed. Not a guarantee of balanced participation, causality or human recall.'},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified','Inspect report');
 assert.deepEqual(record.capacity.map(c=>c.words),predictedSchedule());
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
