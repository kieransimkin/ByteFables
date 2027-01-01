import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,GOALS,PROGRESS,SETBACKS,sceneResources,schedule,fixture,storyCoverage} from '../experiments/mnemonic/glimmerfable-setback-recovery.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-goal-progress.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
test('retain ordinary grammar and state counts, calculate exact new schedule',()=>{
 const p=parent(),r=sceneResources();
 assert.equal(r.sentences.length,32);assert.equal(r.stories[0].states.length,18);
 assert.deepEqual(r.sentences.filter(s=>!s.id.endsWith('-progress')),p.sentences.filter(s=>!s.id.endsWith('-progress')));
 const a=counts(p,30),b=counts(r,36);
 for(let w=0;w<=30;w++)assert.equal(b[w+6],4n*a[w]);
 assert.deepEqual(schedule(),[105,108,667,687]);
});
test('512 linked choices accepted; mismatched, missing and repeated recovery rejected',()=>{
 const trace=traceFor(sceneResources()),cap=s=>s[0].toUpperCase()+s.slice(1)+'.';let count=0;
 for(const s of PACK.scenes){
  const g=GOALS.scenes.find(x=>x.id===s.id),f=PROGRESS.scenes.find(x=>x.id===s.id),pairs=SETBACKS.scenes.find(x=>x.id===s.id).pairs;
  const start=cap(g.opening.join(' ')),end=cap(g.closing.join(' '));
  for(const actor of s.characters)for(const p of pairs)for(const action of f.actions){
   const [subject,failure,repair,object]=p,token=PACK.aliases[actor];
   const step=cap(['then',subject,failure,'but',token,repair,object,'and',...action].join(' '));
   const story=[start,step,end].join(' ');
   assert.ok(trace(story));count++;
   const other=pairs.find(x=>x!==p);
   assert.equal(trace([start,cap(['then',subject,failure,'but',token,other[2],other[3],'and',...action].join(' ')),end].join(' ')),null);
   assert.equal(trace([start,cap(['then',token,...action].join(' ')),end].join(' ')),null);
   assert.equal(trace([start,step,step,end].join(' ')),null);
   assert.equal(trace([start,end].join(' ')),null);
  }
  const p=pairs[0],actor=s.characters[0],step=cap(['then',p[0],p[1],'but',PACK.aliases[actor],p[2],p[3],'and',...f.actions[0]].join(' '));
  const row=storyCoverage([start,step,end].join(' '),trace);
  assert.equal(row.recoveryCharacter,actor);assert.equal(row.setback,p[0]);assert.equal(row.setbackRecovered,true);
 }
 assert.equal(count,512);
});
test('matched witnesses and source guards',()=>{
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
 const bad=structuredClone(SETBACKS);bad.scenes[0].pairs[0][3]='unrelated';assert.throws(()=>sceneResources(PACK,GOALS,PROGRESS,bad));
});
