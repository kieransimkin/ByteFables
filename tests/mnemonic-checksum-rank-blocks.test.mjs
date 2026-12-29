import test from 'node:test';
import assert from 'node:assert/strict';
import {allocateRank,invertRank,probeRankAllocation,ALLOCATIONS} from '../experiments/mnemonic/checksum-rank-blocks.mjs';
test('exhaustively verify both finite rank allocations, bounds and rejected holes',()=>{
 for(let P=1n;P<=7n;P++)for(let Q=1n;Q<=5n;Q++)for(let C=P*Q;C<=P*Q+11n;C++)for(const mode of ['direct','payload-block-spread']){
  const used=new Map();
  for(let x=0n;x<P*Q;x++){
   const r=allocateRank(mode,C,P,Q,x);assert.ok(r<C&&!used.has(r));used.set(r,x);assert.equal(invertRank(mode,C,P,Q,r),x);
  }
  for(let r=0n;r<=C;r++)assert.equal(invertRank(mode,C,P,Q,r),used.get(r)??null);
  assert.equal(invertRank(mode,C,P,Q,-1n),null);
  assert.throws(()=>allocateRank(mode,C,P,Q,P*Q));
  if(C>P*Q)assert.equal(used.size,Number(P*Q));
 }
});
test('all supported widths retain entire tag block with exact bigint inverse',()=>{
 for(const size of [32n,33n,256n,264n]){
  const P=1n<<(size*8n),Q=1n<<32n,C=P*Q*2395n+19n;
  for(const mode of ['direct','payload-block-spread'])for(const p of [0n,1n,P/2n,P-1n]){
   const lo=allocateRank(mode,C,P,Q,p*Q),hi=allocateRank(mode,C,P,Q,p*Q+Q-1n);
   assert.equal(hi-lo,Q-1n);assert.equal(lo%Q,0n);
   assert.equal(invertRank(mode,C,P,Q,hi),p*Q+Q-1n);
  }
 }
 assert.throws(()=>allocateRank('direct',10n,3n,4n,0n));
});
test('only native frames decoded and alternative rank combinations round-trip',()=>{
 const payload='ab'.repeat(32),P=1n<<256n,Q=1n<<32n,C=P*Q*3n+17n;
 function fake(tag,label){
  const x=BigInt('0x'+payload+tag),decoded=[],str=r=>label+' '+r.toString(16)+'.';
  const native=r=>r*C/(P*Q);
  return {decoded,run(name,args){
   const some=value=>({tag:'some',value});let value;
   if(name==='checksum')value=tag;
   else if(name==='wordsFor')value=23n;
   else if(name==='mixCapacity')value=C;
   else if(name==='mapRank')value=native(args[1]);
   else if(name==='unmapRank')value=some((args[1]*P*Q+C-1n)/C);
   else if(name==='mixUnrank')value=some(str(args[1]));
   else if(name==='mixRank')value=some(BigInt('0x'+args[1].split(' ')[1].slice(0,-1)));
   else if(name==='encode')value=some(str(native(x)));
   else if(name==='decode'){assert.equal(args[0],str(native(x)));decoded.push(args[0]);value=some(payload);}
   else throw Error(name);
   return {value};
  }};
 }
 const a=fake('00000000','A'),b=fake('00000001','B'),r=probeRankAllocation(a,b,payload);
 assert.equal(a.decoded.length,1);assert.equal(b.decoded.length,1);assert.equal(r.checksumChanged,true);
 for(const mode of ALLOCATIONS)assert.equal(r[mode].both.tokenDistance,2);
});
