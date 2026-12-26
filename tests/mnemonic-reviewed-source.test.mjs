import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceReview,reviewedAbsurdVocabulary,reviewedDiligentVocabulary } from '../experiments/mnemonic/reviewed-source.mjs';
import { makeReviewedSourceSeed } from '../experiments/mnemonic/functional-founders.mjs';
import { qualifyLanguage,referenceStoryAccepted } from '../experiments/mnemonic/grammar-language-policy.mjs';
import { validateCandidate } from '../experiments/mnemonic/functional-genome.mjs';
import { verifyConstruction } from '../experiments/mnemonic/functional-certificate.mjs';
test('editorial review manifest preserves distinct role-scoped choices',()=>{
 const r=sourceReview(),v=reviewedAbsurdVocabulary();
 assert.ok(v.actors.includes('cars'));assert.ok(v.objects.includes('students'));assert.ok(v.modifiers.includes('crimson'));
 assert.ok(!v.modifiers.includes('two'));assert.ok(!v.verbs.includes('did'));
 assert.equal(new Set(Object.values(v).flat()).size,Object.values(v).flat().length);
 assert.ok(r.decisions.some(d=>d.decision==='reject'));
 const d=reviewedDiligentVocabulary().groups.flatMap(g=>g.actors);
 assert.equal(new Set(d).size,d.length);
});
test('reviewed experimental founders qualify and recover every fixture',()=>{
 for(const cfg of [{},{triplesOnly:true},{mode:'diligent'}]){
  const g=makeReviewedSourceSeed(cfg),result=validateCandidate(g,{samples:1,validateStory:referenceStoryAccepted});
  assert.equal(result.status,'tested',JSON.stringify(result));assert.equal(qualifyLanguage(g).status,'reference-qualified');
  assert.equal(verifyConstruction(g).status,'construction-verified');
 }
});
