import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,GOALS,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-goal-resolution.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-cause-response.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileGenome,LARGE_SCHEMA,EXPANDED_SCHEMA} from '../experiments/mnemonic/functional-genome.mjs';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
test('retain action graphs and account exactly for mandatory four-word resolution',()=>{
 const p=parent(),r=sceneResources();
 assert.deepEqual(r.sentences.filter(s=>s.id.endsWith('-action')),p.sentences.filter(s=>s.id.endsWith('-action')));
 const a=counts(p,16),b=counts(r,16);
 for(let w=4;w<=16;w++)assert.equal(b[w],a[w-4]);
 assert.deepEqual(schedule(),[99,101,661,681]);
});
test('every scene accepts only its own resolution and stops',()=>{
 const trace=traceFor(sceneResources()),cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
 for(const s of PACK.scenes){
  const g=GOALS.scenes.find(x=>x.id===s.id),opening=cap(g.opening.join(' ')),ending=cap(g.closing.join(' '));
  const a=PACK.aliases[s.characters[0]],b=PACK.aliases[s.characters[1]],middle=cap([a,'startled',b,'so',b,'flinched'].join(' '));
  const story=[opening,middle,ending].join(' ');
  assert.ok(trace(story));assert.equal(storyCoverage(story,trace).goalResolved,true);
  assert.equal(trace([opening,middle].join(' ')),null);
  assert.equal(trace([story,middle].join(' ')),null);
  for(const other of GOALS.scenes.filter(x=>x!==g))assert.equal(trace([opening,middle,cap(other.closing.join(' '))].join(' ')),null);
 }
});
test('large resource bound only and matched public fixtures',()=>{
 const source=makeSeed({checkBytes:4}),resources=sceneResources();
 assert.throws(()=>compileGenome({...source,schema:'BFL/0',resources}),/Resource count exceeded/);
 assert.throws(()=>compileGenome({...source,schema:EXPANDED_SCHEMA,resources}),/Resource count exceeded/);
 assert.ok(compileGenome({...source,schema:LARGE_SCHEMA,resources}));
 const tooMany=structuredClone(resources);
 while(tooMany.sentences.length<161)tooMany.sentences.push({...tooMany.sentences[0],id:'extra-'+tooMany.sentences.length});
 assert.throws(()=>compileGenome({...source,schema:LARGE_SCHEMA,resources:tooMany}),/Resource count exceeded/);
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
