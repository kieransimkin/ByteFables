import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,ROLES,INTERACTIONS,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-character-interactions.mjs';
import {sceneResources as parent,fixture as originalFixture} from '../experiments/mnemonic/glimmerfable-character-actions.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
test('preserve scene states and expand the exact action language',()=>{
 const p=parent(),r=sceneResources();
 assert.deepEqual(r.stories,p.stories);
 const a=counts(p,12),b=counts(r,12);
 assert.equal(b[7]-a[7],8n*144n);assert.equal(b[8]-a[8],8n*1152n);
 assert.ok(b.every((n,i)=>n>=a[i]));
 assert.deepEqual(schedule(),[95,97,657,677]);
});
test('directed scene interactions, optional adverbs and no self or foreign targets',()=>{
 const trace=traceFor(sceneResources()),base=traceFor(parent());
 const cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
 let pairs=0;
 for(const s of PACK.scenes){
  const f=INTERACTIONS.scenes.find(x=>x.id===s.id);
  const entry=cap(s.opener.join(' ')),verb=f.verbs[0];
  for(const x of s.characters){
   const actor=PACK.aliases[x];
   const old=entry+' '+cap([actor,s.verbs[0],s.objects[0]].join(' '));
   assert.deepEqual(trace(old),base(old));
   for(const y of s.characters.filter(z=>z!==x)){
    pairs++;
    const c=[actor,verb,PACK.aliases[y]].join(' ');
    const story=entry+' '+cap(c);
    assert.ok(trace(story));assert.equal(base(story),null);
    assert.ok(trace(entry+' '+cap(c+' '+f.adverbs[0])));
    assert.deepEqual(storyCoverage(story,trace),{settingId:s.id,characterIds:[x,y].sort(),pairs:[x+'>'+y],interactionClauses:1});
   }
   assert.equal(trace(entry+' '+cap([actor,verb,actor].join(' '))),null);
   const foreign=Object.keys(PACK.aliases).find(z=>!s.characters.includes(z));
   assert.equal(trace(entry+' '+cap([actor,verb,PACK.aliases[foreign]].join(' '))),null);
  }
 }
 assert.equal(pairs,96);
});
test('matched fixture panel and fail closed on ambiguous or absent frames',()=>{
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),originalFixture(n,i));
 const broken=structuredClone(INTERACTIONS);broken.scenes.pop();assert.throws(()=>sceneResources(PACK,ROLES,broken));
 const collision=structuredClone(INTERACTIONS);collision.scenes[0].verbs[0]=PACK.scenes[0].verbs[0];assert.throws(()=>sceneResources(PACK,ROLES,collision));
});
