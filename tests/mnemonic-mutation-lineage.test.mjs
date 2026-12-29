import test from 'node:test';
import assert from 'node:assert/strict';
import {mutationLineage} from '../experiments/mnemonic/mutation-lineage.mjs';
const mapping=d=>({byWidth:{32:{meanNormalizedDistance:d},33:{meanNormalizedDistance:d}}});
const attempt=(id,parent,operator,status='qualified')=>({id,parent,operator,status});
const report={source:{suffixId:'base'},runs:[{seed:1,selectionEvaluations:[{id:'r',status:'qualified',selectionMapping:mapping(.2)},{id:'p',status:'qualified',selectionMapping:mapping(.9)},{id:'m',status:'qualified',selectionMapping:mapping(.8)}],arms:[{arm:'a',attempts:[attempt('r','base','rotation'),attempt('p','base','pruning'),attempt('m','r','pruning'),attempt('r','base','rotation','duplicate')],finalists:[{id:'r',mapping:mapping(.2)},{id:'m',mapping:mapping(.8)}]},{arm:'b',attempts:[attempt('r','base','rotation'),attempt('p','base','pruning')],finalists:[{id:'r',mapping:mapping(.2)},{id:'p',mapping:mapping(.9)}]}]}]};
test('deduplicate shared seed-genomes but retain finalist slots and mixed ancestry',()=>{
 const d=mutationLineage(report);assert.equal(d.selection.uniqueSeedGenomes,3);assert.equal(d.holdout.uniqueSeedGenomes,3);assert.equal(d.holdout.byCategory['rotation-only'].count,1);assert.equal(d.holdout.byCategory.mixed.count,1);assert.equal(d.holdout.byCategory['pruning-only'].meanDistanceByWidth[32],.9);assert.equal(d.byArm.a.counts['rotation-only'],1);assert.equal(d.byArm.b.slots,2);
});
test('conflicting paths are ambiguous, not arbitrarily assigned',()=>{
 const r=structuredClone(report);r.runs[0].arms[1].attempts[0].operator='pruning';
 const d=mutationLineage(r);assert.equal(d.holdout.byCategory.ambiguous.count,1);assert.equal(d.holdout.byCategory['rotation-only'].meanDistanceByWidth[32],null);
});
test('reject unknown parents and inconsistent shared observations',()=>{
 const r=structuredClone(report);r.runs[0].arms[0].attempts[0].parent='missing';assert.throws(()=>mutationLineage(r));
 const s=structuredClone(report);s.runs[0].arms[1].finalists[0].mapping=mapping(.3);assert.throws(()=>mutationLineage(s));
});
