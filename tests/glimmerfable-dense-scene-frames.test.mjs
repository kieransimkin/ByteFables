import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,GOALS,PROGRESS,SETBACKS,COMPACT,DENSE,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-dense-scene-frames.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-compact-recovery.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
test('exact action cardinalities and unchanged narrative gates',()=>{
 const p=parent(),r=sceneResources();
 assert.deepEqual(r.stories,p.stories);
 assert.deepEqual(r.sentences.filter(s=>!s.id.endsWith('-action')),p.sentences.filter(s=>!s.id.endsWith('-action')));
 for(const s of r.sentences.filter(s=>s.id.endsWith('-action'))){
  const rows=compileCountedGrammar(s.id,s.graph).rows;
  assert.deepEqual(rows.map(x=>[x.words,x.capacity]),[[3,912n],[4,7296n],[6,384n]]);
 }
 const a=counts(p,32),b=counts(r,32);assert.ok(b.every((n,i)=>n>=a[i]));
 assert.deepEqual(schedule(),[94,96,600,619]);
});
test('all scene frames have new actor-specific witnesses without changing recovery coverage',()=>{
 const trace=traceFor(sceneResources()),oldTrace=traceFor(parent()),cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
 for(const s of PACK.scenes){
  const g=GOALS.scenes.find(x=>x.id===s.id),f=PROGRESS.scenes.find(x=>x.id===s.id),p=SETBACKS.scenes.find(x=>x.id===s.id).pairs[0],short=COMPACT.scenes.find(x=>x.id===s.id);
  const opening=cap(g.opening.join(' ')),ending=cap(short.closing.join(' ')),step=cap(['then',PACK.aliases[s.characters[0]],p[2],short.adjectives[0].adjective,p[3],'and',...f.actions[0]].join(' '));
  for(const frame of DENSE.frames.filter(x=>x.scene===s.id))for(const actor of s.characters){
   const clause=cap([PACK.aliases[actor],frame.verbs[0],frame.modifiers[0],frame.objects[0]].join(' '));
   const story=[opening,clause,step,ending].join(' ');
   assert.ok(trace(story));assert.equal(oldTrace(story),null);
   const row=storyCoverage(story,trace);assert.equal(row.denseClauses,1);assert.ok(row.characterIds.includes(actor));assert.equal(row.setbackRecovered,true);
   assert.equal(trace([opening,clause,ending].join(' ')),null);
  }
 }
});
test('matched panel and collision guards',()=>{
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
 const bad=structuredClone(DENSE);bad.frames[0].verbs[0]=PACK.scenes[0].verbs[0];assert.throws(()=>sceneResources(PACK,bad));
});
