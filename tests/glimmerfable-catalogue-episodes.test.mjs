import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,EPISODES,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-catalogue-episodes.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-catalogue-motifs.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=words=>{const s=words.join(' ');return s[0].toUpperCase()+s.slice(1)+'.';};
test('same capacity and same ordinary languages and state gates',()=>{
 const p=parent(),r=sceneResources();assert.deepEqual(r.stories,p.stories);
 assert.deepEqual(r.sentences.filter(x=>!/-entry$|-progress$|-resolution$/.test(x.id)),p.sentences.filter(x=>!/-entry$|-progress$|-resolution$/.test(x.id)));
 for(const g of r.sentences.filter(x=>/-entry$|-progress$|-resolution$/.test(x.id))){
  const a=compileCountedGrammar(g.id,g.graph).rows;
  assert.deepEqual(a.map(x=>[x.words,x.capacity]),g.id.endsWith('-progress')?[[8,64n]]:g.id.endsWith('-entry')?[[4,1n]]:[[3,1n]]);
 }
 assert.deepEqual(counts(r,40),counts(p,40));
 assert.deepEqual(schedule(),[75,77,458,472]);
});
test('all 512 required episode choices and matching terminal endings',()=>{
 const trace=traceFor(sceneResources());let n=0;
 for(const s of PACK.scenes){
  const f=EPISODES.scenes.find(x=>x.id===s.id),entry=cap(f.opening),end=cap(f.closing);
  for(const actor of s.characters)for(const [i,step] of f.steps.entries())for(const [j,action] of f.actions.entries()){
   const progress=cap(['then',PACK.aliases[actor],...step,'and',...action]);
   const story=[entry,progress,end].join(' ');
   assert.ok(trace(story));n++;
   assert.equal(trace([entry,end].join(' ')),null);
   assert.equal(trace([entry,progress,progress,end].join(' ')),null);
   for(const other of EPISODES.scenes.filter(x=>x.id!==s.id))assert.equal(trace([entry,progress,cap(other.closing)].join(' ')),null);
   if(i===0&&j===0){
    const row=storyCoverage(story,trace);
    assert.equal(row.episodeCompleted,true);assert.equal(row.episodeSource,f.source.url);
    assert.equal(row.episodeStepIndex,i);assert.equal(row.episodeActionIndex,j);
    assert.equal(row.progressCharacter,actor);
   }
  }
 }
 assert.equal(n,512);
});
test('source and duplicate guards; unchanged fixtures',()=>{
 const bad=structuredClone(EPISODES);bad.scenes[0].source.url='https://example.com';assert.throws(()=>sceneResources(bad));
 const duplicate=structuredClone(EPISODES);duplicate.scenes[0].steps[1]=duplicate.scenes[0].steps[0];assert.throws(()=>sceneResources(duplicate));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
