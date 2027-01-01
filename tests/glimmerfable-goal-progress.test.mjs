import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,GOALS,PROGRESS,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-goal-progress.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-goal-resolution.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileGenome,LARGE_SCHEMA,EXPANDED_SCHEMA} from '../experiments/mnemonic/functional-genome.mjs';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
test('retain prior action graphs and count mandatory progress at any position',()=>{
 const p=parent(),r=sceneResources();
 assert.deepEqual(r.sentences.slice(0,24),p.sentences);
 const c=counts(r,18);
 assert.equal(c[12],128n);assert.equal(c[15],128n*800n);assert.equal(c[16],128n*6400n);
 assert.deepEqual(schedule(),[100,102,662,682]);
});
test('all 128 progress options accepted once and only in their scene',()=>{
 const trace=traceFor(sceneResources()),cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
 let count=0;
 for(const s of PACK.scenes){
  const g=GOALS.scenes.find(x=>x.id===s.id),f=PROGRESS.scenes.find(x=>x.id===s.id);
  const start=cap(g.opening.join(' ')),end=cap(g.closing.join(' ')),mid=cap([PACK.aliases[s.characters[0]],s.verbs[0],s.objects[0]].join(' '));
  for(const actor of s.characters)for(const pair of f.actions){
   const step=cap(['then',PACK.aliases[actor],...pair].join(' ')),story=[start,mid,step,end].join(' ');
   assert.ok(trace(story));assert.ok(trace([start,step,mid,end].join(' ')));
   assert.ok(trace([start,step,end].join(' ')));count++;
   assert.equal(trace([start,mid,end].join(' ')),null);assert.equal(trace([start,step,step,end].join(' ')),null);
   assert.equal(trace([start,end,step].join(' ')),null);
   const row=storyCoverage([start,step,end].join(' '),trace);assert.equal(row.progressCharacter,actor);assert.equal(row.progressCount,1);
  }
  const foreign=PROGRESS.scenes.find(x=>x.id!==s.id&&x.actions.every(p=>!f.actions.some(q=>q.join(' ')===p.join(' '))));
  assert.equal(trace([start,cap(['then',PACK.aliases[s.characters[0]],...foreign.actions[0]].join(' ')),end].join(' ')),null);
 }
 assert.equal(count,128);
});
test('large state ceiling only and matched witnesses',()=>{
 const base=makeSeed({checkBytes:4}),resources=sceneResources();
 assert.equal(resources.stories[0].states.length,18);assert.equal(resources.sentences.length,32);
 assert.ok(compileGenome({...base,schema:LARGE_SCHEMA,resources}));
 const small=structuredClone(parent());while(small.stories[0].states.length<17)small.stories[0].states.push({accept:true,edges:[]});
 // Trim unused grammars only to exercise state guard; large retains its own bounds.
 small.sentences=small.sentences.slice(0,16);
 assert.throws(()=>compileGenome({...base,schema:EXPANDED_SCHEMA,resources:small}),/Invalid story automaton/);
 const huge=structuredClone(resources);while(huge.stories[0].states.length<129)huge.stories[0].states.push({accept:true,edges:[]});
 assert.throws(()=>compileGenome({...base,schema:LARGE_SCHEMA,resources:huge}),/Invalid story automaton/);
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
