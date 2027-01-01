import test from 'node:test';
import assert from 'node:assert/strict';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK,JOURNEYS} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {pools,makeResources,branchCounts,sumCounts,shares,inspectStory,MODES,POLICIES} from '../experiments/mnemonic/glimmerfable-local-scene-density.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
const all=SUBJECTS.groups.flatMap(g=>[g.cue,g.subjects[0]]);
const graph={start:'root',nodes:{root:{accept:false,edges:[{words:all,to:'verb'}]},
 verb:{accept:false,edges:[{words:['danced','sang'],to:'end'}]},
 end:{accept:true,edges:[{words:['softly'],to:'terminal'}]},terminal:{accept:true,edges:[]}}};
const lex={groups:SUBJECTS.groups.map(g=>({setting:g.setting,strict:[g.cue],broad:[g.cue,g.subjects[0]]}))};
const cap=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws.slice(1).join(' ')+'.';
const opening=g=>cap([g.cue,'welcomed',PACK.aliases[PACK.scenes.find(s=>s.id===g.setting).characters[0]]]);
const clause=g=>cap([g.cue,'danced']);
test('all scene branches retain exact 16 choices; independent count agrees for six arms',()=>{
 for(const mode of MODES)for(const policy of POLICIES){
  const built=makeResources(graph,lex,policy,mode);
  const {resource,branches,globalRadices,stats}=built;
  assert.equal(branches.length,8);assert.equal(stats.states,mode==='local-first'?10:9);
  assert.equal(stats.grammars,mode==='local'?16:mode==='linked'?12:17);
  const n=policy==='strict'?1n:2n;
  assert.ok(branches.every(b=>b.radices.every(x=>x===2n*n*(mode==='linked'?2n:1n))));
  if(mode==='local-first')assert.deepEqual(globalRadices,[16n*n,16n*n]);
  const dp=branchCounts(branches.map(b=>b.radices),globalRadices,48);
  assert.deepEqual(sumCounts(dp),counts(resource,48));
  assert.equal(sumCounts(dp)[3],mode==='local-first'?0n:128n);
  assert.ok(shares(dp,12).every(x=>x.ppm===125000));
 }
});
test('local, linked and local-first restrictions differ; all eight routes checked',()=>{
 for(const [i,g] of SUBJECTS.groups.entries()){
  const route=JOURNEYS.routes.find(x=>x.from===g.setting);
  const partner=SUBJECTS.groups.find(x=>x.setting===route.to),foreign=SUBJECTS.groups.find(x=>x.setting!==g.setting&&x.setting!==partner.setting);
  const text=(...tail)=>[opening(g),...tail.map(clause)].join(' ');
  for(const mode of MODES){
   const built=makeResources(graph,lex,'strict',mode),trace=traceFor(built.resource);
   assert.ok(trace(text(g,g)));assert.ok(!trace(text(foreign)));
   assert.equal(Boolean(trace(text(partner))),mode==='linked');
   assert.equal(Boolean(trace(text(g,foreign))),mode==='local-first');
   assert.equal(Boolean(trace(text(g,partner))),mode!=='local');
   assert.equal(Boolean(trace(text())),mode!=='local-first');
   const t=mode==='linked'?text(g,partner):mode==='local-first'?text(g,foreign):text(g,g);
   const row=inspectStory(t,built,mode,trace);
   assert.equal(row.setting,g.setting);assert.equal(row.tailClauses,2);
   assert.equal(row.localClauses,mode==='local'?2:1);
   assert.equal(row.partnerOrLocalClauses,mode==='local-first'?1:2);
   assert.throws(()=>inspectStory(text(foreign),built,mode,trace));
   assert.ok(!trace(cap([g.cue,'welcomed','unknown'])+' '+clause(g)));
  }
  assert.equal(pools(lex,'strict','linked').scenes[i].tail.size,2);
 }
});
test('nonuniform branch capacity is reported, not mistaken for equal coverage',()=>{
 const local=branchCounts([[2n,3n],[4n,5n]],null,10);
 assert.equal(local[0][3],16n);assert.equal(local[1][3],16n);
 assert.deepEqual(shares(local,5).map(x=>x.ppm),[333333,666666]);
 assert.deepEqual(shares(local,7).map(x=>x.ppm),[200000,800000]);
 const first=branchCounts([[2n,3n],[4n,5n]],[6n,8n],10);
 assert.equal(sumCounts(first)[3],0n);
 assert.deepEqual(first.map(x=>x[7]),[192n,384n]);
 assert.deepEqual(shares(first,7).map(x=>x.ppm),[333333,666666]);
});
