import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {CAPTIONS} from '../experiments/mnemonic/glimmerfable-compact-scene-openings.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {quotaBound,assignBalanced,sceneSubjects,opening,audit,inspect,VERBS,MODES} from '../experiments/mnemonic/glimmerfable-fused-scene-events.mjs';
test('Hall bound and augmenting assignment agree with exhaustive tiny assignments',()=>{
 const words=['a','b','c','d'],sets=Array.from({length:16},(_,mask)=>words.filter((_,i)=>mask&(1<<i)));
 function brute(pools){
  let best=0;
  function walk(i,counts){
   if(i===words.length){best=Math.max(best,Math.min(...counts));return;}
   walk(i+1,counts);
   for(const [j,p] of pools.entries())if(p.includes(words[i])){
    counts[j]++;walk(i+1,counts);counts[j]--;
   }
  }
  walk(0,pools.map(()=>0));return best;
 }
 for(const a of sets)for(const b of sets)for(const c of sets){
  const pools=[a,b,c],expected=brute(pools),r=assignBalanced(pools,4);
  assert.equal(quotaBound(pools,4),expected);assert.equal(r.quota,expected);
  assert.equal(new Set(r.assigned.flat()).size,expected*3);
  assert.ok(r.assigned.every((xs,i)=>xs.length===expected&&xs.every(w=>pools[i].includes(w))));
 }
 const conflict=[['a','b'],['a']];assert.deepEqual(assignBalanced(conflict,1),{quota:1,assigned:[['b'],['a']]});
 assert.deepEqual(assignBalanced([['a','b'],['c','d']],1).quota,1);
});
const groups=SUBJECTS.groups;
const extras=['amber','bronze','copper','diamond','emerald','flint','garnet','jade'];
const common=['quartz','ruby','sapphire','topaz','opal','agate','onyx','pearl'];
const all=[...groups.map(g=>g.cue),...extras,...common];
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:all,to:'v'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map((g,i)=>({setting:g.setting,strict:[g.cue,extras[i]],broad:[g.cue,extras[i],...common]}))};
test('expanded scene sets retain original subjects and assign all shared words uniquely',()=>{
 const strict=sceneSubjects(lex,'strict',true),broad=sceneSubjects(lex,'broad',true);
 assert.equal(strict.quota,1);assert.equal(broad.quota,2);
 assert.ok(broad.subjects.every(s=>s.length===26));
 assert.equal(new Set(broad.subjects.flat()).size,26*8);
 assert.deepEqual(broad,sceneSubjects(lex,'broad',true));
 for(const [i,s] of broad.subjects.entries()){
  assert.deepEqual(s.slice(0,24),[groups[i].cue,...groups[i].subjects].slice(0,24));
  assert.ok(s.slice(24).every(w=>lex.groups[i].broad.includes(w)));
 }
});
const sentence=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws.slice(1).join(' ')+'.';
test('all eight event graphs preserve original role choices and caption language',()=>{
 const subjects=sceneSubjects(lex,'broad',true).subjects;
 for(const [i,s] of subjects.entries()){
  const aliases=PACK.scenes.find(g=>g.id===groups[i].setting).characters.map(c=>PACK.aliases[c]);
  const {graph,radices}=opening(i,s,'mixed-expanded'),rows=compileCountedGrammar('opening',graph).rows;
  assert.deepEqual(radices,[16n,26n*128n*4n]);
  for(const cue of CAPTIONS.groups[i].cues)for(const a of aliases)assert.notEqual(rows[0].rankWords([cue,a]),null);
  for(const subject of s)for(const v of VERBS.verbs)for(const a of aliases){
   const ws=[subject,v,a],rank=rows[1].rankWords(ws);
   assert.notEqual(rank,null);assert.deepEqual(rows[1].unrankWords(rank),ws);
  }
  assert.equal(rows[1].rankWords([s[0],VERBS.verbs[0],'unknown']),null);
 }
});
test('balanced fused counts agree with compiler; global tails remain anchored',()=>{
 for(const policy of ['strict','broad'])for(const mode of MODES){
  const built=audit(graph,lex,policy,mode),trace=traceFor(built.resource);
  const [a,b]=built.openingRadices;
  assert.equal(built.total[2],8n*a);assert.equal(built.total[3],8n*b);
  assert.deepEqual(counts(built.resource,64),built.total.slice(0,65));
  assert.ok(built.byBranch.every(row=>row.every((n,w)=>n===built.byBranch[0][w])));
  for(const [i,g] of groups.entries()){
   const gr=built.resource.sentences.find(s=>s.id==='opening-'+i).graph;
   for(const r of compileCountedGrammar('opening',gr).rows){
    const ws=r.unrankWords(r.capacity-1n),text=sentence(ws)+' '+sentence([g.cue,'danced']);
    const result=inspect(text,built,mode,trace);
    assert.equal(result.setting,g.setting);assert.equal(result.openingWords,r.words);
    assert.equal(trace(sentence(ws)+' Unknown danced.'),null);
   }
  }
 }
});
