import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { trainQuality,predictQuality } from '../experiments/mnemonic/quality-model.mjs';
import { trainPreferences,preferencePairsFromRatings } from '../experiments/mnemonic/quality-preferences.mjs';
import { validateSemanticEmbeddings,semanticFeatures,semanticCoverage } from '../experiments/mnemonic/semantic-quality-features.mjs';
import { createEvolutionSession,restoreEvolutionSession } from '../experiments/mnemonic/evolve-functional.mjs';
import { createCandidatePool } from '../experiments/mnemonic/candidate-pool.mjs';
const labels=JSON.parse(readFileSync(new URL('../experiments/mnemonic/quality-labels-v0.json',import.meta.url),'utf8'));
const vec=(i)=>Array.from({length:64},(_,j)=>i===j?127:0);
const fixture=()=>({schema:'BFL-semantic-embeddings/0',method:'wordnet-verbnet-idf-signed-random-indexing-v0',dimension:64,scale:127,provenance:{embeddedCount:4,vocabularyCount:4},vectors:{wolves:vec(0),foxes:vec(0),clerks:vec(1),penguins:vec(2)}});
test('semantic features include actual coverage, shared coordinates and contextual similarity diagnostics',()=>{
 const t=validateSemanticEmbeddings(fixture());
 assert.deepEqual(semanticCoverage(t,'Wolves foxes unknown.'),{tokens:3,covered:2});
 assert.equal(semanticFeatures(t,'Wolves foxes.')['sem:adjacentMean'],1);
 assert.equal(semanticFeatures(t,'Wolves clerks.')['sem:adjacentMean'],0);
 assert.equal(semanticFeatures(t,'Unknown.')['sem:coverage'],0);
 const invalid=fixture();invalid.vectors.wolves[0]=999;
 assert.throws(()=>validateSemanticEmbeddings(invalid),/Invalid semantic vector/);
});
test('semantic ordinal and preference training are reproducible, serializable and opt-in',()=>{
 const semantic=fixture(),a=trainQuality(labels,{semantic}),b=trainQuality(labels,{semantic});
 assert.deepEqual(a,b);assert.ok(a.model.keys.includes('sem:mean:0'));
 const p=trainPreferences(labels,preferencePairsFromRatings(labels),{semantic});
 assert.ok(p.model.keys.includes('sem:coverage'));
 assert.deepEqual(predictQuality(p.model,'Wolves chased foxes.'),predictQuality(JSON.parse(JSON.stringify(p.model)),'Wolves chased foxes.'));
 semantic.vectors.wolves[0]=0;assert.equal(p.model.semantic.vectors.wolves[0],127);
 assert.equal(trainQuality(labels).model.semantic,undefined);
});
test('parallel workers reuse a context within each batch and refresh it on later batches',async()=>{
 const qualityTraining=trainQuality(labels,{semantic:fixture()}),options={mode:'absurd',population:3,samples:0,seed:345,qualityTraining};
 const serial=createEvolutionSession(options),parallel=restoreEvolutionSession(serial.snapshot(),{qualityTraining}),pool=createCandidatePool({workers:2});
 try{
  for(let i=0;i<2;i++){assert.ok(serial.step());assert.ok(await parallel.stepParallel(pool.evaluate));assert.deepEqual(parallel.snapshot(),serial.snapshot());}
 }finally{await pool.close();}
});
