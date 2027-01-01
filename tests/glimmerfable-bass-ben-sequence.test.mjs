import test from 'node:test';
import assert from 'node:assert/strict';
import {SOURCE,counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {trioResources} from '../experiments/mnemonic/glimmerfable-bass-ben-trio.mjs';
import {sequenceResources,predictedSchedule} from '../experiments/mnemonic/glimmerfable-bass-ben-sequence.mjs';
function clause(stage,i=0){
 const f=stage.frames[i],s=[stage.subject,f.verbs[0],f.objects[0]].join(' ');
 return s[0].toUpperCase()+s.slice(1)+'.';
}
test('retain all nine parent grammars, add six restricted entry grammars',()=>{
 const p=trioResources(),s=sequenceResources();
 assert.equal(s.sentences.length,15);
 assert.deepEqual(s.sentences.slice(0,9),p.sentences);
 assert.equal(s.stories[0].states.length,10);
});
test('require the selected preparation and action frames, retain unrestricted later acts',()=>{
 const trace=traceFor(sequenceResources()),parent=traceFor(trioResources());
 for(const t of SOURCE.themes){
  const i=t.id==='racing'?1:0;
  const prep=clause(t.opening,i),action=clause(t.middle,1),end=clause(t.ending);
  const altOpen=clause(t.opening,1-i),altAct=clause(t.middle,0);
  const join=(...x)=>x.join(' ');
  assert.deepEqual(trace(join(prep,action,end)),['prep','action','ending'].map(x=>t.id+'-'+x));
  assert.ok(parent(join(altOpen,action,end)));
  assert.equal(trace(join(altOpen,action,end)),null);
  assert.ok(parent(join(prep,altAct,end)));
  assert.equal(trace(join(prep,altAct,end)),null);
  assert.ok(trace(join(prep,action,altOpen,altAct,end)));
  assert.equal(trace(join(prep,action,end,altAct)),null);
 }
});
test('capacity is a strict subset of trio and predicted word cost stays bounded',()=>{
 const p=counts(trioResources(),1024),s=counts(sequenceResources(),1024);
 assert.ok(s.every((n,i)=>n<=p[i]));
 assert.ok(s[9]>0n&&s[9]<p[9]);
 assert.deepEqual(predictedSchedule(),[87,89,605,624]);
});
