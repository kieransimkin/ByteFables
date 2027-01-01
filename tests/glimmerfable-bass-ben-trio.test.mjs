import test from 'node:test';
import assert from 'node:assert/strict';
import {SOURCE,counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {duetResources} from '../experiments/mnemonic/glimmerfable-bass-ben-duet.mjs';
import {trioResources,predictedSchedule} from '../experiments/mnemonic/glimmerfable-bass-ben-trio.mjs';
const sentence=s=>{
 const f=s.frames[0],w=[s.subject,f.verbs[0],f.objects[0]].join(' ');
 return w[0].toUpperCase()+w.slice(1)+'.';
};
test('same nine grammars and ten states; three accepting states each remain theme-locked',()=>{
 const p=duetResources(),t=trioResources();
 assert.deepEqual(t.sentences,p.sentences);
 const s=t.stories[0].states;
 assert.equal(s.length,10);
 assert.deepEqual(s.flatMap((x,i)=>x.accept?[i]:[]),[3,6,9]);
});
test('all actors may recur, but opener and companion start and designated actor ends',()=>{
 const trace=traceFor(trioResources()),old=traceFor(duetResources());
 for(const t of SOURCE.themes){
  const o=sentence(t.opening),m=sentence(t.middle),e=sentence(t.ending);
  const parts=[o,m,e,o,m,e,e];
  assert.deepEqual(trace(parts.join(' ')),['opening','middle','ending','opening','middle','ending','ending'].map(k=>t.id+'-'+k));
  assert.equal(old(parts.join(' ')),null);
  assert.ok(trace([o,m,e].join(' ')));
  for(const p of [[o,e],[o,o,m,e],[o,m],[o,m,e,o],[o,m,e,m]])assert.equal(trace(p.join(' ')),null);
 }
});
test('strict language expansion and independent predicted exact schedules',()=>{
 const a=counts(duetResources(),1024),b=counts(trioResources(),1024);
 assert.ok(a.every((n,w)=>b[w]>=n));
 assert.equal(a[9],b[9]);assert.ok(b[12]>a[12]);
 assert.deepEqual(predictedSchedule(),[86,88,605,623]);
});
