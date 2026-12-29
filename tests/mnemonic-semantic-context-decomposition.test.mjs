import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fixtures,PANELS,compactScore,decompose,summarizeRows} from '../experiments/mnemonic/semantic-context-decomposition.mjs';
import {fixtures as fullFixtures,PANELS as FULL_PANELS} from '../experiments/mnemonic/full-pool-transfer.mjs';
const score=(v,u=0)=>compactScore({semanticDistinctiveness:v,semanticTokenCoverage:1,completeSlotCoverage:1,alternativeCoverage:1,meanNearestSimilarity:0,highSimilarityFraction:0,fixedSlotFraction:0,unparsedFraction:u});
test('two-path attribution reconstructs native delta and separates grammar-only effects',()=>{
 const d=decompose({rr:score(.2),rc:score(.3),cr:score(.4),cc:score(.6)});
 assert.ok(Math.abs(d.textEffect-.25)<1e-12);assert.ok(Math.abs(d.grammarEffect-.15)<1e-12);assert.ok(Math.abs(d.interaction-.1)<1e-12);
 const r={rr:score(.3),cr:score(.3),rc:score(.4),cc:score(.4),sameText:true,coherenceReference:.5,coherenceCandidate:.5};
 assert.equal(summarizeRows([r]).textEffect,0);assert.ok(Math.abs(summarizeRows([r]).grammarEffect-.1)<1e-12);
});
test('invalid cross-grammar texts are explicitly excluded only from attribution',()=>{
 const r={rr:score(.2),rc:score(.1,.2),cr:score(.3),cc:score(.4),sameText:false,coherenceReference:.5,coherenceCandidate:.6};
 const x=summarizeRows([r]);assert.equal(x.commonSupport,0);assert.equal(x.textEffect,null);assert.equal(x.grammarEffect,null);assert.equal(x.nativeDelta,.2);assert.equal(x.referenceTextRejectedByCandidate,1);
 assert.throws(()=>decompose({...r,rr:score(.2,.1)}));
});
test('new fixture domains do not overlap',()=>{
 const hash=x=>createHash('sha256').update(x).digest('hex'),old=new Set(FULL_PANELS.flatMap(p=>fullFixtures(p,hash))),fresh=PANELS.flatMap(p=>fixtures(p,hash));
 assert.equal(fresh.length,64);assert.equal(new Set(fresh).size,64);assert.ok(fresh.every(x=>!old.has(x)));
});
