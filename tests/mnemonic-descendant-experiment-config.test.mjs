import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {descendantConfig,verifyDescendantFixtureDisjointness} from '../experiments/mnemonic/descendant-experiment-config.mjs';
test('replication changes only the predeclared seed set',()=>{
 const a=descendantConfig(),b=descendantConfig('replication');
 assert.deepEqual(a.seeds,[0x4d463b01,0x4d463b02,0x4d463b03,0x4d463b04]);
 assert.deepEqual(b.seeds,Array.from({length:8},(_,i)=>0x4d463c01+i));
 assert.deepEqual({...b,seeds:a.seeds},a);
 assert.equal(verifyDescendantFixtureDisjointness(x=>createHash('sha256').update(x).digest('hex')),2304);
 b.seeds[0]=0;assert.equal(descendantConfig('replication').seeds[0],0x4d463c01);
 assert.throws(()=>descendantConfig('unknown'));
});
