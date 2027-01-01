import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,EPISODES,ROUTES,routeFamilies,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-episode-routes.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-catalogue-episodes.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
const cap=words=>{const s=words.join(' ');return s[0].toUpperCase()+s.slice(1)+'.';};
test('double exact cardinality without changing ordinary language or machine',()=>{
 const p=parent(),r=sceneResources();assert.deepEqual(r.stories,p.stories);
 assert.deepEqual(r.sentences.filter(x=>!x.id.endsWith('-progress')),p.sentences.filter(x=>!x.id.endsWith('-progress')));
 for(const g of r.sentences.filter(x=>x.id.endsWith('-progress')))assert.deepEqual(compileCountedGrammar(g.id,g.graph).rows.map(x=>[x.words,x.capacity]),[[8,128n]]);
 const a=counts(p,40),b=counts(r,40);
 for(let w=0;w<=40;w++)assert.equal(b[w],2n*a[w]);
 assert.deepEqual(schedule(),[75,77,458,471]);
});
test('all 1024 routes, prior route preservation, and no cross-route mixing',()=>{
 const trace=traceFor(sceneResources()),old=traceFor(parent());let n=0;
 for(const s of PACK.scenes){
  const ep=EPISODES.scenes.find(x=>x.id===s.id),entry=cap(ep.opening),end=cap(ep.closing),families=routeFamilies(s.id);
  for(const [k,f] of families.entries())for(const actor of s.characters)for(const [i,step] of f.steps.entries())for(const [j,action] of f.actions.entries()){
   const progress=cap(['then',PACK.aliases[actor],...step,'and',...action]),story=[entry,progress,end].join(' ');
   assert.ok(trace(story));n++;
   assert.equal(Boolean(old(story)),k===0);
   const mixed=cap(['then',PACK.aliases[actor],...step,'and',...families[1-k].actions[j]]);
   assert.equal(trace([entry,mixed,end].join(' ')),null);
   assert.equal(trace([entry,end].join(' ')),null);
   assert.equal(trace([entry,progress,progress,end].join(' ')),null);
   if(i===0&&j===0){
    const row=storyCoverage(story,trace);
    assert.equal(row.episodeRoute,f.routeId);assert.equal(row.episodeCompleted,true);
    assert.equal(row.episodeStepIndex,i);assert.equal(row.episodeActionIndex,j);
    assert.equal(row.progressCharacter,actor);
   }
  }
 }
 assert.equal(n,1024);
});
test('route source collision guard and matched fixtures',()=>{
 const bad=structuredClone(ROUTES);bad.scenes[0].steps[0]=EPISODES.scenes[0].steps[0];assert.throws(()=>sceneResources(bad));
 const duplicate=structuredClone(ROUTES);duplicate.scenes[0].actions[1]=duplicate.scenes[0].actions[0];assert.throws(()=>sceneResources(duplicate));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
