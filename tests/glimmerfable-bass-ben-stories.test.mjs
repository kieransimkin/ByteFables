import test from 'node:test';
import assert from 'node:assert/strict';
import {SOURCE,stageGraph,resources,counts,traceFor,fixtures} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';

test('all three cast members appear in every staged theme',()=>{
 const r=resources('staged');
 assert.equal(r.sentences.length,9);
 assert.equal(r.stories[0].states.length,8);
 for(const t of SOURCE.themes)assert.deepEqual([t.opening.subject,t.middle.subject,t.ending.subject].sort(),['ben','carlos','snail']);
});
test('opening, companion and closing event are mandatory and ordered',()=>{
 const trace=traceFor(resources('staged'));
 const sentence=s=>{
  const f=s.frames[0],w=[s.subject,f.verbs[0],f.objects[0]].join(' ');
  return w[0].toUpperCase()+w.slice(1)+'.';
 };
 for(const t of SOURCE.themes){
  const o=sentence(t.opening),m=sentence(t.middle),e=sentence(t.ending);
  assert.deepEqual(trace([o,m,e].join(' ')),[t.id+'-opening',t.id+'-middle',t.id+'-ending']);
  assert.equal(trace(o+' '+e),null);
  assert.equal(trace(o+' '+m),null);
  assert.equal(trace(o+' '+m+' '+e+' '+m),null);
  for(const other of SOURCE.themes.filter(x=>x.id!==t.id))assert.equal(trace(o+' '+sentence(other.opening)+' '+e),null);
  assert.ok(trace(o+' '+m+' '+m+' '+e));
 }
});
test('exact language count includes all first-stage and final-stage choices',()=>{
 const staged=resources('staged'),free=resources('free');
 const n=counts(staged,12),f=counts(free,12);
 const triples=s=>s.frames.reduce((n,x)=>n+BigInt(x.verbs.length*x.objects.length),0n);
 assert.ok(n.slice(0,9).every(x=>x===0n));
 assert.equal(n[9],SOURCE.themes.reduce((n,t)=>n+triples(t.opening)*triples(t.middle)*triples(t.ending),0n));
 assert.ok(f[9]>n[9]);
 assert.equal(traceFor(free)('Carlos unfolded maps.' )[0],'cast-free');
});
test('reject ambiguous authored graph and preserve deterministic public fixtures',()=>{
 assert.throws(()=>stageGraph({subject:'ben',frames:[{verbs:['found'],objects:['maps'],modifiers:['maps']}]}));
 const f=fixtures();assert.deepEqual(f,fixtures());assert.equal(f.length,16);assert.equal(new Set(f.map(x=>x.payload)).size,16);
});
