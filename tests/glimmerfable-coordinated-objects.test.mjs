import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,GOALS,PROGRESS,SETBACKS,COMPACT,DENSE,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-coordinated-objects.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-dense-scene-frames.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
test('exact coordinated counts and retained narrative gates',()=>{
 const p=parent(),r=sceneResources();
 assert.deepEqual(r.sentences.filter(s=>!s.id.endsWith('-action')),p.sentences.filter(s=>!s.id.endsWith('-action')));
 for(const s of r.sentences.filter(s=>s.id.endsWith('-action'))){
  const rows=compileCountedGrammar(s.id,s.graph).rows;
  assert.deepEqual(rows.map(x=>[x.words,x.capacity]),[[3,912n],[4,7296n],[5,9472n],[6,151936n],[7,606208n]]);
 }
 const a=counts(p,32),b=counts(r,32);assert.ok(b.every((n,i)=>n>=a[i]));
 assert.deepEqual(schedule(),[93,95,593,610]);
});
test('two distinct objects share actor and verb with independent modifiers',()=>{
 const trace=traceFor(sceneResources()),oldTrace=traceFor(parent()),cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
 for(const s of PACK.scenes){
  const g=GOALS.scenes.find(x=>x.id===s.id),f=PROGRESS.scenes.find(x=>x.id===s.id),p=SETBACKS.scenes.find(x=>x.id===s.id).pairs[0],short=COMPACT.scenes.find(x=>x.id===s.id);
  const opening=cap(g.opening.join(' ')),ending=cap(short.closing.join(' ')),step=cap(['then',PACK.aliases[s.characters[0]],p[2],short.adjectives[0].adjective,p[3],'and',...f.actions[0]].join(' '));
  for(const frame of [s,...DENSE.frames.filter(x=>x.scene===s.id)])for(const actor of s.characters){
   const a=PACK.aliases[actor],v=frame.verbs[0],x=frame.objects[0],y=frame.objects[1],m=frame.modifiers[0];
   for(const [left,right] of [[[],[]],[[m],[]],[[],[m]],[[m],[m]]]){
    const clause=cap([a,v,...left,x,'and',...right,y].join(' ')),story=[opening,clause,step,ending].join(' ');
    assert.ok(trace(story));assert.equal(oldTrace(story),null);
    const row=storyCoverage(story,trace);assert.equal(row.coordinatedClauses,1);assert.ok(row.characterIds.includes(actor));assert.equal(row.setbackRecovered,true);
   }
   assert.equal(trace([opening,cap([a,v,x,'and',x].join(' ')),step,ending].join(' ')),null);
   assert.equal(trace([opening,cap([a,v,x,'and',y].join(' ')),ending].join(' ')),null);
   assert.ok(trace([opening,cap([a,v,x].join(' ')),step,ending].join(' ')));
  }
 }
});
test('matched public witnesses',()=>{
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
