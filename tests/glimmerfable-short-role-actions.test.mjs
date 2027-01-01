import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,EPISODES,JOURNEYS,choices,routeFamilies,OBJECT_CONTEXT,DESTINATIONS,EVENTS,shortStep,SIGNATURES,SHORT_ROLES,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-short-role-actions.mjs';
import {sceneResources as parent,fixture as oldFixture,storyCoverage as oldCoverage} from '../experiments/mnemonic/glimmerfable-compound-signatures.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=words=>{const s=words.join(' ');return s[0].toUpperCase()+s.slice(1)+'.';};
function parts(trip){
 const s=trip.from,h=choices(s)[0],actor=PACK.aliases[trip.character],f=routeFamilies(s)[0];
 const [verb,obj]=h.actions[0];
 return [cap(EPISODES.scenes.find(x=>x.id===s).opening),cap(['then',actor,...shortStep(f.steps[0]),'and',...f.actions[0]]),cap([...EVENTS.closings[s],'and',actor,h.acquire,h.resource]),cap(['carried',h.resource,'to',...trip.destination,...DESTINATIONS.purposes[trip.to]]),cap([actor,h.adverbs[0],OBJECT_CONTEXT.past[verb],obj,'with',h.resource]),cap(EVENTS.closings[trip.to])];
}
test('exact short action cardinality, preserved old grammar paths and unchanged automaton',()=>{
 const p=parent(),r=sceneResources();assert.deepEqual(r.stories,p.stories);assert.equal(r.sentences.length,152);
 assert.deepEqual(r.sentences.filter(g=>!/-named-|-implicit-/.test(g.id)),p.sentences.filter(g=>!/-named-|-implicit-/.test(g.id)));
 const rows=g=>new Map(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]));
 for(const [i,g] of r.sentences.entries()){
  if(!/-named-|-implicit-/.test(g.id))continue;
  const a=rows(p.sentences[i]),b=rows(g),implicit=g.id.includes('-implicit-');
  for(let w=1;w<=7;w++){
   const delta=implicit?({1:16n,2:144n,3:128n}[w]??0n):({2:16n,3:128n}[w]??0n);
   assert.equal((b.get(w)??0n)-(a.get(w)??0n),delta);
  }
 }
 const a=counts(p,100),b=counts(r,100);assert.ok(b.every((n,i)=>n>=a[i]));
 assert.equal(b[32],65536n);assert.deepEqual(schedule(),[84,86,421,433]);
});
test('all 9216 short action choices with named, elided and pronominal forms in both journey legs',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());let n=0;
 for(const trip of JOURNEYS.routes){
  const p=parts(trip);
  for(const [scene,at] of [[trip.from,1],[trip.to,5]]){
   const s=PACK.scenes.find(x=>x.id===scene);
   for(const character of s.characters){
    const actor=PACK.aliases[character],f=SHORT_ROLES.roles.find(x=>x.character===character),sig=SIGNATURES.roles.find(x=>x.character===character);
    for(const v of f.verbs)for(const adv of ['',...sig.adverbs]){
     const body=[v,adv].filter(Boolean),named=cap([actor,...body]),fragment=cap(body),pronoun=cap(['they',...body]);
     const text=[...p.slice(0,at),named,fragment,pronoun,...p.slice(at)].join(' ');
     assert.ok(trace(text));n++;assert.equal(old(text),null);
     const row=storyCoverage(text,trace);assert.equal(row.shortRoleClauses,3);assert.equal(row.compoundClauses,0);
     assert.equal(row.pronounClauses,1);assert.equal(row.fragmentClauses,1);assert.ok(row.characterIds.includes(character));
    }
    const existing=cap([actor,sig.verbs[0],'and',sig.verbs[1]]),text=[...p.slice(0,at),existing,...p.slice(at)].join(' ');
    assert.ok(old(text));assert.ok(trace(text));const {shortRoleClauses,...rest}=storyCoverage(text,trace);
    assert.equal(shortRoleClauses,0);assert.deepEqual(rest,oldCoverage(text,old));
    assert.equal(trace([...p.slice(0,at),cap([f.verbs[0]]),...p.slice(at)].join(' ')),null);
    assert.equal(trace([...p.slice(0,at),cap([actor,f.verbs[0],'and',sig.verbs[0]]),...p.slice(at)].join(' ')),null);
   }
  }
 }
 assert.equal(n,9216);
});
test('source roster, collision and fixture guards',()=>{
 const bad=structuredClone(SHORT_ROLES);bad.roles.pop();assert.throws(()=>sceneResources(bad));
 const collision=structuredClone(SHORT_ROLES);collision.roles[0].verbs[0]=SIGNATURES.roles.find(x=>x.character===collision.roles[0].character).verbs[0];assert.throws(()=>sceneResources(collision));
 const duplicate=structuredClone(SHORT_ROLES);duplicate.roles[0].verbs[1]=duplicate.roles[0].verbs[0];assert.throws(()=>sceneResources(duplicate));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
