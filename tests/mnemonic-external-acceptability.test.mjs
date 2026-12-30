import assert from 'node:assert/strict';
import test from 'node:test';
import {blobHash,parse,metrics,summarize} from '../experiments/mnemonic/glimmerfable-external-acceptability.mjs';
test('strict pinned corpus parsing, including final line without newline',()=>{
 const raw=Buffer.from('a\t1\t\tOne sentence.\nb\t0\t*\tOther sentence.');
 const expected={blob:blobHash(raw),n:2,positive:1,negative:1,groups:2};
 assert.equal(parse(raw,expected).length,2);
 assert.throws(()=>parse(Buffer.concat([raw,Buffer.from('\n')]),expected),/Corpus blob mismatch/);
 assert.throws(()=>parse(raw,{...expected,positive:2}));
});
test('binary ordering is AUROC with half-credit for ties',()=>{
 const rows=[{label:1,scores:{a:2}},{label:1,scores:{a:1}},{label:0,scores:{a:1}},{label:0,scores:{a:0}}];
 assert.equal(metrics(rows,'a').auc,.875);
 assert.equal(metrics(rows.slice(0,2),'a').auc,null);
});
test('source macro AUC excludes sources lacking both labels',()=>{
 const scores=x=>Object.fromEntries(['frozen','bias','symmetric','directional','class-direction','constant'].map(k=>[k,k==='constant'?0:x]));
 const rows=[{group:'a',label:1,scores:scores(2)},{group:'a',label:0,scores:scores(1)},{group:'b',label:0,scores:scores(3)}];
 const d=summarize(rows);
 assert.equal(d.byArm.frozen.auc,.5);
 assert.equal(d.byArm.frozen.macroWithinSourceAuc,1);
 assert.equal(d.byArm.frozen.definedSources,1);
 assert.equal(d.byArm.constant.auc,.5);
 assert.equal(d.byGroup.b.frozen.auc,null);
});
