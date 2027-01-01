import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,GOALS,PROGRESS,SETBACKS,COMPACT,sceneResources,schedule,fixture,expandStory,storyCoverage} from '../experiments/mnemonic/glimmerfable-compact-recovery.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-setback-recovery.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
test('exact three-word reduction with identical cardinality',()=>{
 const p=parent(),r=sceneResources();
 assert.equal(r.sentences.length,32);assert.equal(r.stories[0].states.length,18);
 assert.deepEqual(r.sentences.filter(s=>!/-progress$|-resolution$/.test(s.id)),p.sentences.filter(s=>!/-progress$|-resolution$/.test(s.id)));
 const a=counts(p,36),b=counts(r,33);
 for(let w=0;w<=33;w++)assert.equal(b[w],a[w+3]);
 assert.deepEqual(schedule(),[102,105,664,684]);
});
test('512 compact events expand uniquely to original matched events',()=>{
 const trace=traceFor(sceneResources()),oldTrace=traceFor(parent()),cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
 let count=0;const restored=new Set();
 for(const s of PACK.scenes){
  const g=GOALS.scenes.find(x=>x.id===s.id),f=PROGRESS.scenes.find(x=>x.id===s.id),pairs=SETBACKS.scenes.find(x=>x.id===s.id).pairs,short=COMPACT.scenes.find(x=>x.id===s.id);
  const start=cap(g.opening.join(' ')),end=cap(short.closing.join(' '));
  for(const actor of s.characters)for(const [subject,failure,repair,object] of pairs)for(const action of f.actions){
   const token=PACK.aliases[actor],adj=short.adjectives.find(x=>x.obstacle===subject&&x.failure===failure).adjective;
   const step=cap(['then',token,repair,adj,object,'and',...action].join(' ')),story=[start,step,end].join(' ');
   const original=[start,cap(['then',subject,failure,'but',token,repair,object,'and',...action].join(' ')),cap(g.closing.join(' '))].join(' ');
   assert.ok(trace(story));assert.ok(oldTrace(original));assert.equal(expandStory(story,trace),original);
   restored.add(original);count++;
   const other=pairs.find(p=>p[0]!==subject);
   assert.equal(trace([start,cap(['then',token,repair,adj,other[3],'and',...action].join(' ')),end].join(' ')),null);
   assert.equal(trace([start,end].join(' ')),null);assert.equal(trace([start,step,step,end].join(' ')),null);
   assert.equal(trace([start,step,cap(GOALS.scenes.find(x=>x.id!==s.id).closing.slice(1).join(' '))].join(' ')),null);
  }
  const actor=s.characters[0],p=pairs[0],adj=short.adjectives[0].adjective,step=cap(['then',PACK.aliases[actor],p[2],adj,p[3],'and',...f.actions[0]].join(' '));
  assert.equal(storyCoverage([start,step,end].join(' '),trace).wordsSaved,3);
 }
 assert.equal(count,512);assert.equal(restored.size,512);
});
test('matched fixture panel and source guard',()=>{
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
 const bad=structuredClone(COMPACT);bad.scenes[0].closing=['something','else','happened'];assert.throws(()=>sceneResources(PACK,GOALS,PROGRESS,SETBACKS,bad));
});
