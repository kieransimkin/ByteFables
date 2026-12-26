import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { qualityFolds,prepareSurfaceOOF } from '../experiments/mnemonic/export-surface-oof.mjs';
const labels=JSON.parse(readFileSync(new URL('../experiments/mnemonic/quality-labels-v1.json',import.meta.url),'utf8'));
test('OOF prediction is grouped, complete and unaffected by final held-out labels',()=>{
 const folds=qualityFolds(labels);assert.equal(Object.keys(folds).length,31);
 const a=prepareSurfaceOOF(labels);
 assert.equal(a.oof.length,124);assert.equal(a.heldout.length,52);
 assert.equal(new Set(a.oof.map(r=>r.text)).size,124);
 for(const r of a.oof)assert.equal(r.fold,folds[r.group]);
 const changed={...labels,rows:labels.rows.map(r=>r.split==='holdout'?{...r,ratings:Object.fromEntries(Object.entries(r.ratings).map(([k,v])=>[k,4-v]))}:r)};
 const b=prepareSurfaceOOF(changed);
 assert.deepEqual(a.oof,b.oof);assert.deepEqual(a.model,b.model);
});
