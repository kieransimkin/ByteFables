import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {SUBJECTS} from '../experiments/mnemonic/glimmerfable-density-first.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {branchCounts,sumCounts,inspectStory,POLICIES,makeResources} from '../experiments/mnemonic/glimmerfable-local-scene-density.mjs';
import {quotaGraph,balanceResources,positionCoverage,MODES,STRATEGIES} from '../experiments/mnemonic/glimmerfable-balanced-scene-density.mjs';
const graph={start:'root',nodes:{
 root:{accept:false,edges:[{words:['alpha','beta','gamma'],to:'a'},{words:['delta','echo'],to:'b'}]},
 a:{accept:false,edges:[{words:['ran','sang'],to:'end'},{words:['met'],to:'required'}]},
 b:{accept:false,edges:[{words:['jumped'],to:'end'}]},
 required:{accept:false,edges:[{words:['ben','carlos','snail'],to:'terminal'}]},
 end:{accept:true,edges:[{words:['slowly','fast'],to:'terminal'}]},terminal:{accept:true,edges:[]}
}};
test('all small two-width quota combinations preserve exactly the original rank prefixes',()=>{
 const original=compileCountedGrammar('original',graph).rows;
 for(let a=0n;a<=original[0].capacity;a++)for(let b=0n;b<=original[1].capacity;b++){
  if(a+b===0n)continue;
  const quotas=[a,b],rows=compileCountedGrammar('cut',quotaGraph(graph,quotas)).rows;
  for(const [i,source] of original.entries()){
   const dest=rows.find(r=>r.words===source.words);
   assert.equal(dest?.capacity??0n,quotas[i]);
   for(let rank=0n;rank<source.capacity;rank++){
    const tokens=source.unrankWords(rank);
    assert.equal(dest?.rankWords(tokens)??null,rank<quotas[i]?rank:null);
    if(rank<quotas[i])assert.deepEqual(dest.unrankWords(rank),tokens);
   }
  }
 }
 assert.throws(()=>quotaGraph(graph,[0n,0n]));
 assert.throws(()=>quotaGraph(graph,[original[0].capacity+1n,1n]));
});
test('large symbolic products need no phrase enumeration',()=>{
 const words=(prefix,n)=>Array.from({length:n},(_,i)=>prefix+String.fromCharCode(97+(i/676|0),97+(i/26|0)%26,97+i%26));
 const g={start:'r',nodes:{r:{accept:false,edges:[{words:words('a',1024),to:'v'}]},v:{accept:false,edges:[{words:words('b',1024),to:'e'}]},e:{accept:true,edges:[{words:words('c',1024),to:'t'}]},t:{accept:true,edges:[]}}};
 const q=[123456n,987654321n],original=compileCountedGrammar('source',g).rows,cut=compileCountedGrammar('cut',quotaGraph(g,q)).rows;
 for(let i=0;i<2;i++){
  assert.equal(cut[i].capacity,q[i]);
  assert.deepEqual(cut[i].unrankWords(q[i]-1n),original[i].unrankWords(q[i]-1n));
  assert.equal(cut[i].rankWords(original[i].unrankWords(q[i])),null);
 }
});
test('eight unequal scene languages are equalised without changing the global tail',()=>{
 const groups=SUBJECTS.groups,all=groups.flatMap(g=>[g.cue,g.subjects[0]]);
 const g={start:'r',nodes:{r:{accept:false,edges:[{words:all,to:'v'}]},v:{accept:false,edges:[{words:['danced','sang'],to:'e'}]},e:{accept:true,edges:[{words:['softly'],to:'t'}]},t:{accept:true,edges:[]}}};
 const lex={groups:groups.map((s,i)=>({setting:s.setting,strict:i<2?[s.cue]:[s.cue,s.subjects[0]],broad:i===1?[s.cue]:[s.cue,s.subjects[0]]}))};
 for(const mode of MODES)for(const policy of POLICIES)for(const strategy of STRATEGIES){
  const original=makeResources(g,lex,policy,mode);
  const built=balanceResources(g,lex,policy,mode,strategy);
  assert.deepEqual(built.quotas,[2n,2n]);
  assert.ok(built.branches.some(b=>b.originalRadices[0]>2n));
  const branch=branchCounts(built.branches.map(b=>b.radices),built.globalRadices,24);
  assert.ok(branch.every(b=>b.every((n,w)=>n===branch[0][w])));
  assert.deepEqual(counts(built.resource,24),sumCounts(branch));
  assert.equal(sumCounts(branch)[3],mode==='local'?128n:0n);
  if(mode==='local-first'){
   const expected=policy==='strict'?28n:30n;
   assert.deepEqual(built.globalRadices,[expected,expected]);
   const id=original.resource.stories[0].states.at(-1).edges[0].grammar;
   assert.deepEqual(built.resource.sentences.find(s=>s.id===id),original.resource.sentences.find(s=>s.id===id));
  }
  const trace=traceFor(built.resource);
  const sentences=new Map(built.resource.sentences.map(s=>[s.id,s.graph]));
  for(const [i,b] of built.branches.entries()){
   const open=compileCountedGrammar('open',sentences.get('opening-'+i)).rows[0].unrankWords(0n);
   const local=compileCountedGrammar('local',sentences.get(b.tailId)).rows[0].unrankWords(0n);
   const format=ws=>ws[0][0].toUpperCase()+ws[0].slice(1)+' '+ws.slice(1).join(' ')+'.';
   const text=format(open)+' '+format(local);
   assert.equal(inspectStory(text,built,mode,trace).setting,b.setting);
  }
 }
});

test('proportional quotas retain exact subsets and cumulative allocation at every prefix',()=>{
 const original=compileCountedGrammar('original',graph).rows;
 const countPrefixes=(strings,prefix)=>strings.filter(ws=>prefix.every((w,i)=>ws[i]===w));
 function check(source,selected,prefix=[]){
  if(prefix.length===source[0].length)return;
  const next=[...new Set(source.map(ws=>ws[prefix.length]))];let cumulative=0n,seen=0n;
  for(const word of next){
   const p=[...prefix,word],a=countPrefixes(source,p),b=countPrefixes(selected,p);
   const old=cumulative;cumulative+=BigInt(a.length);
   const quota=BigInt(selected.length),total=BigInt(source.length);
   assert.equal(BigInt(b.length),cumulative*quota/total-old*quota/total);
   seen+=BigInt(b.length);
   if(b.length)check(a,b,p);
  }
  assert.equal(seen,BigInt(selected.length));
 }
 const all=original.map(r=>Array.from({length:Number(r.capacity)},(_,i)=>r.unrankWords(BigInt(i))));
 for(let a=0n;a<=original[0].capacity;a++)for(let b=0n;b<=original[1].capacity;b++){
  if(a+b===0n)continue;
  const q=[a,b],out=quotaGraph(graph,q,'proportional'),rows=compileCountedGrammar('cut',out).rows;
  assert.deepEqual(out,quotaGraph(graph,q,'proportional'));
  const coverage=positionCoverage(out);
  for(const [i,r] of original.entries()){
   const d=rows.find(x=>x.words===r.words);
   assert.equal(d?.capacity??0n,q[i]);
   const selected=Array.from({length:Number(q[i])},(_,j)=>d.unrankWords(BigInt(j)));
   for(const [j,ws] of selected.entries()){
    assert.notEqual(r.rankWords(ws),null);
    assert.equal(d.rankWords(ws),BigInt(j));
   }
   check(all[i],selected);
   assert.deepEqual(coverage[i].positions,Array.from({length:r.words},(_,j)=>new Set(selected.map(ws=>ws[j])).size));
   assert.equal(coverage[i].distinct,new Set(selected.flat()).size);
  }
 }
});
test('proportional allocation retains every first token in a symmetric product at fixed capacity',()=>{
 const words=(prefix,n)=>Array.from({length:n},(_,i)=>prefix+String.fromCharCode(97+(i/676|0),97+(i/26|0)%26,97+i%26));
 const g={start:'r',nodes:{r:{accept:false,edges:[{words:words('a',1024),to:'v'}]},v:{accept:false,edges:[{words:words('b',1024),to:'e'}]},e:{accept:true,edges:[{words:words('c',1024),to:'t'}]},t:{accept:true,edges:[]}}};
 const q=[123456n,987654321n],p=quotaGraph(g,q),spread=quotaGraph(g,q,'proportional');
 assert.deepEqual(compileCountedGrammar('spread',spread).rows.map(r=>r.capacity),q);
 const before=positionCoverage(p),after=positionCoverage(spread);
 assert.deepEqual(after.map(x=>x.positions[0]),[1024,1024]);
 // Repeated rounding can select similar later tokens across prefixes;
 // do not assume every positional vocabulary grows.
 assert.ok(after.every(x=>x.positions.every(n=>n>0&&n<=1024)));
 assert.ok(after[0].positions[0]>before[0].positions[0]);
 assert.ok(after[1].positions[0]>before[1].positions[0]);
 assert.throws(()=>quotaGraph(g,q,'unknown'));
});
