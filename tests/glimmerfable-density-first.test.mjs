import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {SUBJECTS,validateSubjects,thematicGraph,capacityAudit,analyticRows,recurrence,resources} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
test('exact subject and structure additions across all four checksum widths',()=>{
 const expected={
  roles:{rows:[240n,3200n],schedules:[[62,64,477,491],[64,66,478,493],[66,67,480,495],[67,69,482,497]]},
  world:{rows:[1848n,16064n],schedules:[[48,50,371,383],[50,51,373,384],[51,53,374,386],[53,54,376,387]]},
  structures:{rows:[6768n,54656n],schedules:[[42,43,321,331],[43,44,322,332],[44,45,323,333],[45,47,324,334]]}
 };
 for(const [arm,{rows,schedules}] of Object.entries(expected)){
  assert.deepEqual(analyticRows(arm),rows);
  assert.deepEqual(compileCountedGrammar('test',thematicGraph(arm)).rows.map(x=>x.capacity),rows);
  for(const [i,bits] of [8,16,24,32].entries())assert.deepEqual(capacityAudit(arm,null,bits).schedule,schedules[i]);
 }
});
test('every authored setting, role and world subject has an accepted compact clause',()=>{
 const graph=thematicGraph('structures'),rows=compileCountedGrammar('test',graph).rows;
 const pair=rows[0],triple=rows[1],cap=xs=>xs[0][0].toUpperCase()+xs[0].slice(1)+' '+xs.slice(1).join(' ')+'.';
 const trace=traceFor(resources('structures')),seen=new Set();
 for(const g of SUBJECTS.groups){
  for(const noun of [g.cue,...g.subjects]){
   assert.ok(!seen.has(noun));seen.add(noun);
   for(const verb of g.verbs){
    assert.notEqual(pair.rankWords([noun,verb]),null);
    assert.notEqual(triple.rankWords([noun,verb,g.adverbs[0]]),null);
    assert.notEqual(triple.rankWords([SUBJECTS.modifiers[0],noun,verb]),null);
   }
   assert.notEqual(pair.rankWords([SUBJECTS.modifiers[0],noun]),null);
  }
  assert.ok(trace(cap([g.cue,g.verbs[0]])));
 }
 assert.equal(seen.size,201);
 for(const alias of Object.values(PACK.aliases))assert.ok(graph.nodes.root.edges.some(e=>e.words.includes(alias)));
 for(const g of SUBJECTS.imperatives)for(const v of g.verbs)for(const o of g.objects)assert.notEqual(pair.rankWords([v,o]),null);
 assert.equal(pair.rankWords(['golden','twirled']),null);
 assert.equal(triple.rankWords(['ring','stars','wildly']),null);
});
test('source guards reject duplicate roots, missing settings and unpinned hybrid',()=>{
 assert.ok(validateSubjects());const dup=structuredClone(SUBJECTS);dup.groups[0].subjects[0]=dup.groups[1].subjects[0];assert.throws(()=>validateSubjects(dup));
 const missing=structuredClone(SUBJECTS);missing.groups.pop();assert.throws(()=>validateSubjects(missing));
 assert.throws(()=>resources('hybrid',{}));
});
test('hybrid convolution includes opening choice, not a fixed redundant cue',()=>{
 assert.deepEqual(recurrence(2n,3n,{opening:[5n,7n],max:6}),[0n,0n,5n,7n,10n,29n,41n]);
});
