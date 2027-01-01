import test from 'node:test';
import assert from 'node:assert/strict';
import {SOURCE,resources,counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {duetResources,predictedSchedule} from '../experiments/mnemonic/glimmerfable-bass-ben-duet.mjs';
const sentence=s=>{
 const f=s.frames[0],w=[s.subject,f.verbs[0],f.objects[0]].join(' ');
 return w[0].toUpperCase()+w.slice(1)+'.';
};
test('preserve all parent grammars and add exactly three nonambiguous loop edges',()=>{
 const p=resources('staged'),d=duetResources();
 assert.deepEqual(d.sentences,p.sentences);
 for(const [i,t] of SOURCE.themes.entries())p.stories[0].states[2+2*i].edges.push({grammar:t.id+'-opening',to:2+2*i,maxWords:4});
 assert.deepEqual(d,p);
 assert.notDeepEqual(d,resources('staged'));
});
test('opener may rejoin only after mandatory companion, with closing actor still mandatory',()=>{
 const trace=traceFor(duetResources()),old=traceFor(resources('staged'));
 for(const t of SOURCE.themes){
  const o=sentence(t.opening),m=sentence(t.middle),e=sentence(t.ending);
  assert.ok(trace([o,m,e].join(' ')));
  assert.deepEqual(trace([o,m,o,m,e].join(' ')),[t.id+'-opening',t.id+'-middle',t.id+'-opening',t.id+'-middle',t.id+'-ending']);
  assert.equal(old([o,m,o,m,e].join(' ')),null);
  for(const parts of [[o,o,m,e],[o,e],[o,m,o],[o,m,e,o],[o,m,e,e]])assert.equal(trace(parts.join(' ')),null);
  for(const other of SOURCE.themes.filter(x=>x.id!==t.id)){
   // The same text can occur in two source themes. Reject only foreign
   // clauses not accepted as a same-theme opening/middle in this state.
   const foreign=sentence(other.opening);
   const path=trace([o,m,foreign,e].join(' '));
   if(path)assert.ok([t.id+'-opening',t.id+'-middle'].includes(path[2]));
  }
 }
});
test('exact language expands without losing staged stories, with pinned target schedules',()=>{
 const a=counts(resources('staged'),1024),b=counts(duetResources(),1024);
 assert.ok(a.every((n,w)=>b[w]>=n));
 assert.equal(a[9],b[9]);
 assert.ok(b[12]>a[12]);
 assert.deepEqual(predictedSchedule(),[87,89,613,631]);
});
