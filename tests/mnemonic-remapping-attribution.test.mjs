import test from 'node:test';
import assert from 'node:assert/strict';
import {probeRemapping} from '../experiments/mnemonic/remapping-attribution.mjs';
const payload='ab'.repeat(32);
function fake(tag,word){
 const actual=x=>({tag:'some',value:x});
 const rank=BigInt('0x'+tag+payload);
 return {run(name,args){
  let value;
  if(name==='checksum')value=tag;
  else if(name==='wordsFor')value=23n;
  else if(name==='mapRank')value=args[1];
  else if(name==='mixUnrank')value=actual(word+' '+(args[1]===BigInt('0x00000000'+payload)?'cat.':'dog.'));
  else if(name==='encode')value=actual(word+' '+(rank===BigInt('0x00000000'+payload)?'cat.':'dog.'));
  else if(name==='decode'){assert.equal(args[0],word+' '+(tag==='00000000'?'cat.':'dog.'));value=actual(payload);}
  else throw Error(name);
  return {value};
 }};
}
test('crossed factors isolate grammar and checksum without exporting text',()=>{
 const a=fake('00000000','A'),b=fake('00000001','B'),r=probeRemapping(a,b,payload);
 assert.equal(r.checksumChanged,true);assert.equal(r.checksumOnly.normalizedDistance,.5);assert.equal(r.grammarOnly.normalizedDistance,.5);assert.equal(r.both.normalizedDistance,1);
 assert.equal(r.checksumGivenGrammar.normalizedDistance,.5);assert.equal(r.grammarGivenChecksum.normalizedDistance,.5);
 const same=probeRemapping(a,a,payload);assert.equal(same.checksumChanged,false);assert.ok(same.both.exact);
 assert.throws(()=>probeRemapping(a,b,'ab'));
});
