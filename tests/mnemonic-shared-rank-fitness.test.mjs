import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fixtures,PANELS,PER_WIDTH,sharedTag,rankProbe,distances,summarize,summarizePool} from '../experiments/mnemonic/shared-rank-fitness.mjs';
import {fixtures as contextFixtures,PANELS as CONTEXT_PANELS} from '../experiments/mnemonic/semantic-context-decomposition.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
test('independent fixture domain and deterministic shared tag',()=>{
 const prior=new Set(CONTEXT_PANELS.flatMap(p=>contextFixtures(p,hash))),xs=PANELS.flatMap(p=>fixtures(p,hash));
 assert.equal(xs.length,128);assert.equal(new Set(xs).size,128);assert.ok(xs.every(x=>!prior.has(x)));assert.match(sharedTag(xs[0],hash),/^[a-f0-9]{8}$/);assert.equal(sharedTag(xs[0],hash),sharedTag(xs[0],hash));
});
test('rank probe requires inverses and exact word count; common rank must agree',()=>{
 const text=Array(23).fill('word').join(' '),p='ab'.repeat(32),tag='01234567',frame=BigInt('0x'+p+tag);
 const codec={run(name,args){const values={wordsFor:23n,mapRank:frame,mixUnrank:{tag:'some',value:text},mixRank:{tag:'some',value:frame},unmapRank:{tag:'some',value:frame}};return {value:values[name]};}};
 const a=rankProbe(codec,p,tag);assert.equal(a.rank,frame);assert.equal(a.text,text);
 assert.equal(distances(a,a,a,a).sharedDistance,0);assert.throws(()=>distances(a,a,a,{...a,rank:frame+1n}));
 const broken={run(name,args){return name==='unmapRank'?{value:{tag:'none'}}:codec.run(name,args);}};assert.throws(()=>rankProbe(broken,p,tag));
});
test('paired variance ratio measures noise, not mean gain; constant outcome correlation null',()=>{
 const r=Array.from({length:PER_WIDTH},(_,i)=>({nativeReference:.5,nativeCandidate:i%2?.75:.25,sharedReference:.5,sharedCandidate:.5,nativeDistance:.2,sharedDistance:0}));
 const s=summarize(r);assert.equal(s.nativeMean,0);assert.equal(s.sharedMean,0);assert.ok(Math.abs(s.nativeVariance-2/31)<1e-12);assert.equal(s.varianceRatio,0);assert.equal(s.sharedUnchanged,32);
 const a={localGain:0,byPanel:{development:{32:s,33:s},assessment:{32:s,33:s}}};assert.equal(summarizePool([a,a])[32].sharedDevelopmentToNativeAssessment,null);
});
