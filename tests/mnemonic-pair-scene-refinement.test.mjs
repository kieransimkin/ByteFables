import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {checkLanguageInclusion} from '../experiments/mnemonic/grammar-language-policy.mjs';
import {capacityThrough,twoWordReserve,prunePairCells,openingDistribution,throttleOpenings,storyDiversity} from '../experiments/mnemonic/pair-scene-refinement.mjs';
const graph={start:'r',nodes:{r:{accept:false,edges:[{words:['red','blue'],to:'s'},{words:['cats'],to:'a'},{words:['sing'],to:'e'}]},
 s:{accept:false,edges:[{words:['cats','dogs'],to:'a'},{words:['lanterns'],to:'e'}]},
 a:{accept:true,edges:[{words:['sing','dance'],to:'e'}]},e:{accept:true,edges:[]}}};
function enumerate(g){
 const out=new Set();for(const row of compileCountedGrammar('fixture',g).rows)for(let i=0n;i<row.capacity;i++){
  const tokens=row.unrankWords(i);assert.equal(row.rankWords(tokens),i);out.add(tokens.join(' '));
 }return out;
}
test('pair cells preserve accepting prefixes and every longer continuation',()=>{
 const old=JSON.stringify(graph),all=enumerate(graph),p=prunePairCells(graph,2n,(a,b)=>b==='cats'?0:1,{chunk:1,samples:1}),next=enumerate(p.graph);
 assert.equal(p.removed,2n);assert.equal(p.unspent,0n);
 assert.equal(JSON.stringify(graph),old);
 assert.deepEqual([...all].filter(x=>!next.has(x)).sort(),['blue cats','red cats']);
 assert.ok(next.has('red cats sing'));assert.ok(next.has('cats'));assert.ok(next.has('cats sing'));
 assert.ok(checkLanguageInclusion(p.graph,[graph]).included);
});
test('pair-cell count agrees with explicit finite enumeration at every budget',()=>{
 const all=enumerate(graph);
 for(let i=0n;i<=8n;i++){
  const p=prunePairCells(graph,i,(a,b)=>a.length+b.length,{chunk:1,samples:3}),next=enumerate(p.graph);
  const removed=[...all].filter(x=>!next.has(x));
  assert.equal(BigInt(removed.length),p.removed);assert.ok(p.removed<=i);
  assert.ok(removed.every(x=>x.split(' ').length===2));assert.ok([...next].every(x=>all.has(x)));
 }
});
test('reserve is exact and minimal at a small fixture capacity',()=>{
 const r=twoWordReserve(graph,6,6),rows=compileCountedGrammar('fixture',graph).rows.map(x=>({...x})),pair=rows.find(x=>x.words===2);
 assert.equal(r.before,pair.capacity);pair.capacity=r.minimum;
 assert.ok(capacityThrough(rows,6)>=64n);
 if(r.minimum>0n){pair.capacity--;assert.ok(capacityThrough(rows,6)<64n);}
});
test('root concentration uses exact suffix counts and throttles without expanding language',()=>{
 const g={start:'r',nodes:{r:{accept:false,edges:[{words:['golden'],to:'a'},{words:['cats','dogs','owls'],to:'b'}]},
  a:{accept:false,edges:[{words:['lamps','cups','bowls','plates'],to:'c'}]},b:{accept:false,edges:[{words:['sing'],to:'c'}]},
  c:{accept:false,edges:[{words:['with'],to:'d'}]},d:{accept:false,edges:[{words:['friends','robots'],to:'e'}]},e:{accept:true,edges:[]}}};
 const a=openingDistribution(g,4),p=throttleOpenings(g,4,1,w=>w.length);
 assert.equal(a.total,'14');assert.equal(a.median,'2');assert.equal(a.max,'8');
 assert.equal(p.after.total,'8');assert.equal(p.after.max,'2');assert.ok(p.after.collision<a.collision);
 assert.equal(p.removedChoices,3);assert.ok(checkLanguageInclusion(p.graph,[g]).included);
 assert.equal(enumerate(g).size,14);assert.equal(enumerate(p.graph).size,8);
});
test('diversity distinguishes repeated openings and measures token overlap',()=>{
 const a=storyDiversity('Golden cats sing. Golden dogs dance.');
 const b=storyDiversity('Golden cats sing. Silver dogs dance.');
 assert.equal(a.uniqueOpeningFraction,.5);assert.equal(b.uniqueOpeningFraction,1);
 assert.equal(a.uniqueWordFraction,5/6);assert.equal(b.uniqueWordFraction,1);
 assert.equal(a.adjacentOverlap,1/5);assert.equal(b.adjacentOverlap,0);
});
