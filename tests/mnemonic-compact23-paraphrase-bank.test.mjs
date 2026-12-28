import test from 'node:test';
import assert from 'node:assert/strict';
import {buildParaphraseBank} from '../experiments/mnemonic/compact23-paraphrase-bank.mjs';
function mocks(){
 return Object.fromEntries(['compact23','control24'].map((codec,k)=>{
  const map=new Map();
  return [codec,{encode(x){
   // Unique alphabetic token strings for each synthetic fixture and codec.
   const token=x.replace(/[0-9a-f]/g,c=>String.fromCharCode(97+Number.parseInt(c,16)))+(k?'b':'a');
   const n=k?24:23,ws=Array.from({length:n},(_,j)=>token+String.fromCharCode(97+j));
   const text=ws.slice(0,3).join(' ')+'. '+ws.slice(3).join(' ')+'.';
   map.set(text,x);return text;
  },decode(t){return {tag:'some',value:map.get(t)};}}];
 }));
}
test('paired deterministic public fixtures keep whole stories and clauses disjoint',()=>{
 const a=buildParaphraseBank(mocks()),b=buildParaphraseBank(mocks());
 assert.deepEqual(a,b);assert.equal(a.groups.length,32);
 assert.equal(a.sampling.screen.accepted,8);assert.equal(a.sampling.holdout.accepted,24);
 const texts=a.groups.flatMap(g=>g.stories.flatMap(s=>[s.story,s.clause]));
 assert.equal(new Set(texts).size,128);
 assert.equal(new Set(a.groups.map(g=>g.groupId)).size,32);
 assert.ok(a.groups.every(g=>g.stories.length===2&&g.stories.every(s=>!('payload' in s))));
});
test('bad roundtrip is a hard error',()=>{
 const c=mocks();c.compact23.decode=()=>({tag:'none'});
 assert.throws(()=>buildParaphraseBank(c));
});
