import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceAnnotations } from '../experiments/mnemonic/source-annotations.mjs';
test('expanded source labels retain original evidence and add explicit dense role tags',()=>{
 const a=sourceAnnotations({expanded:false}),b=sourceAnnotations();
 assert.ok(b.length>a.length);
 const byKey=new Map(b.map(r=>[r.role+':'+r.word,r]));
 assert.equal(byKey.size,b.length);
 for(const row of a)for(const tag of row.tags)assert.ok(byKey.get(row.role+':'+row.word).tags.includes(tag));
 assert.ok(b.some(r=>r.sources.includes('dense-absurd-v0')));
 assert.ok(b.some(r=>r.sources.includes('dense-diligent-v0')));
 assert.deepEqual(b,sourceAnnotations());
});
