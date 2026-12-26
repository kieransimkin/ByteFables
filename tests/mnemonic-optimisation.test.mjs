import test from 'node:test';
import assert from 'node:assert/strict';
import { makeAlternatingPack } from '../experiments/mnemonic/alternating.mjs';
import { plan, rankStory, unrankStory, encodeRank, decodeRank, encodeSyntheticMnemonic, decodeSyntheticMnemonic, getPack, SIZES } from '../experiments/mnemonic/candidate.mjs';
import { lexicalAnnotations, graphDefinition } from '../experiments/mnemonic/conditional-profiles.mjs';
import { compileCountedGrammar } from '../experiments/mnemonic/counted-grammar.mjs';
import { fitClassifier, predictLabels, evaluateClassifier, family, stableFold, proposeEntries } from '../experiments/mnemonic/lexical-classifier.mjs';
import { classifySentence, paretoFrontier, runOptimisation } from '../experiments/mnemonic/optimise.mjs';
const tiny=(words)=>({start:'s',nodes:{s:{accept:false,edges:[{words,to:'e'}]},e:{accept:true,edges:[]}}});
test('alternating exact count and exhaustive bijection with both start styles',()=>{
 const p=plan(makeAlternatingPack('tiny',tiny(['cats','dogs']),tiny(['birds','fish'])),4);
 assert.equal(p.counts[1],0n);assert.equal(p.counts[2],8n);assert.equal(p.counts[3],0n);assert.equal(p.counts[4],32n);
 const stories=new Set();
 for(let r=0n;r<p.capacity;r++){const s=unrankStory(p,r);assert.equal(rankStory(p,s),r);stories.add(s);}
 assert.equal(BigInt(stories.size),p.capacity);
 assert.throws(()=>rankStory(p,'Cats. Dogs.'));
 assert.throws(()=>rankStory(p,'Cats.'));
 assert.throws(()=>makeAlternatingPack('overlap',tiny(['cats']),tiny(['cats'])),/Ambiguous/);
 for(let x=0n;x<p.target;x++)assert.equal(decodeRank(p,encodeRank(p,x)),x);
});
test('registered alternating profile roundtrips all sizes and equal sentence counts',()=>{
 const id='alternating-conditional-en-gb',a=compileCountedGrammar('a',graphDefinition('absurd-conditional-en-gb')),d=compileCountedGrammar('d',graphDefinition('diligent-conditional-en-gb'));
 for(const size of SIZES){
  const data=Uint8Array.from({length:size},(_,i)=>i%256),encoded=encodeSyntheticMnemonic(data,id);
  assert.deepEqual(decodeSyntheticMnemonic(encoded),data);
  const styles=encoded.split('\n')[1].slice(0,-1).toLowerCase().split('. ').map(s=>classifySentence(s.split(' '),a,d));
  assert.equal(styles.length%2,0);assert.ok(styles.length>=2);
  assert.ok(styles.every((s,i)=>i===0||s!==styles[i-1]));
  assert.equal(styles.filter(s=>s==='absurd').length,styles.length/2);
  const p=plan(getPack(id),size*8+32);assert.ok(p.capacity-p.counts[p.maxWords]<p.target);
 }
});
test('offline learned labels reproducible, family-grouped and review-only',()=>{
 const rows=lexicalAnnotations(),m=fitClassifier(rows);
 assert.deepEqual(predictLabels(m,'nouns','carpenters'),predictLabels(fitClassifier(rows),'nouns','carpenters'));
 assert.equal(family('berries'),'berry');assert.equal(stableFold('berries'),stableFold('berry'));
 assert.ok(evaluateClassifier(rows).every(r=>r.top1<=r.top3&&r.top3<=r.n));
 assert.equal(evaluateClassifier(rows).reduce((n,r)=>n+r.n,0),rows.length);
 const proposals=proposeEntries(rows,'nouns',['carpenters','berry'],m);
 assert.equal(proposals[0].status,'seed');assert.equal(proposals[1].status,'needs-review');
 assert.equal(predictLabels(m,'unknown','word').length,0);
 assert.throws(()=>fitClassifier([rows[0],rows[0]]),/Duplicate/);
});
test('Pareto search does not discard ties or tradeoffs and is reproducible',()=>{
 assert.deepEqual(paretoFrontier([{id:'a',x:1,y:3},{id:'b',x:3,y:1},{id:'c',x:4,y:4},{id:'d',x:1,y:3}],['x','y']).map(r=>r.id),['a','b','d']);
 const r=runOptimisation(64,3,123),s=runOptimisation(64,3,123);
 assert.deepEqual(r,s);assert.equal(r.rows.length,20);
 assert.ok(r.rows.filter(r=>r.mode==='alternating').every(r=>r.balanceError===0&&r.absurdShare===0.5));
});
