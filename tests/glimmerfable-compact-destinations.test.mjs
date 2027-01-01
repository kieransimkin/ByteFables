import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,EPISODES,JOURNEYS,choices,routeFamilies,OBJECT_CONTEXT,DESTINATIONS,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-compact-destinations.mjs';
import {sceneResources as parent,fixture as oldFixture,storyCoverage as oldCoverage} from '../experiments/mnemonic/glimmerfable-object-context.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=words=>{const s=words.join(' ');return s[0].toUpperCase()+s.slice(1)+'.';};
function parts(from,variant,route=0,i=0,j=0,t=0,u=0,legacy=false){
 const h=choices(from)[variant],trip=JOURNEYS.routes.find(x=>x.from===from),actor=PACK.aliases[trip.character];
 const first=EPISODES.scenes.find(x=>x.id===from),second=EPISODES.scenes.find(x=>x.id===trip.to),f=routeFamilies(from)[route];
 const refs=[h.resource,OBJECT_CONTEXT.pronouns[h.resource]], [verb,obj]=h.actions[i],adv=h.adverbs[j];
 const travel=['carried',refs[t],'to',...trip.destination];
 return [cap(first.opening),cap([variant?'next':'then',actor,...f.steps[0],'and',...f.actions[0]]),cap([...first.closing,'and',actor,h.acquire,h.resource]),
  cap(legacy?travel:[...travel,...DESTINATIONS.purposes[trip.to]]),
  ...(legacy?[cap(second.opening)]:[]),
  cap([actor,adv,OBJECT_CONTEXT.past[verb],obj,'with',refs[u]]),cap(second.closing)];
}
test('exact two-word shift, unchanged non-travel languages and fewer states',()=>{
 const p=parent(),r=sceneResources();
 assert.equal(r.sentences.length,152);assert.equal(r.stories[0].states.length,130);
 assert.deepEqual(r.sentences.filter(g=>!g.id.endsWith('-travel')),p.sentences.filter(g=>!g.id.endsWith('-travel')));
 for(const g of r.sentences.filter(x=>x.id.endsWith('-travel')))assert.deepEqual(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]),[[7,2n]]);
 const a=counts(p,66),b=counts(r,64);
 for(let w=0;w<=64;w++)assert.equal(b[w],a[w+2]);
 assert.equal(b[35],65536n);assert.deepEqual(schedule(),[94,96,477,490]);
});
test('4096 representative combinations preserve bound resources, route and destination goal',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());let n=0;
 for(const trip of JOURNEYS.routes)for(const variant of [0,1])for(const route of [0,1])for(let i=0;i<4;i++)for(let j=0;j<8;j++)for(const t of [0,1])for(const u of [0,1]){
  const p=parts(trip.from,variant,route,i,j,t,u),text=p.join(' ');
  assert.ok(trace(text));n++;
  const row=storyCoverage(text,trace);
  assert.equal(row.destinationPurpose,DESTINATIONS.purposes[trip.to].join(' '));assert.equal(row.resourceVariant,variant);
  assert.equal(row.objectPronouns,t+u);assert.equal(row.handoff.resource,choices(trip.from)[variant].resource);
  assert.equal(row.handoff.actionIndex,i);assert.equal(row.handoff.mannerIndex,j);
  assert.ok(row.legs.every(l=>l.completed&&l.progressCharacter===trip.character));
  if(i===0&&j===0){
   const expanded=parts(trip.from,variant,route,i,j,t,u,true).join(' ');
   assert.ok(old(expanded));assert.equal(trace(expanded),null);
   const {destinationPurpose,...projected}=row;
   assert.deepEqual(projected,oldCoverage(expanded,old));
  }
 }
 assert.equal(n,4096);
});
test('wrong location, purpose, resource, repeated opening and missing events rejected',()=>{
 const trace=traceFor(sceneResources());
 for(const trip of JOURNEYS.routes)for(const variant of [0,1]){
  const p=parts(trip.from,variant),other=JOURNEYS.routes.find(x=>x.to!==trip.to);
  const h=choices(trip.from)[variant],ref=choices(trip.from)[1-variant].resource;
  for(const words of [
    ['carried',h.resource,'to',...other.destination,...DESTINATIONS.purposes[trip.to]],
    ['carried',h.resource,'to',...trip.destination,...DESTINATIONS.purposes[other.to]],
    ['carried',ref,'to',...trip.destination,...DESTINATIONS.purposes[trip.to]],
    ['carried',h.resource,'to',...trip.destination]
  ])assert.equal(trace(p.map((c,i)=>i===3?cap(words):c).join(' ')),null);
  for(const i of [2,3,4,5])assert.equal(trace(p.filter((_,j)=>i!==j).join(' ')),null);
  const dest=PACK.scenes.find(s=>s.id===trip.to),actor=PACK.aliases[trip.character],suffix=[dest.verbs[0],dest.objects[0]];
  const named=cap([actor,...suffix]),fragment=cap(suffix);
  assert.equal(trace([...p.slice(0,4),cap(EPISODES.scenes.find(x=>x.id===trip.to).opening),...p.slice(4)].join(' ')),null);
  assert.equal(trace([...p.slice(0,4),named,...p.slice(4)].join(' ')),null);
  assert.equal(trace([...p.slice(0,5),fragment,p[5]].join(' ')),null);
  assert.ok(trace([...p.slice(0,5),named,fragment,p[5]].join(' ')));
 }
});
test('purpose inventory guards and unchanged fixtures',()=>{
 const bad=structuredClone(DESTINATIONS);delete bad.purposes.pond;assert.throws(()=>sceneResources(bad));
 const dup=structuredClone(DESTINATIONS);dup.purposes.pond=dup.purposes.farmyard;assert.throws(()=>sceneResources(dup));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
