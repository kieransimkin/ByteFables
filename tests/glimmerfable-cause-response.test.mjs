import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,ROLES,INTERACTIONS,CAUSES,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-cause-response.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-character-interactions.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
test('preserve all prior clauses and exact schedule while adding linked events',()=>{
 const p=parent(),r=sceneResources(),a=counts(p,16),b=counts(r,16);
 assert.ok(b.every((n,i)=>n>=a[i]));
 assert.equal(b[10]-a[10],8n*384n);
 assert.deepEqual(schedule(),[95,97,657,677]);
});
test('linked response requires identical affected actor and compatible verb',()=>{
 const trace=traceFor(sceneResources()),base=traceFor(parent());
 const cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
 let n=0;
 for(const s of PACK.scenes){
  const entry=cap(s.opener.join(' '));
  for(const actor of s.characters)for(const target of s.characters.filter(x=>x!==actor)){
   const a=PACK.aliases[actor],b=PACK.aliases[target];
   for(const g of CAUSES.groups)for(const v of g.triggers)for(const z of g.responses){
    const c=[a,v,b,'so',b,z].join(' '),story=entry+' '+cap(c);
    assert.ok(trace(story));assert.equal(base(story),null);n++;
    assert.equal(trace(entry+' '+cap([a,v,b,'so',a,z].join(' '))),null);
    assert.equal(trace(entry+' '+cap([a,v,a,'so',a,z].join(' '))),null);
    assert.equal(trace(entry+' '+cap([a,v,b,'so',b,CAUSES.groups.find(x=>x!==g).responses[0]].join(' '))),null);
    assert.deepEqual(storyCoverage(story,trace),{settingId:s.id,characterIds:[actor,target].sort(),pairs:[actor+'>'+target],interactionClauses:1,causeClauses:1});
   }
  }
 }
 assert.equal(n,3072);
});
test('matched witnesses and fail closed on trigger collisions',()=>{
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
 const bad=structuredClone(CAUSES);bad.groups[0].triggers[0]=PACK.scenes[0].verbs[0];assert.throws(()=>sceneResources(PACK,ROLES,INTERACTIONS,bad));
});
