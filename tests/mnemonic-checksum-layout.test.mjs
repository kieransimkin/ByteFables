import test from 'node:test';
import assert from 'node:assert/strict';
import {probeRankLayout} from '../experiments/mnemonic/checksum-layout-probe.mjs';
const payload='ab'.repeat(32);
const fake=tag=>{
 const rank=BigInt('0x'+tag+payload),calls=[];
 return {calls,run(name,args){
 let value;const some=value=>({tag:'some',value});
 if(name==='checksum')value=tag;
 else if(name==='wordsFor')value=23n;
 else if(name==='mapRank'){value=args[1];calls.push(value);}
 else if(name==='unmapRank')value=some(args[1]);
 else if(name==='mixUnrank')value=some('Rank '+args[1].toString(16)+'.');
 else if(name==='mixRank')value=some(BigInt('0x'+args[1].slice(5,-1)));
 else if(name==='encode')value=some('Rank '+rank.toString(16)+'.');
 else if(name==='decode'){assert.equal(args[0],'Rank '+rank.toString(16)+'.');value=some(payload);}
 else throw Error(name);
 return {value};
 }};
};
test('both layouts use every checksum and payload bit, with native prefix and rank inverse checks',()=>{
 const b=fake('00000000'),c=fake('00000001'),r=probeRankLayout(b,c,payload);
 assert.equal(r.checksumChanged,true);
 assert.deepEqual(b.calls,[BigInt('0x00000000'+payload),BigInt('0x00000001'+payload),BigInt('0x'+payload+'00000000'),BigInt('0x'+payload+'00000001')]);
 assert.ok(r.prefix.grammarOnly.exact&&r.suffix.grammarOnly.exact);
 assert.equal(r.suffix.checksumOnly.exact,false);
 assert.throws(()=>probeRankLayout(b,c,'ab'));
});
