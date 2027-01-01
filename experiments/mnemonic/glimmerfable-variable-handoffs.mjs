// Initial inventory-wide scene construction. Public fixture research only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,LARGE_SCHEMA} from './functional-genome.mjs';
import {counts,traceFor,evaluateResource} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources as handoffResources,HANDOFFS,routeFamilies,fixture,PACK} from './glimmerfable-causal-handoffs.mjs';
import {JOURNEYS} from './glimmerfable-two-location-journeys.mjs';
import {EPISODES} from './glimmerfable-catalogue-episodes.mjs';
import {SIGNATURES,MOTIFS} from './glimmerfable-catalogue-motifs.mjs';
export {PACK,EPISODES,fixture,routeFamilies};
import {inventory,coverageStatus} from './glimmerfable-universe-coverage.mjs';
const raw=readFileSync(new URL('./bass-ben-universe-scenes-v1.json',import.meta.url));
export const DOMAIN='BFL-glimmerfable-variable-handoffs/1';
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
export {JOURNEYS};
const handoffRaw=readFileSync(new URL('./bass-ben-causal-handoffs-v1.json',import.meta.url));
export {HANDOFFS};
const variableRaw=readFileSync(new URL('./bass-ben-variable-handoffs-v1.json',import.meta.url));
export const VARIABLES=JSON.parse(variableRaw);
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
export function choices(from,variables=VARIABLES){
 const h=HANDOFFS.handoffs.find(x=>x.from===from),alt=variables.alternatives.find(x=>x.from===from);
 assert.ok(h&&alt);
 return [h,{...h,resource:alt.resource,actions:alt.actions}];
}
export function sceneResources(variables=VARIABLES){
 const res=handoffResources(),scenes=PACK.scenes,states=res.stories[0].states;
 assert.equal(variables.schema,'BFL-bass-ben-variable-handoffs/1');
 assert.equal(variables.status,'authored-research-draft');
 assert.deepEqual(sorted(variables.alternatives.map(x=>x.from)),sorted(scenes.map(x=>x.id)));
 assert.equal(new Set([...HANDOFFS.handoffs,...variables.alternatives].map(x=>x.resource)).size,16);
 const edge=(grammar,to,maxWords)=>({grammar,to,maxWords});
 for(let i=114;i<146;i++)states.push({accept:false,edges:[]});
 for(const [i,s] of scenes.entries()){
  const trip=JOURNEYS.routes.find(x=>x.from===s.id),h=choices(s.id,variables)[1],actor=PACK.aliases[trip.character],dest=trip.to,d=scenes.findIndex(x=>x.id===dest);
  assert.ok(/^[a-z]+$/.test(h.resource));
  assert.equal(h.actions.length,4);assert.equal(new Set(h.actions.map(x=>x.join(' '))).size,4);
  assert.ok(h.actions.every(x=>x.length===2&&x.every(w=>/^[a-z]+$/.test(w))));
  const closing=EPISODES.scenes.find(x=>x.id===s.id).closing;
  const rows=routeFamilies(s.id).flatMap(f=>f.steps.flatMap(step=>f.actions.map(action=>['next',actor,...step,'and',...action])));
  res.sentences.push({id:s.id+'-alt-progress',graph:graphFor(rows)});
  res.sentences.push({id:s.id+'-alt-acquire',graph:graphFor([[...closing,'and',actor,h.acquire,h.resource]])});
  res.sentences.push({id:s.id+'-alt-travel',graph:graphFor([[actor,'carried',h.resource,'to',...trip.destination]])});
  res.sentences.push({id:dest+'-alt-use',graph:graphFor(h.actions.flatMap(action=>h.adverbs.map(adv=>['then',actor,'used',h.resource,'to',...action,adv])))});
  for(let focus=0;focus<5;focus++)states[1+i*5+focus].edges.push(edge(s.id+'-alt-progress',114+i,8));
  states[114+i].edges=[edge(s.id+'-alt-acquire',122+i,7)];
  states[122+i].edges=[edge(s.id+'-alt-travel',130+d,6)];
  states[130+i].edges=[edge(s.id+'-entry',138+i,4)];
  states[138+d].edges=[edge(dest+'-alt-use',41+d*5,8)];
  // Both paths discharge the dependency before joining shared ordinary actions.
  states[97+i].edges=[edge(s.id+'-entry',105+i,4)];
  states[105+d].edges=[edge(dest+'-use',41+d*5,8)];
  for(let focus=0;focus<5;focus++){
   const e=states[41+i*5+focus].edges.find(e=>e.grammar===s.id+'-use');
   assert.ok(e);Object.assign(e,edge(s.id+'-resolution',113,3));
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
 const legs=[];let leg=null,focus=null,travel=null,handoff=null,selected=null,implicitClauses=0,pronounClauses=0,fragmentClauses=0;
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
   assert.ok(handoff&&handoff.acquired&&c[2]===handoff.resource);handoff.carried=true;
   travel={from:trip.from,to:trip.to,character:trip.character};characters.add(trip.character);focus=null;continue;
  }
  if(g.endsWith('-use')){
   assert.ok(travel&&handoff?.carried&&c[3]===handoff.resource);
   const h=choices(travel.from)[selected];
   const actionIndex=h.actions.findIndex(x=>x.join(' ')===c.slice(5,7).join(' ')),mannerIndex=h.adverbs.indexOf(c[7]);
   assert.ok(actionIndex>=0&&mannerIndex>=0&&c[1]===PACK.aliases[travel.character]);
   Object.assign(handoff,{used:true,actionIndex,mannerIndex});
   Object.assign(leg,{progressCharacter:travel.character,routeId:'resource-use',actionIndex});characters.add(travel.character);focus=null;continue;
  }
  if(g.endsWith('-progress')){
   selected=g.endsWith('-alt-progress')?1:0;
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
 assert.ok(handoff?.acquired&&handoff.carried&&handoff.used);
 return {legs,travel,handoff,resourceVariant:selected,characterIds:sorted(characters),implicitClauses,pronounClauses,fragmentClauses};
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
  return {bytes,characterIds,settingIds,completedJourneys:group.length,completedEpisodes:group.length*2,completedHandoffs:group.filter(x=>x.handoff.used).length,alternateResources:group.filter(x=>x.resourceVariant===1).length,resources:sorted(new Set(group.map(x=>x.handoff.resource))),journeyPairs:sorted(new Set(group.map(x=>x.travel.from+'>'+x.travel.to))),protagonists:sorted(new Set(group.map(x=>x.travel.character))),...coverageStatus({characterIds,settingIds})};
 });
 return {rows,byWidth};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3);
 mkdirSync(out);
 let record,genome,coverage=null;
 try{
  ({record,genome}=evaluateResource('variable-handoffs',sceneResources(),{schema:LARGE_SCHEMA,literalCapacity:true}));
  if(genome)coverage=witness(genome);
 }catch(e){record={mode:'variable-handoffs',status:'construction-error',reason:String(e.message).slice(0,240)};genome=null;}
 // Shared evaluator retains its original source digest for backwards compatibility;
 // this report pins the actual new source and inventory separately.
 if(genome)writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome,null,2)+'\n',{flag:'wx'});
 const inventorySha256=hash(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:hash(raw),roleSha256:hash(roleRaw),interactionSha256:hash(interactionRaw),causeSha256:hash(causeRaw),goalSha256:hash(goalRaw),progressSha256:hash(progressRaw),setbackSha256:hash(setbackRaw),compactSha256:hash(compactRaw),denseSha256:hash(denseRaw),signatureSha256:hash(signatureRaw),motifSha256:hash(motifRaw),episodeSha256:hash(episodeRaw),routeSha256:hash(routeRaw),journeySha256:hash(journeyRaw),handoffSha256:hash(handoffRaw),variableSha256:hash(variableRaw),inventorySha256,record,coverage,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false},null,2)+'\n',{flag:'wx'});
 assert.equal(record.status,'research-qualified');
 assert.deepEqual(record.capacity.map(x=>x.words),schedule());
 // Report finite observed coverage even when incomplete; never promote.
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
