import test from 'node:test';
import assert from 'node:assert/strict';
import {choose,lockChoices,evaluate,ARMS} from '../experiments/mnemonic/shared-rank-selection.mjs';
const ref='f'.repeat(64),a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64),sha='0'.repeat(64);
const dev=[{id:a,localGain:.3,native:[.1,.1],shared:[.2,-.1]},{id:b,localGain:.1,native:[.4,-.1],shared:[.05,.05]},{id:c,localGain:.2,native:[-.1,.4],shared:[.2,.01]}];
test('maximin protects both widths and retains on nonpositive best',()=>{
 const s=choose(1,dev,ref);assert.deepEqual(Object.keys(s),ARMS);assert.equal(s.local,a);assert.equal(s['native-maximin'],a);assert.equal(s['shared-maximin'],b);assert.equal(s['shared-retain'],b);
 const bad=dev.map(r=>({...r,shared:[0,-.1]}));assert.equal(choose(1,bad,ref)['shared-retain'],ref);
});
test('tie-breaking is deterministic and rejects assessment leakage',()=>{
 assert.deepEqual(choose(1,dev,ref),choose(1,[...dev].reverse(),ref));
 assert.throws(()=>choose(1,[{...dev[0],assessment:[1,1]}],ref));assert.throws(()=>choose(1,[dev[0],dev[0]],ref));
});
const rows=dev.map((r,i)=>({seed:1,id:r.id,localGain:r.localGain,byPanel:{development:Object.fromEntries([32,33].map((w,j)=>[w,{nativeMean:r.native[j],sharedMean:r.shared[j]}])),assessment:{32:{nativeMean:i/10,nativeDistance:.1},33:{nativeMean:-i/10,nativeDistance:.2}}}}));
test('assessment changes do not alter lock; tampering with development fails',()=>{
 const lock=lockChoices(rows,[1],ref,sha),changed=structuredClone(rows);changed[1].byPanel.assessment[32].nativeMean=-.7;
 assert.deepEqual(lock,lockChoices(changed,[1],ref,sha));
 assert.equal(evaluate(rows,lock).byArm['shared-maximin'].byWidth[32].nativeAssessment,.1);
 assert.equal(evaluate(changed,lock).byArm['shared-maximin'].byWidth[32].nativeAssessment,-.7);
 changed[1].byPanel.development[32].sharedMean=-.8;assert.throws(()=>evaluate(changed,lock));
});
