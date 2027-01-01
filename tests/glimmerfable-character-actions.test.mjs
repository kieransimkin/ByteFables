import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,ROLES,sceneResources,schedule,fixture} from '../experiments/mnemonic/glimmerfable-character-actions.mjs';
import {sceneResources as parent,fixture as originalFixture} from '../experiments/mnemonic/glimmerfable-universe-scenes.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
test('preserve story states and double exact action cardinality',()=>{
 const p=parent(),r=sceneResources();
 assert.deepEqual(r.stories,p.stories);
 const a=counts(p,12),b=counts(r,12);
 assert.equal(b[7],2n*a[7]);assert.equal(b[8],2n*a[8]);
 assert.ok(b.every((n,i)=>n>=a[i]));
 assert.deepEqual(schedule(),[100,103,697,719]);
});
test('each character can use its own frame and every original clause remains available',()=>{
 const trace=traceFor(sceneResources()),base=traceFor(parent());
 const cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
 for(const f of ROLES.frames){
  const s=PACK.scenes.find(s=>s.id===f.scene),actor=PACK.aliases[f.character];
  const entry=cap(s.opener.join(' '));
  const story=entry+' '+cap([actor,f.verbs[0],f.objects[0]].join(' '));
  assert.ok(trace(story));assert.equal(base(story),null);
  const old=entry+' '+cap([actor,s.verbs[0],s.objects[0]].join(' '));
  assert.deepEqual(trace(old),base(old));
 }
 const broken=structuredClone(ROLES);broken.frames.pop();assert.throws(()=>sceneResources(PACK,broken));
});
test('matched coverage panel stays identical',()=>{
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),originalFixture(n,i));
});
