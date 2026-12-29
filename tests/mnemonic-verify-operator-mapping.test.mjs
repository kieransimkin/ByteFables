import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyOperatorMapping} from '../experiments/mnemonic/verify-operator-mapping.mjs';
import {mappingObservations,mappingFitness} from '../experiments/mnemonic/mapping-fitness.mjs';
const fixtures=['00'.repeat(32),'01'.repeat(33)];
const reference=[Array(23).fill('a').join(' '),Array(24).fill('b').join(' ')];
const candidate=[reference[0].replace('a','c'),reference[1]];
test('verify mapping counts, indexes, word ceilings and arithmetic',()=>{
 const m=mappingObservations(fixtures,reference,candidate);
 assert.deepEqual(verifyOperatorMapping(m,1),mappingFitness(m));
 for(const mutate of [
  x=>{x.observations[0].index=1;},
  x=>{x.observations[0].normalizedDistance=.5;},
  x=>{x.observations[0].exact=true;},
  x=>{x.byWidth[32].meanNormalizedDistance=.5;},
  x=>{x.observations[1].candidateTokens=25;},
  x=>{x.observations.pop();}
 ]){const changed=structuredClone(m);mutate(changed);assert.throws(()=>verifyOperatorMapping(changed,1));}
});
