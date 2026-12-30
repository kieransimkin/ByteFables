import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {modelJSON,modelSHA256,MODEL_HASH_ENCODING} from '../experiments/mnemonic/model-evidence-json.mjs';
import {canonicalJSON} from '../experiments/mnemonic/functional-ir.mjs';

test('floating-point model weights have deterministic sorted-key evidence hashes',()=>{
 const a={weights:{coherent:[.125,-.75,1e-8]},training:{epochs:600,l2:.015}};
 const b={training:{l2:.015,epochs:600},weights:{coherent:[.125,-.75,1e-8]}};
 const expected='{"training":{"epochs":600,"l2":0.015},"weights":{"coherent":[0.125,-0.75,1e-8]}}';
 assert.equal(MODEL_HASH_ENCODING,'BFL-finite-model-json/1');
 assert.equal(modelJSON(a),expected);
 assert.equal(modelJSON(b),expected);
 assert.equal(modelSHA256(a),createHash('sha256').update(expected).digest('hex'));
 assert.equal(modelSHA256(a),modelSHA256(b));
 b.weights.coherent[0]=.126;
 assert.notEqual(modelSHA256(a),modelSHA256(b));
});
test('nonfinite and unsupported data fail closed',()=>{
 for(const x of [NaN,Infinity,-Infinity,undefined,1n,new Date(0),[,,1],JSON.parse('{"__proto__":1}')]){
  assert.throws(()=>modelJSON(x),TypeError);
 }
 assert.throws(()=>modelJSON({nested:[NaN]}),/Nonfinite/);
});
test('the integer-only genome contract is unchanged',()=>{
 assert.throws(()=>canonicalJSON({weight:.125}),/integer numbers/);
 assert.equal(canonicalJSON({b:2,a:1}),'{"a":1,"b":2}');
});
