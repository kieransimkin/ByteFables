import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { compile, plan, rankStory, unrankStory, encodeRank, decodeRank, getPack, PACK_IDS, SIZES, encodeSyntheticMnemonic, decodeSyntheticMnemonic } from '../experiments/mnemonic/candidate.mjs';

test('exact enumeration exhausts a small grammar and rejects overlap',()=>{
 const p=plan(compile('tiny',{a:['cats','dogs'],b:['ran','slept']},['@a @b','@a @b again']),6);
 const unique=new Set();for(let r=0n;r<p.capacity;r++){const s=unrankStory(p,r);assert.equal(rankStory(p,s),r);unique.add(s);}
 assert.equal(BigInt(unique.size),p.capacity);
 assert.throws(()=>compile('bad',{a:['cats','dogs']},['@a ran','cats ran']),/Ambiguous/);
 for(let x=0n;x<p.target;x++)assert.equal(decodeRank(p,encodeRank(p,x)),x);
});
test('both packs preserve all four sizes, including leading zeros, all ones, and synthetic pseudorandom fixtures',()=>{
 for(const id of PACK_IDS)for(const size of SIZES){
  const p=plan(getPack(id),size*8+32);
  assert.ok(p.capacity>=p.target);assert.ok(p.capacity-p.counts[p.maxWords]<p.target);
  for(let trial=0;trial<12;trial++){
   const data=Uint8Array.from({length:size},(_,i)=>trial===0?0:trial===1?255:createHash('sha256').update(`${id}:${size}:${trial}:${i}`).digest()[0]);
   const text=encodeSyntheticMnemonic(data,id);
   assert.deepEqual(decodeSyntheticMnemonic(text),data);
   assert.equal(encodeSyntheticMnemonic(data,id),text);
   assert.ok(text.split('\n')[1].split(' ').length<=p.maxWords);
   assert.throws(()=>decodeSyntheticMnemonic(text+'\n'));
  }
 }
});
test('strict parsing, unused ranks, and checksum validation',()=>{
 const id='pilot-en-gb',size=32,p=plan(getPack(id),size*8+32);
 const text=encodeSyntheticMnemonic(new Uint8Array(size),id);
 assert.throws(()=>decodeSyntheticMnemonic(text.replace('BFM0','BFM1')));
 assert.throws(()=>decodeSyntheticMnemonic(text.replace('\n','\n ')));
 assert.throws(()=>decodeSyntheticMnemonic(text.slice(0,-1)));
 const zeroFrame='BFM0:'+id+':32\n'+encodeRank(p,0n);
 assert.throws(()=>decodeSyntheticMnemonic(zeroFrame),/Checksum mismatch/);
 const gap=Array.from({length:100},(_,i)=>BigInt(i)).find(r=>{const x=(r*p.target+p.capacity-1n)/p.capacity;return x*p.capacity/p.target!==r});
 if(gap!==undefined)assert.throws(()=>decodeRank(p,unrankStory(p,gap)),/Unused/);
});
