// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as episodeResources,fixture,PACK,GOALS,PROGRESS,SETBACKS,COMPACT,DENSE,EPISODES} from './glimmerfable-catalogue-episodes.mjs';
import {SIGNATURES,MOTIFS} from './glimmerfable-catalogue-motifs.mjs';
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
export const DOMAIN='BFL-glimmerfable-episode-routes/1';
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
export {MOTIFS};
const episodeRaw=readFileSync(new URL('./bass-ben-catalogue-episodes-v1.json',import.meta.url));
export {EPISODES};
const routeRaw=readFileSync(new URL('./bass-ben-episode-routes-v1.json',import.meta.url));
export const ROUTES=JSON.parse(routeRaw);
// Fixed-length prefix trie for the independently authored episode choices.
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
  assert.equal(nodes[at].accept,false,'Duplicate episode choice');nodes[at].accept=true;
 }
 return {start:'root',nodes};
}
export function routeFamilies(scene,routes=ROUTES){
 const first=EPISODES.scenes.find(f=>f.id===scene),second=routes.scenes.find(f=>f.id===scene);
 assert.ok(first&&second);
 return [{routeId:'original',steps:first.steps,actions:first.actions},second];
}
export function sceneResources(routes=ROUTES){
 const res=episodeResources();
 assert.equal(routes.schema,'BFL-bass-ben-episode-routes/1');
 assert.equal(routes.status,'authored-research-draft');
 assert.deepEqual(sorted(routes.scenes.map(f=>f.id)),sorted(PACK.scenes.map(s=>s.id)));
 assert.equal(new Set(routes.scenes.map(f=>f.routeId)).size,8);
 for(const s of PACK.scenes){
  const families=routeFamilies(s.id,routes),rows=[];
  assert.ok(/^[a-z]+(?:-[a-z]+)*$/.test(families[1].routeId)&&families[1].routeId!=='original');
  for(const key of ['steps','actions']){
   const lists=families.map(f=>f[key]);
   for(const list of lists){
    assert.equal(list.length,4);
    assert.ok(list.every(x=>x.length===(key==='steps'?3:2)&&x.every(w=>/^[a-z]+$/.test(w))));
   }
   assert.equal(new Set(lists.flat().map(x=>x.join(' '))).size,8,'Cross-route collision');
  }
  for(const f of families)for(const character of s.characters)for(const step of f.steps)for(const action of f.actions)
   rows.push(['then',PACK.aliases[character],...step,'and',...action]);
  assert.equal(rows.length,128);
  res.sentences.find(x=>x.id===s.id+'-progress').graph=graphFor(rows);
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
 const episode=EPISODES.scenes.find(x=>x.id===s.id),position=path.indexOf(s.id+'-progress');
 const cap=words=>{const t=words.join(' ');return t[0].toUpperCase()+t.slice(1);};
 const rawStep=expanded.text.slice(0,-1).split('. ')[position].toLowerCase().split(' ');
 const matching=routeFamilies(s.id).filter(f=>f.steps.some(x=>x.join(' ')===rawStep.slice(2,5).join(' '))&&f.actions.some(x=>x.join(' ')===rawStep.slice(6).join(' ')));
 assert.equal(matching.length,1);
 const route=matching[0],stepIndex=route.steps.findIndex(x=>x.join(' ')===rawStep.slice(2,5).join(' ')),actionIndex=route.actions.findIndex(x=>x.join(' ')===rawStep.slice(6).join(' '));
 assert.ok(stepIndex>=0&&actionIndex>=0);
 const oldPair=SETBACKS.scenes.find(x=>x.id===s.id).pairs[stepIndex];
 const oldShort=COMPACT.scenes.find(x=>x.id===s.id);
 const adj=oldShort.adjectives.find(x=>x.obstacle===oldPair[0]&&x.failure===oldPair[1]).adjective;
 const oldAction=PROGRESS.scenes.find(x=>x.id===s.id).actions[actionIndex];
 const projected=expanded.text.slice(0,-1).split('. ').map((c,i)=>{
  if(i===0)return cap(GOALS.scenes.find(x=>x.id===s.id).opening);
  if(i===position)return cap(['then',rawStep[1],oldPair[2],adj,oldPair[3],'and',...oldAction]);
  if(i===path.length-1)return cap(oldShort.closing);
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
 return {...base,...usage,signatureClauses,motifClauses,contextExpandedSha256:hash(expandedText),episodeSource:episode.source.url,episodeRoute:route.routeId,episodeStepIndex:stepIndex,episodeActionIndex:actionIndex,episodeCompleted:true};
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
  return {bytes,characterIds,settingIds,pairs:sorted(new Set(group.flatMap(x=>x.pairs.map(p=>x.settingId+':'+p)))),interactionClauses:group.reduce((n,x)=>n+x.interactionClauses,0),storiesWithInteractions:group.filter(x=>x.interactionClauses>0).length,causeClauses:group.reduce((n,x)=>n+x.causeClauses,0),storiesWithCauses:group.filter(x=>x.causeClauses>0).length,resolvedStories:group.filter(x=>x.goalResolved).length,progressStories:group.filter(x=>x.progressCount===1).length,recoveredStories:group.filter(x=>x.setbackRecovered).length,denseClauses:group.reduce((n,x)=>n+x.denseClauses,0),storiesWithDenseClauses:group.filter(x=>x.denseClauses>0).length,coordinatedClauses:group.reduce((n,x)=>n+x.coordinatedClauses,0),storiesWithCoordination:group.filter(x=>x.coordinatedClauses>0).length,implicitClauses:group.reduce((n,x)=>n+x.implicitClauses,0),storiesWithContext:group.filter(x=>x.implicitClauses>0).length,pronounClauses:group.reduce((n,x)=>n+x.pronounClauses,0),fragmentClauses:group.reduce((n,x)=>n+x.fragmentClauses,0),storiesWithPronouns:group.filter(x=>x.pronounClauses>0).length,storiesWithFragments:group.filter(x=>x.fragmentClauses>0).length,markedInteractions:group.reduce((n,x)=>n+x.markedInteractions,0),signatureClauses:group.reduce((n,x)=>n+x.signatureClauses,0),storiesWithSignatures:group.filter(x=>x.signatureClauses>0).length,motifClauses:group.reduce((n,x)=>n+x.motifClauses,0),storiesWithMotifs:group.filter(x=>x.motifClauses>0).length,completedEpisodes:group.filter(x=>x.episodeCompleted).length,originalRoutes:group.filter(x=>x.episodeRoute==='original').length,alternateRoutes:group.filter(x=>x.episodeRoute!=='original').length,routePairs:sorted(new Set(group.map(x=>x.settingId+':'+x.episodeRoute))),...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('episode-routes',sceneResources(),{schema:LARGE_SCHEMA,literalCapacity:true}));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'episode-routes',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),causeSha256:hash(causeRaw),goalSha256:hash(goalRaw),progressSha256:hash(progressRaw),setbackSha256:hash(setbackRaw),compactSha256:hash(compactRaw),denseSha256:hash(denseRaw),signatureSha256:hash(signatureRaw),motifSha256:hash(motifRaw),episodeSha256:hash(episodeRaw),routeSha256:hash(routeRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
