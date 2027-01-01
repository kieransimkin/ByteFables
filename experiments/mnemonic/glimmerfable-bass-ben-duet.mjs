// Matched Bass Ben experiment: allow the opener to rejoin the middle.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {SOURCE,resources,counts,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
export const DOMAIN='BFL-glimmerfable-bass-ben-duet/1';
export function duetResources(){
 const resource=resources('staged');
 const states=resource.stories[0].states;
 for(const [i,t] of SOURCE.themes.entries()){
  const loop=2+2*i;
  states[loop].edges.push({grammar:t.id+'-opening',to:loop,maxWords:4});
 }
 return resource;
}
export function predictedSchedule(){
 const dp=counts(duetResources(),1024);
 let prev=0;
 return [32,33,256,264].map(size=>{
  const target=1n<<BigInt(8*(size+4));
  const words=dp.findIndex((n,w)=>w>prev&&n>=target);
  assert.ok(words>prev);prev=words;return words;
 });
}
function main(){
 const [out]=process.argv.slice(2);
 assert.ok(out&&process.argv.length===3,'Usage: glimmerfable-bass-ben-duet.mjs OUTPUT');
 mkdirSync(out);
 const sourceSha256=createHash('sha256').update(readFileSync(new URL('./bass-ben-story-sources-v1.json',import.meta.url))).digest('hex');
 let record,genome;
 try {
  ({record,genome}=evaluateResource('duet',duetResources()));
 }catch(e){record={mode:'duet',status:'construction-error',reason:String(e.message).slice(0,240)};}
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256,records:[record],selectedModel:null,humanMemorabilityMeasured:false,limitations:'Matched authored fictional clauses; extra middle actor is a structural option, not a guarantee of balanced participation, causality or human recall.'},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified','Inspect report');
 assert.deepEqual(record.capacity.map(c=>c.words),predictedSchedule());
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
