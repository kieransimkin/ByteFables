import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {PACK} from '../experiments/mnemonic/glimmerfable-vivid-role-objects.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {makeResources} from '../experiments/mnemonic/glimmerfable-local-scene-density.mjs';
import {CAPTIONS,validateCaptions,compactOpening,audit,inspect,OPENINGS,BALANCE} from '../experiments/mnemonic/glimmerfable-compact-scene-openings.mjs';
const groups=SUBJECTS.groups,all=groups.flatMap(g=>[g.cue,g.subjects[0]]);
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:all,to:'v'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
const lex={groups:groups.map((g,i)=>({setting:g.setting,strict:i<2?[g.cue]:[g.cue,g.subjects[0]],broad:i===1?[g.cue]:[g.cue,g.subjects[0]]}))};
const enumerate=r=>Array.from({length:Number(r.capacity)},(_,i)=>r.unrankWords(BigInt(i)));
const sentence=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws.slice(1).join(' ')+'.';
test('all 128 compact openings retain character memberships and disjoint scene cues',()=>{
 assert.equal(validateCaptions(),true);
 const old=makeResources(graph,lex,'strict','local-first').resource;
 const distinct=new Set(),characters=new Set(),roots=new Set();
 for(const [i,g] of CAPTIONS.groups.entries()){
  const source=old.sentences.find(s=>s.id==='opening-'+i).graph;
  const original=compileCountedGrammar('old',source).rows[0];
  for(const mode of OPENINGS){
   const result=compactOpening(i,source,mode),rows=compileCountedGrammar('new',result).rows;
   assert.equal(rows[0].capacity,16n);
   const expected=g.cues.flatMap(c=>PACK.scenes.find(s=>s.id===g.setting).characters.map(r=>[c,PACK.aliases[r]]));
   assert.deepEqual(enumerate(rows[0]).map(x=>x.join(' ')).sort(),expected.map(x=>x.join(' ')).sort());
   for(const [k,ws] of enumerate(rows[0]).entries())assert.equal(rows[0].rankWords(ws),BigInt(k));
   if(mode==='mixed'){
    assert.deepEqual(enumerate(rows[1]).map(x=>x.join(' ')).sort(),enumerate(original).map(x=>x.join(' ')).sort());
    for(const [k,ws] of enumerate(rows[1]).entries())assert.equal(rows[1].rankWords(ws),BigInt(k));
   }else for(const ws of expected){distinct.add(ws.join(' '));characters.add(ws[1]);}
  }
  for(const w of g.cues){assert.ok(!roots.has(w));roots.add(w);}
 }
 assert.equal(distinct.size,128);assert.equal(characters.size,10);assert.equal(roots.size,32);
 const bad=structuredClone(CAPTIONS);bad.groups[1].cues[1]=bad.groups[0].cues[1];assert.throws(()=>validateCaptions(bad));
});
test('exact shifted capacity and unchanged tails for both opening strategies and balance policies',()=>{
 for(const balance of BALANCE)for(const policy of ['strict','broad'])for(const mode of OPENINGS){
  const built=audit(graph,lex,policy,balance,mode),{resource,prior}=built;
  const a=counts(resource,48),b=counts(prior,49);
  assert.deepEqual(a,b.slice(1).map((n,w)=>n+(mode==='mixed'?b[w]:0n)));
  assert.deepEqual(resource.sentences.filter(s=>!s.id.startsWith('opening-')),prior.sentences.filter(s=>!s.id.startsWith('opening-')));
  assert.deepEqual(resource.stories[0].states.slice(1),prior.stories[0].states.slice(1));
  if(balance==='proportional')assert.ok(built.byBranch.every(b=>b.every((n,w)=>n===built.byBranch[0][w])));
  assert.equal(a[4],128n*0n+built.branches.reduce((n,s)=>n+16n*s.radices[0],0n));
  const trace=traceFor(resource),byId=new Map(resource.sentences.map(s=>[s.id,s.graph]));
  for(const [i,branch] of built.branches.entries()){
   const opening=compileCountedGrammar('open',byId.get('opening-'+i)).rows;
   const local=compileCountedGrammar('local',byId.get(branch.tailId??resource.stories[0].states[i+1].edges[0].grammar)).rows[0].unrankWords(0n);
   for(const row of opening)for(const ws of enumerate(row)){
    const text=sentence(ws)+' '+sentence(local);
    assert.equal(inspect(text,built,mode,trace).setting,branch.setting);
    assert.equal(inspect(text,built,mode,trace).openingWords,row.words);
    assert.equal(trace(sentence(ws)),null);
   }
  }
 }
});
