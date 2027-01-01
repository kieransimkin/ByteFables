// Exact distribution of grammar-language rank mass across structural families.
// Not a probability model of the checksum-constrained encoder image.
import assert from 'node:assert/strict';
import {compileCountedGrammar} from './counted-grammar.mjs';
export const FAMILIES=Object.freeze(['pair','event','scene-event','described-command']);
export function structuralFamily(id,state,words=null){
 if(state===0)return null;
 if(id==='branching-described-actor-events'&&words===2)return 'pair';
 if(id==='branching-events'||id==='branching-described-actor-events')return 'event';
 if(id==='branching-scene-events')return 'scene-event';
 if(id==='branching-described-commands')return 'described-command';
 return 'pair';
}
export function familyMachine(resource){
 const story=resource.stories[0],grammars=new Map(resource.sentences.map(s=>[s.id,compileCountedGrammar(s.id,s.graph).rows]));
 return story.states.map((s,i)=>({accept:s.accept,edges:s.edges.flatMap(e=>grammars.get(e.grammar).filter(r=>r.words<=e.maxWords).map(r=>({to:e.to,words:r.words,mass:r.capacity,family:structuralFamily(e.grammar,i,r.words)})))}));
}
// Track a bitmask of families actually visited, and number of tail
// fragments. The opening is excluded. Positive widths make cycles safe.
// Use exact integers and aggregate identical transitions before counting.
export function structuralCapacity(machine,maxWords=22){
 assert.ok(Number.isInteger(maxWords)&&maxWords>=1&&maxWords<=64);
 assert.ok(machine.length>0&&machine.length<=160);
 const maskLimit=1<<FAMILIES.length, stride=maxWords+1;
 const rows=machine.map(s=>{
  assert.equal(typeof s.accept,'boolean');
  const grouped=new Map();
  for(const e of s.edges){
   assert.ok(Number.isInteger(e.to)&&e.to>=0&&e.to<machine.length);
   assert.ok(Number.isInteger(e.words)&&e.words>=1&&e.words<=64&&typeof e.mass==='bigint'&&e.mass>0n);
   assert.ok(e.family===null||FAMILIES.includes(e.family));
   const mask=e.family===null?0:1<<FAMILIES.indexOf(e.family),increment=Number(e.family!==null);
   if(e.words>maxWords)continue;
   const key=[e.to,e.words,mask,increment].join(':');
   const old=grouped.get(key);
   if(old)old.mass+=e.mass;else grouped.set(key,{to:e.to,words:e.words,mask,increment,mass:e.mass});
  }
  return {accept:s.accept,edges:[...grouped.values()]};
 });
 const dp=Array.from({length:maxWords+1},()=>Array.from({length:rows.length},()=>new Map()));
 dp[0][0].set(0,1n);
 const accepted=Array.from({length:maxWords+1},()=>new Map());
 for(let w=0;w<=maxWords;w++)for(const [state,s] of rows.entries())for(const [key,mass] of dp[w][state]){
  const mask=Math.floor(key/stride),fragments=key%stride;
  assert.ok(mask<maskLimit);
  if(s.accept)accepted[w].set(key,(accepted[w].get(key)??0n)+mass);
  for(const e of s.edges){
   if(w+e.words>maxWords)continue;
   const next=(mask|e.mask)*stride+fragments+e.increment;
   const map=dp[w+e.words][e.to];map.set(next,(map.get(next)??0n)+mass*e.mass);
  }
 }
 return accepted.map((values,words)=>{
  const masks=Array(maskLimit).fill(0n),fragments=Array(stride).fill(0n);
  let total=0n;
  for(const [key,n] of values){masks[Math.floor(key/stride)]+=n;fragments[key%stride]+=n;total+=n;}
  const presence=Object.fromEntries(FAMILIES.map((family,i)=>[family,masks.reduce((n,m,j)=>n+((j&(1<<i))?m:0n),0n)]));
  const diverse=masks.reduce((n,m,j)=>n+((j&&(j&(j-1)))?m:0n),0n);
  const fraction=n=>total?Number(n*1000000n/total):null;
  return {words,total,diversePartsPerMillion:fraction(diverse),presencePartsPerMillion:Object.fromEntries(Object.entries(presence).map(([k,n])=>[k,fraction(n)])),masks:masks.flatMap((n,mask)=>n?[{families:FAMILIES.filter((_,i)=>mask&(1<<i)),mass:n}]:[]),fragments:fragments.flatMap((n,count)=>n?[{count,mass:n}]:[]),presence,diverse};
 });
}
export function structuralReceipt(resource,total,widths){
 const wanted=[...new Set(widths)].sort((a,b)=>a-b);
 assert.ok(wanted.length&&wanted.every(w=>Number.isInteger(w)&&w>=1&&w<=64));
 const rows=structuralCapacity(familyMachine(resource),wanted.at(-1));
 for(const row of rows)assert.equal(row.total,total[row.words]??0n,'Structural mass disagrees with exact language capacity');
 const result=wanted.map(w=>rows[w]);
 return JSON.parse(JSON.stringify(result,(_,v)=>typeof v==='bigint'?String(v):v));
}
