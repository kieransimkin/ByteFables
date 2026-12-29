import test from 'node:test';
import assert from 'node:assert/strict';
import {mappingObservations} from '../experiments/mnemonic/mapping-fitness.mjs';
import {verifyReferenceMapping} from '../experiments/mnemonic/verify-panel-reference.mjs';
const payloads=['a'.repeat(64),'b'.repeat(66)];
const words=n=>Array.from({length:n},(_,i)=>'word'+i).join(' ');
test('reference mapping must have exact matches in every width',()=>{
 const texts=[words(23),words(24)];
 const mapping=mappingObservations(payloads,texts,texts);
 assert.deepEqual(verifyReferenceMapping(mapping,1),{byWidth:{32:1,33:1},worstWidth:1});
 const changed=mappingObservations(payloads,texts,[texts[0].replace('word0','other'),texts[1]]);
 assert.throws(()=>verifyReferenceMapping(changed,1));
 const forged=structuredClone(mapping);forged.observations[0].exact=false;
 assert.throws(()=>verifyReferenceMapping(forged,1));
 assert.throws(()=>verifyReferenceMapping(mapping,2));
});
