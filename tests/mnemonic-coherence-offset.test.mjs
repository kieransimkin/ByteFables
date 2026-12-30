import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {ARMS,features,fit,corrected,evaluate} from '../experiments/mnemonic/glimmerfable-coherence-offset.mjs';
import {perturb} from '../experiments/mnemonic/glimmerfable-word-order-probe.mjs';
const dataset=JSON.parse(readFileSync(new URL('../experiments/mnemonic/quality-labels-v0.json',import.meta.url)));
test('symmetric control is invariant and directional contrast changes sign',()=>{
 const {forward,reverse}=perturb('Penguins applauded carefully.');
 const a=features(forward,'symmetric'),b=features(reverse,'symmetric');
 assert.deepEqual(a,b);
 const x=features(forward,'directional'),y=features(reverse,'directional');
 assert.deepEqual(x.slice(0,a.length),a);assert.deepEqual(y.slice(0,a.length),a);
 assert.ok(x.slice(a.length).some(v=>v!==0));
 for(let i=a.length;i<x.length;i++)assert.ok(x[i]+y[i]===0);
});
test('correction learns from training labels without modifying the frozen prediction',()=>{
 const base=()=>.5,rows=[{text:'Penguins applauded carefully.',ratings:{coherent:4}},
 {text:'Carefully applauded penguins.',ratings:{coherent:0}}];
 const w=fit(rows,base,'directional');
 assert.ok(corrected(base,w,rows[0].text,'directional')>corrected(base,w,rows[1].text,'directional'));
 assert.equal(corrected(base,undefined,rows[0].text,'frozen'),.5);
 const sym=fit(rows,base,'symmetric');
 assert.equal(corrected(base,sym,rows[0].text,'symmetric'),corrected(base,sym,rows[1].text,'symmetric'));
});
test('complete grouped comparison preserves denominator and frozen controls',()=>{
 const d=evaluate(dataset);
 assert.equal(d.folds.length,14);assert.equal(d.original.groups,5);assert.equal(d.cyclic.groups,13);
 assert.equal(d.otherHeadsChanged,false);assert.equal(d.selectedModel,null);
 for(const f of d.folds){
  for(const r of f.rows){
   for(const a of ARMS)assert.ok(r.predictions[a]>=0&&r.predictions[a]<=1);
   for(const a of ['frozen','bias','symmetric'])assert.ok(Math.abs(r.predictions[a]-r.reversed[a])<=1e-12);
  }
 }
 for(const s of [d.original,d.cyclic]){
  for(const a of ARMS){
   const r=s.byArm[a].reversal;
   assert.equal(r.n,r.originalPreferred+r.reversePreferred+r.ties);
   assert.ok(Number.isFinite(s.byArm[a].macroMae));
  }
 }
});
