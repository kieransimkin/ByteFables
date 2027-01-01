import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,EPISODES,JOURNEYS,choices,routeFamilies,OBJECT_CONTEXT,DESTINATIONS,EVENTS,shortStep,SIGNATURES,SHORT_ROLES,VIVID_ROLES,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {sceneResources as parent,fixture as oldFixture,storyCoverage as oldCoverage} from '../experiments/mnemonic/glimmerfable-short-role-actions.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=words=>{const s=words.join(' ');return s[0].toUpperCase()+s.slice(1)+'.';};
function parts(trip){
 const s=trip.from,h=choices(s)[0],actor=PACK.aliases[trip.character],f=routeFamilies(s)[0];
 const [verb,obj]=h.actions[0];
 return [cap(EPISODES.scenes.find(x=>x.id===s).opening),cap(['then',actor,...shortStep(f.steps[0]),'and',...f.actions[0]]),cap([...EVENTS.closings[s],'and',actor,h.acquire,h.resource]),cap(['carried',h.resource,'to',...trip.destination,...DESTINATIONS.purposes[trip.to]]),cap([actor,h.adverbs[0],OBJECT_CONTEXT.past[verb],obj,'with',h.resource]),cap(EVENTS.closings[trip.to])];
}
test('exact role-object counts and unchanged story topology',()=>{
 const p=parent(),r=sceneResources();assert.deepEqual(r.stories,p.stories);assert.equal(r.sentences.length,152);
 assert.deepEqual(r.sentences.filter(g=>!/-named-|-implicit-/.test(g.id)),p.sentences.filter(g=>!/-named-|-implicit-/.test(g.id)));
 const rows=g=>new Map(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]));
 for(const [i,g] of r.sentences.entries()){
  if(!/-named-|-implicit-/.test(g.id))continue;
  const a=rows(p.sentences[i]),b=rows(g),implicit=g.id.includes('-implicit-');
  for(let w=1;w<=7;w++){
   const delta=implicit?({2:128n,3:1152n,4:1024n}[w]??0n):({3:128n,4:1024n}[w]??0n);
   assert.equal((b.get(w)??0n)-(a.get(w)??0n),delta);
  }
 }
 const a=counts(p,100),b=counts(r,100);assert.ok(b.every((n,i)=>n>=a[i]));
 assert.equal(b[32],65536n);assert.deepEqual(schedule(),[83,85,414,426]);
});
test('all 8192 scene-leg-role verb-object cases in all subject forms; representative manners',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());let n=0;
 for(const trip of JOURNEYS.routes){
  const p=parts(trip);
  for(const [scene,at] of [[trip.from,1],[trip.to,5]]){
   const s=PACK.scenes.find(x=>x.id===scene);
   for(const character of s.characters){
    const actor=PACK.aliases[character],f=VIVID_ROLES.roles.find(x=>x.character===character),sig=SIGNATURES.roles.find(x=>x.character===character);
    for(const frame of f.frames)for(const v of frame.verbs)for(const o of frame.objects){
     const named=cap([actor,v,o]),fragment=cap([v,o,sig.adverbs[0]]),pronoun=cap(['they',v,o,sig.adverbs[1]]);
     const text=[...p.slice(0,at),named,fragment,pronoun,...p.slice(at)].join(' ');
     assert.ok(trace(text));n++;assert.equal(old(text),null);
     const row=storyCoverage(text,trace);assert.equal(row.vividRoleClauses,3);assert.equal(row.shortRoleClauses,0);assert.equal(row.compoundClauses,0);
     assert.equal(row.pronounClauses,1);assert.equal(row.fragmentClauses,1);assert.ok(row.characterIds.includes(character));
    }
    const v=f.frames[0].verbs[0],o=f.frames[1].objects.find(x=>!f.frames[0].objects.includes(x));
    assert.ok(o);
    for(const bad of [cap([actor,v,o]),cap([actor,v]),cap([v,f.frames[0].objects[0]])])assert.equal(trace([...p.slice(0,at),bad,...p.slice(at)].join(' ')),null);
    const existing=cap([actor,SHORT_ROLES.roles.find(x=>x.character===character).verbs[0]]),text=[...p.slice(0,at),existing,...p.slice(at)].join(' ');
    assert.ok(old(text));assert.ok(trace(text));const {vividRoleClauses,...rest}=storyCoverage(text,trace);assert.equal(vividRoleClauses,0);assert.deepEqual(rest,oldCoverage(text,old));
   }
  }
 }
 assert.equal(n,8192);
});
test('source roster, verb and noun collision guards; matched fixtures',()=>{
 const bad=structuredClone(VIVID_ROLES);bad.roles.pop();assert.throws(()=>sceneResources(bad));
 const collision=structuredClone(VIVID_ROLES);collision.roles[0].frames[0].verbs[0]=SHORT_ROLES.roles.find(x=>x.character===collision.roles[0].character).verbs[0];assert.throws(()=>sceneResources(collision));
 const dup=structuredClone(VIVID_ROLES);dup.roles[0].frames[0].objects[1]=dup.roles[0].frames[0].objects[0];assert.throws(()=>sceneResources(dup));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
