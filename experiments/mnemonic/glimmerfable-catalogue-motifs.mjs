// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as signatureResources,fixture,PACK,GOALS,PROGRESS,SETBACKS,COMPACT,DENSE,SIGNATURES} from './glimmerfable-signature-actions.mjs';
import {sceneResources as parentResources,storyCoverage as parentCoverage} from './glimmerfable-coordinated-objects.mjs';
import {sceneResources as denseResources} from './glimmerfable-dense-scene-frames.mjs';
import {sceneResources as compactResources} from './glimmerfable-compact-recovery.mjs';
import {sceneResources as setbackResources} from './glimmerfable-setback-recovery.mjs';
import {sceneResources as progressResources} from './glimmerfable-goal-progress.mjs';
import {sceneResources as resolutionResources} from './glimmerfable-goal-resolution.mjs';
import {sceneResources as causeResources} from './glimmerfable-cause-response.mjs';
export {PACK,GOALS,PROGRESS,SETBACKS,COMPACT,DENSE,fixture};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-catalogue-motifs/1';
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
const signatureRaw=readFileSync(new URL('./bass-ben-signature-actions-v1.json',import.meta.url));
export {SIGNATURES};
const motifRaw=readFileSync(new URL('./bass-ben-catalogue-motifs-v1.json',import.meta.url));
export const MOTIFS=JSON.parse(motifRaw);
export function sceneResources(motifs=MOTIFS){
 const res=signatureResources();
 assert.equal(motifs.schema,'BFL-bass-ben-catalogue-motifs/1');
 assert.equal(motifs.status,'source-linked-editorial-draft');
 assert.deepEqual(sorted(motifs.scenes.map(f=>f.scene)),sorted(PACK.scenes.map(s=>s.id)));
 for(const s of PACK.scenes){
  const f=motifs.scenes.find(x=>x.scene===s.id);
  assert.ok(f.source.url.startsWith('https://kieransimkin.co.uk/bass-ben/')&&f.source.title&&f.source.basis);
  for(const [list,n] of [[f.verbs,4],[f.objects,4],[f.adverbs,8]])assert.ok(list.length===n&&new Set(list).size===n&&list.every(w=>/^[a-z]+$/.test(w)));
  for(const [j] of s.characters.entries())for(const kind of ['named','implicit']){
   const g=res.sentences.find(x=>x.id===s.id+'-'+kind+'-'+j).graph;
   const node=g.nodes['verb'+j],roots=kind==='implicit'?[node,g.nodes[g.start]]:[node];
   for(const root of roots){
    assert.ok(!f.verbs.some(v=>root.edges.some(e=>e.words.includes(v))),'Motif verb collision');
    root.edges.push({words:[...f.verbs],to:'motifObject'});
   }
   assert.ok(!Object.hasOwn(g.nodes,'motifObject')&&!Object.hasOwn(g.nodes,'motifEnd'));
   g.nodes.motifObject={accept:false,edges:[{words:[...f.objects],to:'motifEnd'}]};
   g.nodes.motifEnd={accept:true,edges:[{words:[...f.adverbs],to:'end'}]};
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
export function expandContext(text,trace=traceFor(sceneResources())){
 const path=trace(text);assert.ok(path);
 const s=PACK.scenes.find(x=>path[0]===x.id+'-entry');
 let implicitClauses=0,pronounClauses=0,fragmentClauses=0,markedInteractions=0,focus=null;
 const sentences=text.slice(0,-1).split('. ').map((c,i)=>{
  const named=path[i].match(/-named-([0-3])$/),implicit=path[i].match(/-implicit-([0-3])$/);
  if(path[i].endsWith('-interaction')){
   focus=null;markedInteractions++;
   const words=c.toLowerCase().split(' ');assert.equal(words.shift(),'meanwhile');
   const expanded=words.join(' ');return expanded[0].toUpperCase()+expanded.slice(1);
  }
  if(named)focus=Number(named[1]);
  if(path[i].endsWith('-progress'))focus=null;
  if(!implicit)return c;
  assert.equal(focus,Number(implicit[1]));implicitClauses++;
  const actor=PACK.aliases[s.characters[focus]],words=c.toLowerCase().split(' ');
  if(words[0]==='they'){pronounClauses++;words.shift();}else fragmentClauses++;
  return actor[0].toUpperCase()+actor.slice(1)+' '+words.join(' ');
 });
 return {text:sentences.join('. ')+'.',implicitClauses,pronounClauses,fragmentClauses,markedInteractions};
}
export function storyCoverage(text,trace=traceFor(sceneResources()),parentTrace=traceFor(parentResources()),denseTrace=traceFor(denseResources()),compactTrace=traceFor(compactResources()),setbackTrace=traceFor(setbackResources()),progressTrace=traceFor(progressResources()),resolutionTrace=traceFor(resolutionResources()),causeTrace=traceFor(causeResources())){
 const expanded=expandContext(text,trace);
 const path=trace(text),s=PACK.scenes.find(x=>path[0]===x.id+'-entry');
 let signatureClauses=0,motifClauses=0;
 const motifVerbs=MOTIFS.scenes.find(x=>x.scene===s.id).verbs;
 const projected=expanded.text.slice(0,-1).split('. ').map((c,i)=>{
  if(!/-named-[0-3]$|-implicit-[0-3]$/.test(path[i]))return c;
  const words=c.toLowerCase().split(' '),character=s.characters.find(x=>PACK.aliases[x]===words[0]);
  const frame=SIGNATURES.roles.find(x=>x.character===character);
  if(motifVerbs.includes(words[1]))motifClauses++;
  else if(frame.verbs.includes(words[1]))signatureClauses++;
  else return c;
  return [c.split(' ')[0],s.verbs[0],s.objects[0]].join(' ');
 }).join('. ')+'.';
 const base=parentCoverage(projected,parentTrace,denseTrace,compactTrace,setbackTrace,progressTrace,resolutionTrace,causeTrace);
 const {text:expandedText,...usage}=expanded;
 return {...base,...usage,signatureClauses,motifClauses,contextExpandedSha256:hash(expandedText)};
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
  return {bytes,characterIds,settingIds,pairs:sorted(new Set(group.flatMap(x=>x.pairs.map(p=>x.settingId+':'+p)))),interactionClauses:group.reduce((n,x)=>n+x.interactionClauses,0),storiesWithInteractions:group.filter(x=>x.interactionClauses>0).length,causeClauses:group.reduce((n,x)=>n+x.causeClauses,0),storiesWithCauses:group.filter(x=>x.causeClauses>0).length,resolvedStories:group.filter(x=>x.goalResolved).length,progressStories:group.filter(x=>x.progressCount===1).length,recoveredStories:group.filter(x=>x.setbackRecovered).length,denseClauses:group.reduce((n,x)=>n+x.denseClauses,0),storiesWithDenseClauses:group.filter(x=>x.denseClauses>0).length,coordinatedClauses:group.reduce((n,x)=>n+x.coordinatedClauses,0),storiesWithCoordination:group.filter(x=>x.coordinatedClauses>0).length,implicitClauses:group.reduce((n,x)=>n+x.implicitClauses,0),storiesWithContext:group.filter(x=>x.implicitClauses>0).length,pronounClauses:group.reduce((n,x)=>n+x.pronounClauses,0),fragmentClauses:group.reduce((n,x)=>n+x.fragmentClauses,0),storiesWithPronouns:group.filter(x=>x.pronounClauses>0).length,storiesWithFragments:group.filter(x=>x.fragmentClauses>0).length,markedInteractions:group.reduce((n,x)=>n+x.markedInteractions,0),signatureClauses:group.reduce((n,x)=>n+x.signatureClauses,0),storiesWithSignatures:group.filter(x=>x.signatureClauses>0).length,motifClauses:group.reduce((n,x)=>n+x.motifClauses,0),storiesWithMotifs:group.filter(x=>x.motifClauses>0).length,...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('catalogue-motifs',sceneResources(),{schema:LARGE_SCHEMA,literalCapacity:true}));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'catalogue-motifs',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),causeSha256:hash(causeRaw),goalSha256:hash(goalRaw),progressSha256:hash(progressRaw),setbackSha256:hash(setbackRaw),compactSha256:hash(compactRaw),denseSha256:hash(denseRaw),signatureSha256:hash(signatureRaw),motifSha256:hash(motifRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
