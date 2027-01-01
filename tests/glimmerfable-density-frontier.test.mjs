import test from 'node:test';
import assert from 'node:assert/strict';
import {SUBJECTS,PACK,validateSubjects,settingGraph,roleGraph,denseGraph,resources,exactCounts,screen,wordSchedule,WIDTHS,TAILS,minimumThemedTailPairs} from '../experiments/mnemonic/glimmerfable-density-frontier.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
const toy={start:'root',nodes:{root:{accept:false,edges:[{words:['alpha','drums','ben','funky'],to:'a'}]},a:{accept:false,edges:[{words:['beta','zeta'],to:'b'}]},b:{accept:true,edges:[{words:['gamma','delta'],to:'end'}]},end:{accept:true,edges:[]}}};
const rows=g=>compileCountedGrammar('test',g).rows.map(r=>[r.words,r.capacity]);
test('128 distinct additional subjects and four separately selectable forms',()=>{
 assert.ok(validateSubjects());assert.equal(SUBJECTS.scenes.flatMap(s=>s.subjects).length,128);
 for(const s of SUBJECTS.scenes){
  for(let mask=0;mask<8;mask++){
   const graph=settingGraph(s,mask),n=Number(Boolean(mask&1))+Number(Boolean(mask&2))+Number(Boolean(mask&4));
   assert.deepEqual(rows(graph),n?[[2,128n],[3,512n*BigInt(n)]]:[[2,128n]]);
  }
  assert.deepEqual(rows(roleGraph(PACK.scenes.find(x=>x.id===s.id))),[[2,96n],[3,1280n]]);
 }
 const bad=structuredClone(SUBJECTS);bad.scenes[0].subjects[0]=bad.scenes[1].subjects[0];assert.throws(()=>validateSubjects(bad));
});
test('research-copy root filtering, exact dynamic programming across all 24 structural founders',()=>{
 const old=structuredClone(toy),graph=denseGraph(toy);
 assert.deepEqual(toy,old);assert.deepEqual(rows(graph),[[2,2n],[3,4n]]);
 for(const tail of TAILS)for(let mask=0;mask<8;mask++){
  const r=resources(graph,mask,tail);
  assert.equal(r.stories[0].states.length,17);
  assert.deepEqual(counts(r,24),exactCounts([0n,0n,2n,4n],mask,tail,24));
  assert.equal(counts(r,4)[4],98304n);
 }
});
test('mandatory setting and compatible character; optional tail control separation',()=>{
 const graph=denseGraph(toy);
 for(const tail of TAILS){
  const trace=traceFor(resources(graph,7,tail));
  assert.ok(trace('Drums rattled. Ben beatboxed.'));
  assert.ok(trace('Funky drums rattled. Kandi twirled.'));
  assert.ok(trace('Drums rattled loudly. Ben struck bongos.'));
  assert.ok(trace('Drums played beats. Ben beatboxed.'));
  assert.equal(trace('Drums rattled. Carlos swooped.'),null);
  assert.equal(trace('Drums rattled.'),null);
  assert.equal(trace('Ben beatboxed. Drums rattled.'),null);
  assert.equal(Boolean(trace('Drums rattled. Ben beatboxed. Alpha beta.')),tail!=='themed');
  assert.equal(Boolean(trace('Drums rattled. Ben beatboxed. Granny sang.')),tail!=='generic');
  assert.equal(trace('Drums rattled. Ben beatboxed. Boats floated.'),null);
 }
});
test('exact all-themed bounds fail the 30/31 gate at each checksum width',()=>{
 const expected=[[62,64,482,497],[64,66,484,499],[66,68,486,501],[68,70,488,503]];
 for(const [i,bits] of WIDTHS.entries()){
  const c=screen([0n,0n,50935274n,0n],bits);
  assert.equal(c.length,24);
  assert.ok(c.filter(x=>x.tail==='themed').every(x=>!x.fits));
  assert.deepEqual(c.find(x=>x.tail==='themed'&&x.mask===7).schedule,expected[i]);
  assert.deepEqual(wordSchedule(exactCounts([0n,0n,0n,0n],7,'themed'),bits),expected[i]);
 }
});

test('exact conditional vocabulary deficit at the primary 30-word ceiling',()=>{
 assert.deepEqual(WIDTHS.map(b=>minimumThemedTailPairs(b)),[536008n,821152n,1257984n,1927195n]);
});
