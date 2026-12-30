// Per-seed development-only memoization. Never cache encoding, recovery or qualification.
import assert from 'node:assert/strict';

const PANELS=Object.freeze(['development-a','development-b']);
const WIDTHS=Object.freeze([32,33]);
const HEADS=Object.freeze(['coherent','absurd','diligent']);

export function createDevelopmentScorer({compile,score,maxEntries=1024}){
 assert.equal(typeof compile,'function');assert.equal(typeof score,'function');
 assert.ok(Number.isSafeInteger(maxEntries)&&maxEntries>=1&&maxEntries<=65536);
 const cache=new Map();
 const counts={compileAttempts:0,encodeAttempts:0,decodeAttempts:0,recoveredStories:0,
  qualityRequests:0,qualityEvaluations:0,cacheHits:0,evictions:0};
 function quality(text){
  counts.qualityRequests++;
  if(cache.has(text)){
   const hit=cache.get(text);cache.delete(text);cache.set(text,hit);
   counts.cacheHits++;return hit;
  }
  counts.qualityEvaluations++;
  const raw=score(text),q=Object.freeze(Object.fromEntries(HEADS.map(k=>[k,raw[k]])));
  assert.ok(Object.values(q).every(v=>Number.isFinite(v)&&v>=0&&v<=1),'Invalid quality score');
  cache.set(text,q);
  if(cache.size>maxEntries){cache.delete(cache.keys().next().value);counts.evictions++;}
  return q;
 }
 function evaluate(genome,panels){
  assert.ok(PANELS.every(p=>Array.isArray(panels[p])&&panels[p].length===8),'Invalid development panels');
  counts.compileAttempts++;
  const codec=compile(genome),result={};
  for(const panel of PANELS){
   const byWidth=Object.fromEntries(WIDTHS.map(w=>[w,[]]));
   for(const x of panels[panel]){
    assert.ok(typeof x==='string'&&/^[0-9a-f]+$/.test(x)&&WIDTHS.includes(x.length/2),'Invalid public fixture');
    const w=x.length/2;
    counts.encodeAttempts++;
    const enc=codec.run('encode',[x]).value;assert.equal(enc.tag,'some');
    counts.decodeAttempts++;
    assert.deepEqual(codec.run('decode',[enc.value]).value,{tag:'some',value:x});
    assert.equal(enc.value.trim().split(/\s+/).length,w===32?23:24);
    counts.recoveredStories++;
    byWidth[w].push(quality(enc.value));
   }
   result[panel]=Object.fromEntries(WIDTHS.map(w=>{
    assert.equal(byWidth[w].length,4);
    return [w,Object.fromEntries(HEADS.map(k=>[k,byWidth[w].reduce((a,r)=>a+r[k],0)/byWidth[w].length]))];
   }));
  }
  return result;
 }
 return Object.freeze({evaluate,stats:()=>({...counts,cacheEntries:cache.size,maxEntries})});
}
