// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as routeResources,routeFamilies,fixture,PACK} from './glimmerfable-episode-routes.mjs';
import {EPISODES} from './glimmerfable-catalogue-episodes.mjs';
import {SIGNATURES,MOTIFS} from './glimmerfable-catalogue-motifs.mjs';
export {PACK,EPISODES,fixture,routeFamilies};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-two-location-journeys/1';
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

const routeRaw=readFileSync(new URL('./bass-ben-episode-routes-v1.json',import.meta.url));
export const ROUTES=JSON.parse(routeRaw);
const journeyRaw=readFileSync(new URL('./bass-ben-journeys-v1.json',import.meta.url));
export const JOURNEYS=JSON.parse(journeyRaw);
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
export function sceneResources(journeys=JOURNEYS){
 const res=routeResources(),scenes=PACK.scenes;
 assert.equal(journeys.schema,'BFL-bass-ben-journeys/1');
 assert.equal(journeys.status,'authored-research-draft');
 assert.deepEqual(sorted(journeys.routes.map(x=>x.from)),sorted(scenes.map(x=>x.id)));
 assert.deepEqual(sorted(journeys.routes.map(x=>x.to)),sorted(scenes.map(x=>x.id)));
 const byScene=new Map(journeys.routes.map(x=>[x.from,x]));
 const id=s=>scenes.findIndex(x=>x.id===s);
 const focus=(phase,i,j)=>1+phase*40+i*5+j;
 const states=Array.from({length:114},(_,i)=>({accept:i===113,edges:[]}));
 for(const [i,s] of scenes.entries()){
  const trip=byScene.get(s.id),dest=scenes[id(trip.to)],reverse=byScene.get(trip.to);
  assert.ok(dest&&dest.id!==s.id&&reverse.to===s.id&&reverse.character===trip.character);
  assert.ok(s.characters.includes(trip.character)&&dest.characters.includes(trip.character));
  const expectedDestination=['pond','moon','farmyard'].includes(dest.id)?['the',dest.id]:EPISODES.scenes.find(x=>x.id===dest.id).opening.slice(0,2);
  assert.deepEqual(trip.destination,expectedDestination);
  const actor=PACK.aliases[trip.character];
  const rows=routeFamilies(s.id).flatMap(f=>f.steps.flatMap(step=>f.actions.map(action=>['then',actor,...step,'and',...action])));
  assert.equal(rows.length,32);
  res.sentences.find(x=>x.id===s.id+'-progress').graph=graphFor(rows);
  res.sentences.push({id:s.id+'-travel',graph:graphFor([[actor,'travelled','to',...trip.destination]])});
  const edge=(grammar,to,maxWords)=>({grammar,to,maxWords});
  states[0].edges.push(edge(s.id+'-entry',focus(0,i,0),4));
  for(const phase of [0,1])for(let j=0;j<5;j++){
   const edges=s.characters.map((_,k)=>edge(s.id+'-named-'+k,focus(phase,i,k+1),7));
   if(j)edges.push(edge(s.id+'-implicit-'+(j-1),focus(phase,i,j),7));
   edges.push(edge(s.id+'-progress',(phase?105:81)+i,8),edge(s.id+'-interaction',focus(phase,i,0),7));
   states[focus(phase,i,j)].edges=edges;
  }
  states[81+i].edges=[edge(s.id+'-resolution',89+i,3)];
  states[89+i].edges=[edge(s.id+'-travel',97+id(trip.to),5)];
  states[97+i].edges=[edge(s.id+'-entry',focus(1,i,0),4)];
  states[105+i].edges=[edge(s.id+'-resolution',113,3)];
 }
 res.stories[0].states=states;
 return res;
}
export function schedule(){
 const dp=counts(sceneResources(),1024);let prev=0;
 return [32,33,256,264].map(size=>{const target=1n<<BigInt(8*(size+4));const w=dp.findIndex((n,i)=>i>prev&&n>=target);assert.ok(w>prev);prev=w;return w;});
}
export function storyCoverage(text,trace=traceFor(sceneResources())){
 const path=trace(text);assert.ok(path);
 const clauses=text.slice(0,-1).split('. ').map(x=>x.toLowerCase().split(' '));
 const legs=[];let leg=null,focus=null,travel=null,implicitClauses=0,pronounClauses=0,fragmentClauses=0;
 const characters=new Set();
 for(const [i,g] of path.entries()){
  const c=clauses[i];
  if(g.endsWith('-entry')){
   leg={settingId:g.slice(0,-6),progressCharacter:null,routeId:null,stepIndex:null,actionIndex:null,completed:false};legs.push(leg);focus=null;continue;
  }
  const scene=PACK.scenes.find(x=>x.id===leg.settingId);
  if(g.endsWith('-travel')){
   const trip=JOURNEYS.routes.find(x=>x.from===scene.id);
   travel={from:trip.from,to:trip.to,character:trip.character};characters.add(trip.character);focus=null;continue;
  }
  if(g.endsWith('-progress')){
   const match=routeFamilies(scene.id).filter(f=>f.steps.some(x=>x.join(' ')===c.slice(2,5).join(' '))&&f.actions.some(x=>x.join(' ')===c.slice(6).join(' ')));
   assert.equal(match.length,1);
   const f=match[0],character=scene.characters.find(x=>PACK.aliases[x]===c[1]);assert.ok(character);
   Object.assign(leg,{progressCharacter:character,routeId:f.routeId,stepIndex:f.steps.findIndex(x=>x.join(' ')===c.slice(2,5).join(' ')),actionIndex:f.actions.findIndex(x=>x.join(' ')===c.slice(6).join(' '))});
   characters.add(character);focus=null;continue;
  }
  if(g.endsWith('-resolution')){leg.completed=true;focus=null;continue;}
  if(g.endsWith('-interaction')){
   for(const word of [c[1],c[3]]){const actor=scene.characters.find(x=>PACK.aliases[x]===word);assert.ok(actor);characters.add(actor);}
   focus=null;continue;
  }
  const named=g.match(/-named-([0-3])$/),implicit=g.match(/-implicit-([0-3])$/);
  if(named){focus=Number(named[1]);characters.add(scene.characters[focus]);}
  else {assert.ok(implicit);assert.equal(focus,Number(implicit[1]));implicitClauses++;if(c[0]==='they')pronounClauses++;else fragmentClauses++;}
 }
 assert.equal(legs.length,2);assert.ok(travel&&legs.every(x=>x.completed&&x.progressCharacter===travel.character));
 assert.deepEqual(legs.map(x=>x.settingId),[travel.from,travel.to]);
 return {legs,travel,characterIds:sorted(characters),implicitClauses,pronounClauses,fragmentClauses};
}
function witness(genome){
 const c=compileGenome(genome),trace=traceFor(sceneResources()),rows=[];
 for(const bytes of [32,33])for(let index=0;index<64;index++){
  const payload=fixture(bytes,index),encoded=c.run('encode',[payload]).value;assert.equal(encoded.tag,'some');
  const text=encoded.value;assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:payload});
  rows.push({bytes,index,text,textSha256:hash(text),...storyCoverage(text,trace)});
 }
 const byWidth=[32,33].map(bytes=>{
  const group=rows.filter(x=>x.bytes===bytes),characterIds=sorted(new Set(group.flatMap(x=>x.characterIds))),settingIds=sorted(new Set(group.flatMap(x=>x.legs.map(l=>l.settingId))));
  return {bytes,characterIds,settingIds,completedJourneys:group.length,completedEpisodes:group.length*2,journeyPairs:sorted(new Set(group.map(x=>x.travel.from+'>'+x.travel.to))),protagonists:sorted(new Set(group.map(x=>x.travel.character))),...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('two-location-journeys',sceneResources(),{schema:LARGE_SCHEMA,literalCapacity:true}));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'two-location-journeys',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),causeSha256:hash(causeRaw),goalSha256:hash(goalRaw),progressSha256:hash(progressRaw),setbackSha256:hash(setbackRaw),compactSha256:hash(compactRaw),denseSha256:hash(denseRaw),signatureSha256:hash(signatureRaw),motifSha256:hash(motifRaw),episodeSha256:hash(episodeRaw),routeSha256:hash(routeRaw),journeySha256:hash(journeyRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
