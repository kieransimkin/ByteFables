import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,EPISODES,JOURNEYS,HANDOFFS,routeFamilies,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-causal-handoffs.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-two-location-journeys.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=words=>{const s=words.join(' ');return s[0].toUpperCase()+s.slice(1)+'.';};
function parts(h,route=0,i=0,j=0){
 const trip=JOURNEYS.routes.find(x=>x.from===h.from),actor=PACK.aliases[trip.character];
 const first=EPISODES.scenes.find(x=>x.id===h.from),second=EPISODES.scenes.find(x=>x.id===h.to);
 const f=routeFamilies(h.from)[route];
 return [cap(first.opening),cap(['then',actor,...f.steps[0],'and',...f.actions[0]]),
  cap([...first.closing,'and',actor,h.acquire,h.resource]),
  cap([actor,'carried',h.resource,'to',...trip.destination]),
  cap(second.opening),cap(['then',actor,'used',h.resource,'to',...h.actions[i],h.adverbs[j]]),cap(second.closing)];
}
test('exact shift in capacity and unchanged state count and ordinary languages',()=>{
 const r=sceneResources(),p=parent();
 assert.equal(r.sentences.length,120);assert.equal(r.stories[0].states.length,114);
 assert.deepEqual(r.sentences.filter(x=>!/-travel$|-acquire$|-use$/.test(x.id)),p.sentences.filter(x=>!x.id.endsWith('-travel')));
 for(const g of r.sentences.filter(x=>/-travel$|-acquire$|-use$/.test(x.id))){
  const expected=g.id.endsWith('-travel')?[[6,1n]]:g.id.endsWith('-acquire')?[[7,1n]]:[[8,32n]];
  assert.deepEqual(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]),expected);
 }
 const a=counts(p,60),b=counts(r,65);
 assert.ok(b.slice(0,5).every(n=>n===0n));
 for(let i=0;i<=60;i++)assert.equal(b[i+5],a[i]);
 assert.equal(b[40],8192n);
 assert.deepEqual(schedule(),[100,101,482,496]);
});
test('all 512 route/use combinations bind acquisition, carrying and use',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());
 let n=0;
 for(const h of HANDOFFS.handoffs){
  for(const route of [0,1])for(let i=0;i<4;i++)for(let j=0;j<8;j++){
   const p=parts(h,route,i,j),text=p.join(' ');assert.ok(trace(text));n++;
   assert.equal(old(text),null);
   const row=storyCoverage(text,trace);
   assert.deepEqual(row.handoff,{resource:h.resource,acquire:h.acquire,acquired:true,carried:true,used:true,actionIndex:i,mannerIndex:j});
   assert.ok(row.legs.every(x=>x.completed&&x.progressCharacter===row.travel.character));
   assert.equal(row.legs[1].routeId,'resource-use');
  }
 }
 assert.equal(n,512);
});
test('no missing or wrong resource, actor, destination or unbound context',()=>{
 const trace=traceFor(sceneResources());
 for(const h of HANDOFFS.handoffs){
  const p=parts(h),foreign=HANDOFFS.handoffs.find(x=>x.resource!==h.resource).resource;
  const replace=(i,word)=>p.map((x,j)=>j===i?x.replace(new RegExp('\\b'+h.resource+'\\b'),word):x).join(' ');
  for(const i of [2,3,5]){
   assert.equal(trace(replace(i,foreign)),null);
   assert.equal(trace(p.filter((_,j)=>j!==i).join(' ')),null);
  }
  assert.equal(trace(p.map((x,i)=>i===2?cap(EPISODES.scenes.find(e=>e.id===h.from).closing):x).join(' ')),null);
  const trip=JOURNEYS.routes.find(x=>x.from===h.from),dest=PACK.scenes.find(x=>x.id===h.to);
  const actor=PACK.aliases[trip.character],other=PACK.aliases[dest.characters.find(x=>x!==trip.character)];
  assert.equal(trace(p.map((x,i)=>i===5?x.replace('Then '+actor+' ','Then '+other+' '):x).join(' ')),null);
  const suffix=[dest.verbs[0],dest.objects[0]];
  assert.equal(trace([...p.slice(0,5),cap(suffix),...p.slice(5)].join(' ')),null);
  assert.ok(trace([...p.slice(0,5),cap([actor,...suffix]),cap(suffix),...p.slice(5)].join(' ')));
  const oldRoute=routeFamilies(h.to)[0];
  assert.equal(trace(p.map((x,i)=>i===5?cap(['then',actor,...oldRoute.steps[0],'and',...oldRoute.actions[0]]):x).join(' ')),null);
 }
});
test('source guards and matched fixtures',()=>{
 const mismatch=structuredClone(HANDOFFS);mismatch.handoffs[0].to=mismatch.handoffs[0].from;assert.throws(()=>sceneResources(mismatch));
 const duplicate=structuredClone(HANDOFFS);duplicate.handoffs[0].resource=duplicate.handoffs[1].resource;assert.throws(()=>sceneResources(duplicate));
 const action=structuredClone(HANDOFFS);action.handoffs[0].actions[0]=action.handoffs[0].actions[1];assert.throws(()=>sceneResources(action));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
