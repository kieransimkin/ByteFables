import test from 'node:test';
import assert from 'node:assert/strict';
import {probeNativeSuffix} from '../experiments/mnemonic/native-suffix-attribution.mjs';
const payload='ab'.repeat(32);
function fake(tag,prefix){
 const native=BigInt('0x'+payload+tag),calls=[],decodes=[];
 return {calls,decodes,run(name,args){
  const some=value=>({tag:'some',value}),text=x=>prefix+' '+x.toString(16)+'.';
  let value;
  if(name==='checksum')value=tag;
  else if(name==='wordsFor')value=23n;
  else if(name==='mapRank'){value=args[1];calls.push(value);}
  else if(name==='unmapRank')value=some(args[1]);
  else if(name==='mixUnrank')value=some(text(args[1]));
  else if(name==='mixRank')value=some(BigInt('0x'+args[1].split(' ')[1].slice(0,-1)));
  else if(name==='encode')value=some(text(native));
  else if(name==='decode'){decodes.push(args[0]);assert.equal(args[0],text(native));value=some(payload);}
  else throw Error(name);
  return {value};
 }};
}
test('native suffix frames, inverse ranks and only native decode',()=>{
 const b=fake('00000000','Base'),c=fake('00000001','Candidate'),r=probeNativeSuffix(b,c,payload);
 assert.deepEqual(b.calls,[BigInt('0x'+payload+'00000000'),BigInt('0x'+payload+'00000001')]);
 assert.deepEqual(c.calls,b.calls);assert.equal(b.decodes.length,1);assert.equal(c.decodes.length,1);
 assert.equal(r.checksumChanged,true);assert.equal(r.checksumOnly.tokenDistance,1);assert.equal(r.grammarOnly.tokenDistance,1);assert.equal(r.both.tokenDistance,2);
 assert.throws(()=>probeNativeSuffix(b,c,'ab'));
});
test('identical tag and grammar is zero in every factor',()=>{
 const b=fake('00000000','Base'),r=probeNativeSuffix(b,b,payload);
 assert.equal(r.checksumChanged,false);for(const [k,v] of Object.entries(r))if(k!=='checksumChanged')assert.equal(v.exact,true);
});
