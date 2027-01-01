// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as shortResources,SHORT_ROLES,EVENTS,shortStep,DESTINATIONS,OBJECT_CONTEXT,choices,HANDOFFS,VARIABLES,routeFamilies,fixture,PACK} from './glimmerfable-short-role-actions.mjs';
import {JOURNEYS} from './glimmerfable-two-location-journeys.mjs';
import {EPISODES} from './glimmerfable-catalogue-episodes.mjs';
import {SIGNATURES,MOTIFS} from './glimmerfable-catalogue-motifs.mjs';
export {PACK,EPISODES,fixture,routeFamilies};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-vivid-role-objects/1';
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
const shortRoleRaw=readFileSync(new URL('./bass-ben-short-role-actions-v1.json',import.meta.url));
export {SHORT_ROLES};
const vividRaw=readFileSync(new URL('./bass-ben-vivid-role-objects-v1.json',import.meta.url));
export const VIVID_ROLES=JSON.parse(vividRaw);
const motifRaw=readFileSync(new URL('./bass-ben-catalogue-motifs-v1.json',import.meta.url));
export {MOTIFS};
const episodeRaw=readFileSync(new URL('./bass-ben-catalogue-episodes-v1.json',import.meta.url));

const routeRaw=readFileSync(new URL('./bass-ben-episode-routes-v1.json',import.meta.url));
export const ROUTES=JSON.parse(routeRaw);
const journeyRaw=readFileSync(new URL('./bass-ben-journeys-v1.json',import.meta.url));
export {JOURNEYS};
const handoffRaw=readFileSync(new URL('./bass-ben-causal-handoffs-v1.json',import.meta.url));
export {HANDOFFS};
const variableRaw=readFileSync(new URL('./bass-ben-variable-handoffs-v1.json',import.meta.url));
export {VARIABLES,choices};
const objectRaw=readFileSync(new URL('./bass-ben-object-context-v1.json',import.meta.url));
export {OBJECT_CONTEXT};
const destinationRaw=readFileSync(new URL('./bass-ben-compact-destinations-v1.json',import.meta.url));
export {DESTINATIONS};
const eventRaw=readFileSync(new URL('./bass-ben-compact-events-v1.json',import.meta.url));
export {EVENTS,shortStep};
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
export function sceneResources(pack=VIVID_ROLES){
 const res=shortResources();
 assert.equal(pack.schema,'BFL-bass-ben-vivid-role-objects/1');
 assert.equal(pack.status,'authored-research-draft');
 assert.deepEqual(sorted(pack.roles.map(x=>x.character)),sorted(Object.keys(PACK.aliases)));
 for(const s of PACK.scenes)for(const [j,character] of s.characters.entries()){
  const f=pack.roles.find(x=>x.character===character),verbs=f.frames.flatMap(x=>x.verbs);
  assert.ok(f.frames.length===4&&verbs.length===16&&new Set(verbs).size===16);
  assert.ok(f.frames.every(x=>x.verbs.length===4&&x.objects.length===8&&new Set(x.objects).size===8&&[...x.verbs,...x.objects].every(w=>/^[a-z]+$/.test(w))));
  for(const kind of ['named','implicit']){
   const g=res.sentences.find(x=>x.id===s.id+'-'+kind+'-'+j).graph;
   const roots=kind==='implicit'?[g.nodes['verb'+j],g.nodes[g.start]]:[g.nodes['verb'+j]];
   for(const root of roots){
    assert.ok(!root.edges.some(e=>e.words.some(w=>verbs.includes(w))),'Vivid role verb collision');
    for(const [k,frame] of f.frames.entries())root.edges.push({words:[...frame.verbs],to:'vividObject'+k});
   }
   for(const [k,frame] of f.frames.entries()){
    const id='vividObject'+k;assert.ok(!Object.hasOwn(g.nodes,id));
    g.nodes[id]={accept:false,edges:[{words:[...frame.objects],to:'signatureEnd'}]};
   }
  }
 }
 for(const state of res.stories[0].states){
  const roots=new Set();
  for(const e of state.edges){
   const g=res.sentences.find(x=>x.id===e.grammar).graph;
   for(const w of g.nodes[g.start].edges.flatMap(x=>x.words)){
    assert.ok(!roots.has(w),'Vivid role story root collision');roots.add(w);
   }
  }
 }
 return res;
}
export function schedule(){
 const dp=counts(sceneResources(),1024);let prev=0;
 return [32,33,256,264].map(size=>{const target=1n<<BigInt(8*(size+4));const w=dp.findIndex((n,i)=>i>prev&&n>=target);assert.ok(w>prev);prev=w;return w;});
}
export function storyCoverage(text,trace=traceFor(sceneResources())){
 const path=trace(text);assert.ok(path);
 const clauses=text.slice(0,-1).split('. ').map(x=>x.toLowerCase().split(' '));
 const legs=[];let leg=null,focus=null,travel=null,handoff=null,selected=null,objectPronouns=0,compoundClauses=0,shortRoleClauses=0,vividRoleClauses=0,implicitClauses=0,pronounClauses=0,fragmentClauses=0;
 const characters=new Set();
 for(const [i,g] of path.entries()){
  const c=clauses[i];
  if(g.endsWith('-entry')){
   leg={settingId:g.slice(0,-6),progressCharacter:null,routeId:null,stepIndex:null,actionIndex:null,completed:false};legs.push(leg);focus=null;continue;
  }
  const scene=PACK.scenes.find(x=>x.id===leg.settingId);
  if(g.endsWith('-acquire')){
   const h=choices(scene.id)[selected];assert.ok(h);
   assert.equal(c.at(-1),h.resource);assert.equal(leg.progressCharacter,JOURNEYS.routes.find(x=>x.from===scene.id).character);
   leg.completed=true;handoff={resource:h.resource,acquire:h.acquire,acquired:true,carried:false,used:false,actionIndex:null,mannerIndex:null};focus=null;continue;
  }
  if(g.endsWith('-travel')){
   const trip=JOURNEYS.routes.find(x=>x.from===scene.id);
   assert.ok(handoff&&handoff.acquired&&c[0]==='carried'&&[handoff.resource,OBJECT_CONTEXT.pronouns[handoff.resource]].includes(c[1]));handoff.carried=true;
   if(c[1]!==handoff.resource)objectPronouns++;
   assert.deepEqual(c.slice(3,5),trip.destination);assert.deepEqual(c.slice(5),DESTINATIONS.purposes[trip.to]);
   travel={from:trip.from,to:trip.to,character:trip.character};characters.add(trip.character);
   leg={settingId:trip.to,progressCharacter:null,routeId:null,stepIndex:null,actionIndex:null,completed:false};legs.push(leg);focus=null;continue;
  }
  if(g.endsWith('-use')){
   assert.ok(travel&&handoff?.carried&&c[4]==='with'&&[handoff.resource,OBJECT_CONTEXT.pronouns[handoff.resource]].includes(c[5]));
   if(c[5]!==handoff.resource)objectPronouns++;
   const h=choices(travel.from)[selected];
   const actionIndex=h.actions.findIndex(([verb,obj])=>OBJECT_CONTEXT.past[verb]===c[2]&&obj===c[3]),mannerIndex=h.adverbs.indexOf(c[1]);
   assert.ok(actionIndex>=0&&mannerIndex>=0&&c[0]===PACK.aliases[travel.character]);
   Object.assign(handoff,{used:true,actionIndex,mannerIndex});
   Object.assign(leg,{progressCharacter:travel.character,routeId:'resource-use',actionIndex});characters.add(travel.character);focus=null;continue;
  }
  if(g.endsWith('-progress')){
   selected=g.endsWith('-alt-progress')?1:0;
   const match=routeFamilies(scene.id).filter(f=>f.steps.some(x=>shortStep(x).join(' ')===c.slice(2,4).join(' '))&&f.actions.some(x=>x.join(' ')===c.slice(5).join(' ')));
   assert.equal(match.length,1);
   const f=match[0],character=scene.characters.find(x=>PACK.aliases[x]===c[1]);assert.ok(character);
   Object.assign(leg,{progressCharacter:character,routeId:f.routeId,stepIndex:f.steps.findIndex(x=>shortStep(x).join(' ')===c.slice(2,4).join(' ')),actionIndex:f.actions.findIndex(x=>x.join(' ')===c.slice(5).join(' '))});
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
  const f=SIGNATURES.roles.find(x=>x.character===scene.characters[focus]);
  const body=named||c[0]==='they'?c.slice(1):c;
  if(f.verbs.includes(body[0])&&body.includes('and'))compoundClauses++;
  if(SHORT_ROLES.roles.find(x=>x.character===f.character).verbs.includes(body[0]))shortRoleClauses++;
  if(VIVID_ROLES.roles.find(x=>x.character===f.character).frames.some(x=>x.verbs.includes(body[0])))vividRoleClauses++;
 }
 assert.equal(legs.length,2);assert.ok(travel&&legs.every(x=>x.completed&&x.progressCharacter===travel.character));
 assert.deepEqual(legs.map(x=>x.settingId),[travel.from,travel.to]);
 assert.ok(handoff?.acquired&&handoff.carried&&handoff.used);
 return {legs,travel,handoff,resourceVariant:selected,objectPronouns,destinationPurpose:DESTINATIONS.purposes[travel.to].join(' '),compoundClauses,shortRoleClauses,vividRoleClauses,characterIds:sorted(characters),implicitClauses,pronounClauses,fragmentClauses};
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
  return {bytes,characterIds,settingIds,completedJourneys:group.length,completedEpisodes:group.length*2,completedHandoffs:group.filter(x=>x.handoff.used).length,compoundClauses:group.reduce((n,x)=>n+x.compoundClauses,0),storiesWithCompounds:group.filter(x=>x.compoundClauses>0).length,shortRoleClauses:group.reduce((n,x)=>n+x.shortRoleClauses,0),storiesWithShortRoles:group.filter(x=>x.shortRoleClauses>0).length,vividRoleClauses:group.reduce((n,x)=>n+x.vividRoleClauses,0),storiesWithVividRoles:group.filter(x=>x.vividRoleClauses>0).length,alternateResources:group.filter(x=>x.resourceVariant===1).length,objectPronouns:group.reduce((n,x)=>n+x.objectPronouns,0),storiesWithObjectPronouns:group.filter(x=>x.objectPronouns>0).length,resources:sorted(new Set(group.map(x=>x.handoff.resource))),journeyPairs:sorted(new Set(group.map(x=>x.travel.from+'>'+x.travel.to))),protagonists:sorted(new Set(group.map(x=>x.travel.character))),...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('vivid-role-objects',sceneResources(),{schema:LARGE_SCHEMA,literalCapacity:true}));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'vivid-role-objects',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),causeSha256:hash(causeRaw),goalSha256:hash(goalRaw),progressSha256:hash(progressRaw),setbackSha256:hash(setbackRaw),compactSha256:hash(compactRaw),denseSha256:hash(denseRaw),signatureSha256:hash(signatureRaw),motifSha256:hash(motifRaw),episodeSha256:hash(episodeRaw),routeSha256:hash(routeRaw),journeySha256:hash(journeyRaw),handoffSha256:hash(handoffRaw),variableSha256:hash(variableRaw),objectSha256:hash(objectRaw),destinationSha256:hash(destinationRaw),eventSha256:hash(eventRaw),shortRoleSha256:hash(shortRoleRaw),vividRoleSha256:hash(vividRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
