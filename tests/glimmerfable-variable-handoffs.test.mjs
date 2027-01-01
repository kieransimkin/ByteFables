import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,EPISODES,JOURNEYS,HANDOFFS,VARIABLES,choices,routeFamilies,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-variable-handoffs.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-causal-handoffs.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=words=>{const s=words.join(' ');return s[0].toUpperCase()+s.slice(1)+'.';};
function parts(from,variant,route=0,i=0,j=0){
 const h=choices(from)[variant],trip=JOURNEYS.routes.find(x=>x.from===from),actor=PACK.aliases[trip.character];
 const first=EPISODES.scenes.find(x=>x.id===from),second=EPISODES.scenes.find(x=>x.id===trip.to),f=routeFamilies(from)[route];
 return [cap(first.opening),cap([variant?'next':'then',actor,...f.steps[0],'and',...f.actions[0]]),cap([...first.closing,'and',actor,h.acquire,h.resource]),cap([actor,'carried',h.resource,'to',...trip.destination]),cap(second.opening),cap(['then',actor,'used',h.resource,'to',...h.actions[i],h.adverbs[j]]),cap(second.closing)];
}
test('exact doubled cardinality with same fixed word overhead',()=>{
 const p=parent(),r=sceneResources();
 assert.equal(r.sentences.length,152);assert.equal(r.stories[0].states.length,146);
 assert.deepEqual(r.sentences.filter(g=>!g.id.includes('-alt-')),p.sentences);
 for(const g of r.sentences.filter(x=>x.id.includes('-alt-'))){
  const want=g.id.endsWith('-progress')||g.id.endsWith('-use')?[[8,32n]]:g.id.endsWith('-acquire')?[[7,1n]]:[[6,1n]];
  assert.deepEqual(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]),want);
 }
 const a=counts(p,64),b=counts(r,64);
 for(let w=0;w<=64;w++)assert.equal(b[w],2n*a[w]);
 assert.equal(b[40],16384n);
 assert.deepEqual(schedule(),[99,101,482,496]);
});
test('all 1024 route-family and use-action/manner choices bind the selected resource',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());let n=0;
 for(const {from} of JOURNEYS.routes)for(const variant of [0,1])for(const route of [0,1])for(let i=0;i<4;i++)for(let j=0;j<8;j++){
  const p=parts(from,variant,route,i,j),text=p.join(' '),h=choices(from)[variant];
  assert.ok(trace(text));n++;assert.equal(Boolean(old(text)),variant===0);
  const row=storyCoverage(text,trace);
  assert.equal(row.resourceVariant,variant);assert.equal(row.handoff.resource,h.resource);
  assert.equal(row.handoff.actionIndex,i);assert.equal(row.handoff.mannerIndex,j);
  assert.ok(row.handoff.acquired&&row.handoff.carried&&row.handoff.used);
  assert.ok(row.legs.every(l=>l.completed&&l.progressCharacter===row.travel.character));
 }
 assert.equal(n,1024);
});
test('resource binding rejects switching branches or skipping use; action phase rejoins only after use',()=>{
 const trace=traceFor(sceneResources());
 for(const trip of JOURNEYS.routes)for(const variant of [0,1]){
  const p=parts(trip.from,variant),other=parts(trip.from,1-variant);
  for(const i of [1,2,3,5]){
   assert.equal(trace(p.map((c,j)=>j===i?other[i]:c).join(' ')),null);
   assert.equal(trace(p.filter((_,j)=>j!==i).join(' ')),null);
  }
  const dest=PACK.scenes.find(s=>s.id===trip.to),actor=PACK.aliases[trip.character],suffix=[dest.verbs[0],dest.objects[0]];
  const named=cap([actor,...suffix]),fragment=cap(suffix);
  assert.equal(trace([...p.slice(0,5),named,...p.slice(5)].join(' ')),null);
  assert.equal(trace([...p.slice(0,6),fragment,p[6]].join(' ')),null);
  assert.ok(trace([...p.slice(0,6),named,fragment,p[6]].join(' ')));
 }
});
test('source guards and matched fixtures',()=>{
 const clash=structuredClone(VARIABLES);clash.alternatives[0].resource=HANDOFFS.handoffs[0].resource;assert.throws(()=>sceneResources(clash));
 const dup=structuredClone(VARIABLES);dup.alternatives[0].actions[0]=dup.alternatives[0].actions[1];assert.throws(()=>sceneResources(dup));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
