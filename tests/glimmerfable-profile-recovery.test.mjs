import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {publicRecord,decodeExplicit,classifyDecode,crossDecode} from '../experiments/mnemonic/glimmerfable-profile-recovery.mjs';

const A='a'.repeat(64),B='b'.repeat(64),C='c'.repeat(64);
const text='Carlos ran.';
const payload='12'.repeat(32),other='34'.repeat(32);
const some=value=>({tag:'some',value});
const none={tag:'none'};
const decoder=(id,value,seen=[])=>({id,run(name,args){
 seen.push([name,args]);return {value};
}});

test('explicit full genome identity routes to exactly one decoder',()=>{
 const a=[],b=[];
 const models=new Map([[A,decoder(A,some(payload),a)],[B,decoder(B,some(other),b)]]);
 assert.equal(decodeExplicit(publicRecord(A,32,text),models),payload);
 assert.deepEqual(a,[['decode',[text]]]);assert.deepEqual(b,[]);
 assert.throws(()=>decodeExplicit(publicRecord(C,32,text),models),/Unknown/);
 assert.deepEqual(b,[]);
});
test('invalid record, rejected result, and wrong width fail closed',()=>{
 const models=new Map([[A,decoder(A,none)],[B,decoder(B,some('12'.repeat(33)))]]);
 assert.equal(decodeExplicit(publicRecord(A,32,text),models),null);
 assert.throws(()=>decodeExplicit(publicRecord(B,32,text),models),/Decoded width/);
 assert.throws(()=>publicRecord(A.slice(0,8),32,text));
 assert.throws(()=>publicRecord(A,31,text));
 assert.throws(()=>publicRecord(A,32,'not canonical'));
 assert.throws(()=>decodeExplicit({...publicRecord(A,32,text),extra:1},models));
});
test('classify foreign acceptance without hiding different payloads or widths',()=>{
 assert.equal(classifyDecode(none,payload),'rejected');
 assert.equal(classifyDecode(some(payload),payload),'same-payload');
 assert.equal(classifyDecode(some(other),payload),'different-payload');
 assert.equal(classifyDecode(some('12'.repeat(256)),payload),'different-payload');
 assert.throws(()=>classifyDecode(some('bad'),payload));
 const models=new Map([[A,decoder(A,some(payload))],[B,decoder(B,some(other))],[C,decoder(C,none)]]);
 const digest=x=>createHash('sha256').update(Buffer.from(x,'hex')).digest('hex');
 assert.deepEqual(crossDecode(text,payload,models),[
  {genomeId:A,outcome:'same-payload',decodedBytes:32,decodedSha256:digest(payload)},
  {genomeId:B,outcome:'different-payload',decodedBytes:32,decodedSha256:digest(other)},
  {genomeId:C,outcome:'rejected',decodedBytes:null,decodedSha256:null}]);
});
test('decoder exceptions are failures, not rejections or fallback triggers',()=>{
 const seen=[];
 const models=new Map([[A,{id:A,run(){throw Error('fixture failure')}}],[B,decoder(B,some(payload),seen)]]);
 assert.throws(()=>decodeExplicit(publicRecord(A,32,text),models),/fixture failure/);
 assert.deepEqual(seen,[]);
 assert.throws(()=>crossDecode(text,payload,models),/fixture failure/);
});
