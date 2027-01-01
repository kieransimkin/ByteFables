import test from 'node:test';
import assert from 'node:assert/strict';
import {projectedMass,capacityRows} from '../experiments/mnemonic/glimmerfable-broad-tail-census.mjs';
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:['cat','dog'],to:'s'}]},s:{accept:false,edges:[{words:['bell','drum'],to:'e'}]},e:{accept:true,edges:[]}}};
const groups=[{id:'a',first:['cat','blue'],second:['bell','radio']},{id:'b',first:['blue'],second:['radio','drum']}];
const scores=new Map([['cat',400],['dog',350],['blue',400],['bell',350],['drum',250],['radio',300]]);
const syllables=new Map([['cat',1],['dog',1],['blue',1],['bell',1],['drum',1],['radio',3]]);
const anchors=new Set(['blue','bell']);
test('projected grouped union equals explicit distinct pair enumeration',()=>{
 const all=new Map();
 for(const a of ['cat','dog'])for(const b of ['bell','drum'])all.set(a+' '+b,[a,b]);
 for(const g of groups)for(const a of g.first)for(const b of g.second)all.set(a+' '+b,[a,b]);
 for(const cap of [2,3,4,5,6])for(const floor of [250,300,350,400,401]){
  const legal=[...all.values()].filter(([a,b])=>scores.get(a)>=floor&&scores.get(b)>=floor&&syllables.get(a)+syllables.get(b)<=cap);
  const u=projectedMass(graph,groups,anchors,scores,syllables,cap,floor);
  assert.equal(u.F,BigInt(legal.length));assert.equal(u.A,BigInt(legal.filter(ws=>ws.some(w=>anchors.has(w))).length));
  for(const r of u.fullRows)assert.equal(r.pairs,BigInt(legal.filter(ws=>ws[0]===r.word).length));
 }
});
test('unknown pronunciation or frequency is excluded, not imputed',()=>{
 const s=new Map(syllables);s.delete('bell');
 const f=new Map(scores);f.delete('drum');
 const u=projectedMass(graph,groups,anchors,f,s,6,250);
 assert.equal(u.F,2n);assert.equal(u.A,1n);
});
test('zero-mass arms report infeasibility rather than manufacturing a schedule',()=>{
 assert.deepEqual(capacityRows({A:0n,F:0n,partitions:0},[8n,8n]),{mass:['0','0'],partitions:0,modes:[]});
});
