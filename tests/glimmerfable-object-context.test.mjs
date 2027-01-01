import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,EPISODES,JOURNEYS,choices,routeFamilies,OBJECT_CONTEXT,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-object-context.mjs';
import {sceneResources as parent,fixture as oldFixture,storyCoverage as oldCoverage} from '../experiments/mnemonic/glimmerfable-variable-handoffs.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=words=>{const s=words.join(' ');return s[0].toUpperCase()+s.slice(1)+'.';};
function parts(from,variant,route=0,i=0,j=0,t=0,u=0,legacy=false){
 const h=choices(from)[variant],trip=JOURNEYS.routes.find(x=>x.from===from),actor=PACK.aliases[trip.character];
 const first=EPISODES.scenes.find(x=>x.id===from),second=EPISODES.scenes.find(x=>x.id===trip.to),f=routeFamilies(from)[route];
 const refs=[h.resource,OBJECT_CONTEXT.pronouns[h.resource]], [verb,obj]=h.actions[i],adv=h.adverbs[j];
 return [cap(first.opening),cap([variant?'next':'then',actor,...f.steps[0],'and',...f.actions[0]]),cap([...first.closing,'and',actor,h.acquire,h.resource]),
  cap(legacy?[actor,'carried',h.resource,'to',...trip.destination]:['carried',refs[t],'to',...trip.destination]),
  cap(second.opening),cap(legacy?['then',actor,'used',h.resource,'to',verb,obj,adv]:[actor,adv,OBJECT_CONTEXT.past[verb],obj,'with',refs[u]]),cap(second.closing)];
}
test('three-word shift and fourfold cardinality without changing state topology or other grammars',()=>{
 const p=parent(),r=sceneResources();
 assert.equal(r.sentences.length,152);assert.equal(r.stories[0].states.length,146);
 assert.deepEqual(r.sentences.filter(g=>!/-travel$|-use$/.test(g.id)),p.sentences.filter(g=>!/-travel$|-use$/.test(g.id)));
 const normalize=x=>x.stories[0].states.map(s=>({...s,edges:s.edges.map(({maxWords,...e})=>({...e,maxWords:e.grammar.endsWith('-travel')?5:e.grammar.endsWith('-use')?6:maxWords}))}));
 assert.deepEqual(normalize(p),r.stories[0].states);
 for(const g of r.sentences.filter(x=>/-travel$|-use$/.test(x.id))){
  const want=g.id.endsWith('-travel')?[[5,2n]]:[[6,64n]];
  assert.deepEqual(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]),want);
 }
 const a=counts(p,67),b=counts(r,64);
 for(let w=0;w<=64;w++)assert.equal(b[w],4n*a[w+3]);
 assert.equal(b[37],65536n);
 assert.deepEqual(schedule(),[96,98,479,492]);
});
test('all 4096 representative handoff and surface-reference combinations retain their selected resource',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());let n=0;
 for(const {from} of JOURNEYS.routes)for(const variant of [0,1])for(const route of [0,1])for(let i=0;i<4;i++)for(let j=0;j<8;j++)for(const t of [0,1])for(const u of [0,1]){
  const p=parts(from,variant,route,i,j,t,u),text=p.join(' '),h=choices(from)[variant];
  assert.ok(trace(text));n++;
  const row=storyCoverage(text,trace);
  assert.equal(row.resourceVariant,variant);assert.equal(row.handoff.resource,h.resource);
  assert.equal(row.handoff.actionIndex,i);assert.equal(row.handoff.mannerIndex,j);
  assert.equal(row.objectPronouns,t+u);
  assert.ok(row.handoff.acquired&&row.handoff.carried&&row.handoff.used);
  if(t===1&&u===1&&i===0&&j===0){
   const expanded=parts(from,variant,route,i,j,0,0,true).join(' ');
   assert.ok(old(expanded));const {objectPronouns,...projected}=row;
   assert.deepEqual(projected,oldCoverage(expanded,old));
  }
 }
 assert.equal(n,4096);
});
test('wrong resource or pronoun agreement, skipped acquisition and unbound actions are rejected',()=>{
 const trace=traceFor(sceneResources());
 for(const trip of JOURNEYS.routes)for(const variant of [0,1]){
  const p=parts(trip.from,variant,0,0,0,1,1),h=choices(trip.from)[variant],other=choices(trip.from)[1-variant];
  const wrong=OBJECT_CONTEXT.pronouns[h.resource]==='it'?'them':'it';
  for(const i of [3,5]){
   for(const ref of [wrong,other.resource]){
    const words=p[i].slice(0,-1).toLowerCase().split(' ');words[i===3?1:5]=ref;
    assert.equal(trace(p.map((c,j)=>j===i?cap(words):c).join(' ')),null);
   }
   assert.equal(trace(p.filter((_,j)=>j!==i).join(' ')),null);
  }
  assert.equal(trace(p.filter((_,j)=>j!==2).join(' ')),null);
  assert.equal(trace(p.map((c,j)=>j===2?parts(trip.from,1-variant)[2]:c).join(' ')),null);
  const dest=PACK.scenes.find(s=>s.id===trip.to),actor=PACK.aliases[trip.character],suffix=[dest.verbs[0],dest.objects[0]];
  assert.equal(trace([...p.slice(0,5),cap([actor,...suffix]),...p.slice(5)].join(' ')),null);
  assert.equal(trace([...p.slice(0,6),cap(suffix),p[6]].join(' ')),null);
  assert.ok(trace([...p.slice(0,6),cap([actor,...suffix]),cap(suffix),p[6]].join(' ')));
 }
});
test('context map guards and unchanged public fixtures',()=>{
 const bad=structuredClone(OBJECT_CONTEXT);bad.pronouns.oil='them';assert.throws(()=>sceneResources(bad));
 const missing=structuredClone(OBJECT_CONTEXT);delete missing.past.fuel;assert.throws(()=>sceneResources(missing));
 const duplicate=structuredClone(OBJECT_CONTEXT);duplicate.past.light=duplicate.past.fuel;assert.throws(()=>sceneResources(duplicate));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
