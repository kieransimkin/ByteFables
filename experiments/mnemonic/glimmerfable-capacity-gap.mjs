// Necessary-capacity diagnostics, not a qualified grammar or relaxation.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {structuralFamily} from './glimmerfable-structural-capacity.mjs';
export function relaxedRadices(resource,fullPairs){
 assert.ok(typeof fullPairs==='bigint'&&fullPairs>=0n);
 const states=resource.stories[0].states;
 assert.ok(states.length>=2&&!states[0].accept&&states.every(s=>s.edges.every(e=>e.to>0&&e.to<states.length)));
 const byId=new Map(resource.sentences.map(s=>[s.id,compileCountedGrammar(s.id,s.graph).rows]));
 const opening=[0n,0n],special=new Map();
 for(const e of states[0].edges)for(const row of byId.get(e.grammar))if(row.words<=e.maxWords){
  assert.ok([2,3].includes(row.words));opening[row.words-2]+=row.capacity;
 }
 for(const [i,s] of states.entries()){
  if(i===0)continue;
  const local=new Map();let ordinary=0n;
  for(const e of s.edges)for(const row of byId.get(e.grammar))if(row.words<=e.maxWords){
   if(structuralFamily(e.grammar,i,row.words)==='pair'){assert.equal(row.words,2);ordinary+=row.capacity;}
   else local.set(row.words,(local.get(row.words)??0n)+row.capacity);
  }
  assert.ok(ordinary<=fullPairs,'Ordinary pair mass exceeds projected full pair pool');
  for(const [w,n] of local)if(n>(special.get(w)??0n))special.set(w,n);
 }
 // Restore all projected pair choices, even when roots collide with special
 // families. Erase state restrictions; duplicate surfaces may be counted.
 const all=new Map(special);all.set(2,(all.get(2)??0n)+fullPairs);
 return {opening,radices:[...all].filter(([,n])=>n>0n).sort((a,b)=>a[0]-b[0])};
}
export function relaxedCounts(opening,radices,max=22,extraWidth=2,extra=0n){
 assert.ok(opening.length===2&&opening.every(n=>typeof n==='bigint'&&n>=0n));
 assert.ok(Number.isInteger(max)&&max>=0&&max<=64);
 assert.ok(radices.every(([w,n])=>Number.isInteger(w)&&w>=1&&typeof n==='bigint'&&n>=0n));
 assert.ok(Number.isInteger(extraWidth)&&extraWidth>=1&&typeof extra==='bigint'&&extra>=0n);
 const d=[1n];
 for(let w=1;w<=max;w++)d.push(radices.reduce((n,[l,m])=>n+m*(d[w-l]??0n),0n)+extra*(d[w-extraWidth]??0n));
 return d.map((_,w)=>opening[0]*(d[w-2]??0n)+opening[1]*(d[w-3]??0n));
}
export function extraRequired(opening,radices,words,target,width){
 assert.ok(typeof target==='bigint'&&target>0n);
 const mass=n=>relaxedCounts(opening,radices,words,width,n)[words];
 if(mass(0n)>=target)return 0n;
 // If even target independent choices cannot help, this width cannot
 // participate in any accepted pattern at the requested total length.
 if(mass(target)<target)return null;
 let lo=0n,hi=target;
 while(hi-lo>1n){const m=(lo+hi)/2n;if(mass(m)>=target)hi=m;else lo=m;}
 return hi;
}
export function gapReceipt(resource,total,fullPairs){
 const {opening,radices}=relaxedRadices(resource,fullPairs);
 const relaxed=relaxedCounts(opening,radices);
 assert.ok(relaxed.every((n,w)=>n>=(total[w]??0n)));
 const targets=[[21,272],[22,280]].map(([words,bits])=>{
  const target=1n<<BigInt(bits),actual=total[words]??0n,upper=relaxed[words];
  const deficit=n=>n===0n?null:Math.max(0,bits-(n.toString(2).length-1));
  return {words,bits,required:String(target),actual:String(actual),optimisticUpper:String(upper),actualMissingBitsCeiling:deficit(actual),optimisticMissingBitsCeiling:deficit(upper),groundingOnlyInsufficient:upper<target,extraIndependentPairs:extraRequired(opening,radices,words,target,2)?.toString()??null,extraIndependentTriples:extraRequired(opening,radices,words,target,3)?.toString()??null};
 });
 return {opening:opening.map(String),optimisticRadices:radices.map(([w,n])=>[w,String(n)]),targets,limitations:'Upper envelope for the existing openings, projected full pairs and special-family width masses, with all continuation state constraints and root conflicts ignored. Added alternatives are hypothetical independent choices, not a realizable or globally optimal grammar.'};
}
