// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as parentResources,storyCoverage as parentCoverage,PACK,GOALS,PROGRESS,SETBACKS,COMPACT} from './glimmerfable-compact-recovery.mjs';
import {sceneResources as setbackResources} from './glimmerfable-setback-recovery.mjs';
import {sceneResources as progressResources} from './glimmerfable-goal-progress.mjs';
import {sceneResources as resolutionResources} from './glimmerfable-goal-resolution.mjs';
import {sceneResources as causeResources} from './glimmerfable-cause-response.mjs';
export {PACK,GOALS,PROGRESS,SETBACKS,COMPACT};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-dense-scene-frames/1';
const roleRaw=readFileSync(new URL('./bass-ben-character-actions-v1.json',import.meta.url));
const interactionRaw=readFileSync(new URL('./bass-ben-character-interactions-v1.json',import.meta.url));
const causeRaw=readFileSync(new URL('./bass-ben-cause-response-v1.json',import.meta.url));
const goalRaw=readFileSync(new URL('./bass-ben-goal-resolution-v1.json',import.meta.url));
const progressRaw=readFileSync(new URL('./bass-ben-goal-progress-v1.json',import.meta.url));
const setbackRaw=readFileSync(new URL('./bass-ben-setback-recovery-v1.json',import.meta.url));
const compactRaw=readFileSync(new URL('./bass-ben-compact-recovery-v1.json',import.meta.url));
const denseRaw=readFileSync(new URL('./bass-ben-dense-scene-frames-v1.json',import.meta.url));
export const DENSE=JSON.parse(denseRaw);
const hash=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>[...x].sort();
export function sceneResources(pack=PACK,dense=DENSE){
 const res=parentResources(pack);
 assert.equal(dense.schema,'BFL-bass-ben-dense-scene-frames/1');
 assert.equal(dense.status,'authored-research-draft');
 assert.equal(dense.frames.length,16);
 for(const s of pack.scenes){
  const frames=dense.frames.filter(x=>x.scene===s.id);assert.equal(frames.length,2);
  const nodes=res.sentences.find(x=>x.id===s.id+'-action').graph.nodes;
  for(const [i,f] of frames.entries()){
   for(const [list,n] of [[f.verbs,4],[f.objects,16],[f.modifiers,8]])assert.ok(list.length===n&&new Set(list).size===n);
   assert.ok(!f.objects.some(x=>f.modifiers.includes(x)));
   const o='denseObject'+i,mod='denseModified'+i;
   for(const [k] of s.characters.entries()){
    const v=nodes['verb'+k];
    assert.ok(!f.verbs.some(x=>v.edges.some(e=>e.words.includes(x))),'Dense verb collision');
    v.edges.push({words:f.verbs,to:o});
   }
   nodes[o]={accept:false,edges:[{words:f.objects,to:'end'},{words:f.modifiers,to:mod}]};
   nodes[mod]={accept:false,edges:[{words:f.objects,to:'end'}]};
  }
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
// Projection is solely for reusing the parent coverage implementation.
 // A new ordinary clause is replaced by a known ordinary clause with the
 // same actor. This is deliberately NOT a reversible surface mapping.
export function storyCoverage(text,trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),setbackTrace=traceFor(setbackResources()),progressTrace=traceFor(progressResources()),resolutionTrace=traceFor(resolutionResources()),causeTrace=traceFor(causeResources())){
 const path=trace(text);assert.ok(path);
 const id=path[0].slice(0,-6),s=PACK.scenes.find(x=>x.id===id);
 const verbs=new Set(DENSE.frames.filter(x=>x.scene===id).flatMap(x=>x.verbs));
 const sentences=text.slice(0,-1).split('. ');let denseClauses=0;
 const projected=sentences.map((c,i)=>{
  if(path[i]!==id+'-action'||!verbs.has(c.toLowerCase().split(' ')[1]))return c;
  denseClauses++;
  return [c.split(' ')[0],s.verbs[0],s.objects[0]].join(' ');
 }).join('. ')+'.';
 const {parentTextSha256,wordsSaved,...base}=parentCoverage(projected,parentTrace,setbackTrace,progressTrace,resolutionTrace,causeTrace);
 return {...base,denseClauses,projectedParentTextSha256:parentTextSha256};
}
export function fixture(bytes,index){
 const d='BFL-glimmerfable-universe-scenes/1:'+bytes+':'+index; // matched panel
 return (hash(d)+hash(d+':extra')).slice(0,bytes*2);
}
function witness(genome){
 const c=compileGenome(genome),trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),setbackTrace=traceFor(setbackResources()),progressTrace=traceFor(progressResources()),resolutionTrace=traceFor(resolutionResources()),causeTrace=traceFor(causeResources()),rows=[];
 for(const bytes of [32,33])for(let index=0;index<64;index++){
  const payload=fixture(bytes,index),encoded=c.run('encode',[payload]).value;
  assert.equal(encoded.tag,'some');
  const text=encoded.value;
  assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:payload});
  rows.push({bytes,index,text,textSha256:hash(text),...storyCoverage(text,trace,parentTrace,setbackTrace,progressTrace,resolutionTrace,causeTrace)});
 }
 const byWidth=[32,33].map(bytes=>{
  const group=rows.filter(x=>x.bytes===bytes);
  const characterIds=sorted(new Set(group.flatMap(x=>x.characterIds))),settingIds=sorted(new Set(group.map(x=>x.settingId)));
  return {bytes,characterIds,settingIds,pairs:sorted(new Set(group.flatMap(x=>x.pairs.map(p=>x.settingId+':'+p)))),interactionClauses:group.reduce((n,x)=>n+x.interactionClauses,0),storiesWithInteractions:group.filter(x=>x.interactionClauses>0).length,causeClauses:group.reduce((n,x)=>n+x.causeClauses,0),storiesWithCauses:group.filter(x=>x.causeClauses>0).length,resolvedStories:group.filter(x=>x.goalResolved).length,progressStories:group.filter(x=>x.progressCount===1).length,recoveredStories:group.filter(x=>x.setbackRecovered).length,denseClauses:group.reduce((n,x)=>n+x.denseClauses,0),storiesWithDenseClauses:group.filter(x=>x.denseClauses>0).length,...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('dense-scene-frames',sceneResources(),{schema:LARGE_SCHEMA}));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'dense-scene-frames',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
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
