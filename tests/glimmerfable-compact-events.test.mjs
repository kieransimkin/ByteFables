import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,EPISODES,JOURNEYS,choices,routeFamilies,OBJECT_CONTEXT,DESTINATIONS,EVENTS,shortStep,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-compact-events.mjs';
import {sceneResources as parent,fixture as oldFixture,storyCoverage as oldCoverage} from '../experiments/mnemonic/glimmerfable-compact-destinations.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=words=>{const s=words.join(' ');return s[0].toUpperCase()+s.slice(1)+'.';};
function parts(from,variant,route=0,i=0,j=0,t=0,u=0,legacy=false,stepIndex=0,actionIndex=0){
 const h=choices(from)[variant],trip=JOURNEYS.routes.find(x=>x.from===from),actor=PACK.aliases[trip.character];
 const first=EPISODES.scenes.find(x=>x.id===from),second=EPISODES.scenes.find(x=>x.id===trip.to),f=routeFamilies(from)[route];
 const refs=[h.resource,OBJECT_CONTEXT.pronouns[h.resource]], [verb,obj]=h.actions[i],adv=h.adverbs[j];
 const step=f.steps[stepIndex],closing=legacy?first.closing:EVENTS.closings[from],end=legacy?second.closing:EVENTS.closings[trip.to];
 return [cap(first.opening),cap([variant?'next':'then',actor,...(legacy?step:shortStep(step)),'and',...f.actions[actionIndex]]),
  cap([...closing,'and',actor,h.acquire,h.resource]),cap(['carried',refs[t],'to',...trip.destination,...DESTINATIONS.purposes[trip.to]]),
  cap([actor,adv,OBJECT_CONTEXT.past[verb],obj,'with',refs[u]]),cap(end)];
}
test('exact three-word shift, unchanged topology and ordinary languages',()=>{
 const p=parent(),r=sceneResources(),changed=id=>/-progress$|-acquire$|-resolution$/.test(id);
 assert.equal(r.sentences.length,152);assert.equal(r.stories[0].states.length,130);
 assert.deepEqual(r.sentences.filter(g=>!changed(g.id)),p.sentences.filter(g=>!changed(g.id)));
 const lengths=id=>id.endsWith('-progress')?7:id.endsWith('-acquire')?6:2;
 for(const g of r.sentences.filter(x=>changed(x.id)))assert.deepEqual(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]),[[lengths(g.id),g.id.endsWith('-progress')?32n:1n]]);
 assert.deepEqual(r.stories[0].states,p.stories[0].states.map(s=>({...s,edges:s.edges.map(e=>changed(e.grammar)?{...e,maxWords:lengths(e.grammar)}:e)})));
 const a=counts(p,67),b=counts(r,64);
 for(let w=0;w<=64;w++)assert.equal(b[w],a[w+3]);
 assert.equal(b[32],65536n);assert.deepEqual(schedule(),[91,93,474,487]);
});
test('4096 representative handoff combinations preserve parent event records',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());let n=0;
 for(const trip of JOURNEYS.routes)for(const variant of [0,1])for(const route of [0,1])for(let i=0;i<4;i++)for(let j=0;j<8;j++)for(const t of [0,1])for(const u of [0,1]){
  const p=parts(trip.from,variant,route,i,j,t,u),text=p.join(' ');
  assert.ok(trace(text));n++;
  const row=storyCoverage(text,trace);assert.equal(row.handoff.resource,choices(trip.from)[variant].resource);
  assert.equal(row.resourceVariant,variant);assert.equal(row.objectPronouns,t+u);
  assert.equal(row.handoff.actionIndex,i);assert.equal(row.handoff.mannerIndex,j);
  assert.ok(row.legs.every(l=>l.completed&&l.progressCharacter===trip.character));
  if(i===0&&j===0){const expanded=parts(trip.from,variant,route,i,j,t,u,true).join(' ');assert.ok(old(expanded));assert.equal(trace(expanded),null);assert.deepEqual(row,oldCoverage(expanded,old));}
 }
 assert.equal(n,4096);
});
test('all 512 first progress choices remain distinct; wrong family and endings rejected',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());let n=0;
 for(const trip of JOURNEYS.routes)for(const variant of [0,1]){
  const seen=new Set(),actor=PACK.aliases[trip.character],families=routeFamilies(trip.from);
  for(const route of [0,1])for(let step=0;step<4;step++)for(let action=0;action<4;action++){
   const p=parts(trip.from,variant,route,0,0,0,0,false,step,action);assert.ok(trace(p.join(' ')));
   assert.ok(!seen.has(p[1]));seen.add(p[1]);n++;
   const row=storyCoverage(p.join(' '),trace);
   assert.equal(row.legs[0].routeId,families[route].routeId);assert.equal(row.legs[0].stepIndex,step);assert.equal(row.legs[0].actionIndex,action);
   assert.deepEqual(row,oldCoverage(parts(trip.from,variant,route,0,0,0,0,true,step,action).join(' '),old));
   const mixed=cap([variant?'next':'then',actor,...shortStep(families[route].steps[step]),'and',...families[1-route].actions[action]]);
   assert.equal(trace(p.map((c,i)=>i===1?mixed:c).join(' ')),null);
  }
  assert.equal(seen.size,32);
  const p=parts(trip.from,variant),other=JOURNEYS.routes.find(x=>x.to!==trip.to);
  assert.equal(trace(p.map((c,i)=>i===5?cap(EVENTS.closings[other.to]):c).join(' ')),null);
  const h=choices(trip.from)[variant];
  assert.equal(trace(p.map((c,i)=>i===2?cap([...EVENTS.closings[other.from],'and',actor,h.acquire,h.resource]):c).join(' ')),null);
  for(const i of [1,2,3,4,5])assert.equal(trace(p.filter((_,j)=>i!==j).join(' ')),null);
 }
 assert.equal(n,512);
});
test('closing inventory and grammar-root collision guards; matched fixtures',()=>{
 const bad=structuredClone(EVENTS);delete bad.closings.pond;assert.throws(()=>sceneResources(bad));
 const dup=structuredClone(EVENTS);dup.closings.pond=dup.closings.farmyard;assert.throws(()=>sceneResources(dup));
 const collision=structuredClone(EVENTS),s=PACK.scenes[0];collision.closings[s.id]=[PACK.aliases[s.characters[0]],'finished'];assert.throws(()=>sceneResources(collision));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
