import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,sceneResources,schedule,storyCoverage,fixture} from '../experiments/mnemonic/glimmerfable-universe-scenes.mjs';
import {traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
test('all inventory characters and settings enter the grammar within compiler limits',()=>{
 const r=sceneResources();
 assert.equal(r.sentences.length,16);assert.equal(r.stories[0].states.length,9);
 assert.equal(new Set(PACK.scenes.flatMap(s=>s.characters)).size,10);
 assert.equal(PACK.scenes.length,8);
 const p=structuredClone(PACK);p.scenes.pop();assert.throws(()=>sceneResources(p));
});
const cap=x=>x[0].toUpperCase()+x.slice(1)+'.';
test('entry fixes the scene and allowed actors; reject a new scene or foreign actor',()=>{
 const trace=traceFor(sceneResources());
 for(const s of PACK.scenes){
  const entry=cap(s.opener.join(' ')),action=cap([PACK.aliases[s.characters[0]],s.verbs[0],s.objects[0]].join(' '));
  const text=entry+' '+action;
  assert.deepEqual(storyCoverage(text,trace),{settingId:s.id,characterIds:[s.characters[0]]});
  const foreign=Object.keys(PACK.aliases).find(x=>!s.characters.includes(x));
  assert.equal(trace(entry+' '+cap([PACK.aliases[foreign],s.verbs[0],s.objects[0]].join(' '))),null);
  assert.equal(trace(text+' '+cap(PACK.scenes.find(x=>x!==s).opener.join(' '))),null);
 }
});
test('pin exact schedules and disjoint public coverage fixtures',()=>{
 assert.deepEqual(schedule(),[110,113,770,793]);
 assert.equal(new Set([32,33].flatMap(n=>Array.from({length:64},(_,i)=>fixture(n,i)))).size,128);
});
