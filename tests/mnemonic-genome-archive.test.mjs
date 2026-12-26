import test from 'node:test';
import assert from 'node:assert/strict';
import {packGenome,unpackGenome,archiveStats} from '../experiments/mnemonic/genome-archive.mjs';
import {compileGenome,syntheticFixtures} from '../experiments/mnemonic/functional-genome.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {makeBandSeed} from '../experiments/mnemonic/prefix-bands.mjs';
import {canonicalJSON} from '../experiments/mnemonic/functional-ir.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
const clone=x=>JSON.parse(JSON.stringify(x));
function letters(i){let s='';for(let j=0;j<4;j++){s=String.fromCharCode(97+i%26)+s;i=Math.floor(i/26);}return s;}
function fixture(branches=3,count=100,expanded=false){
 const words=Array.from({length:count},(_,i)=>'lantern'+letters(i));
 const nodes={root:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 for(let i=0;i<branches;i++){const id='branch'+i;nodes.root.edges.push({words:['actor'+letters(i)],to:id});
  nodes[id]={accept:false,edges:[{words:i===1?[...words].reverse():[...words],to:'end'}]};}
 return makeBandSeed({sentences:[{id:'fixture',graph:{start:'root',nodes}}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'fixture',to:0,maxWords:2}]}]}]},{expandedResources:expanded});
}
test('ordered list interning preserves every rank, including reversed lists and caller mutation',()=>{
 const graph=fixture(3,5).resources.sentences[0].graph,compiled=compileCountedGrammar('fixture',graph);
 const row=compiled.rows[0],expected=Array.from({length:15},(_,i)=>row.unrankWords(BigInt(i)));
 assert.equal(row.capacity,15n);
 assert.deepEqual(expected[0],['actoraaaa','lantern aaaa'.replace(' ','')]);
 assert.equal(expected[5][1],'lantern'+letters(4));
 graph.nodes.branch0.edges[0].words.reverse();
 for(let i=0;i<expected.length;i++){assert.deepEqual(row.unrankWords(BigInt(i)),expected[i]);assert.equal(row.rankWords(expected[i]),BigInt(i));}
});
test('archive preserves canonical genome identity, arbitrary edge order, certificate and all byte widths',()=>{
 for(const expanded of [false,true]){
  const g=fixture(3,100,expanded),a=packGenome(g),restored=unpackGenome(a);
  assert.equal(canonicalJSON(restored),canonicalJSON(g));
  assert.equal(canonicalJSON(packGenome(restored)),canonicalJSON(a));
  const left=compileGenome(g),right=compileGenome(restored);
  assert.equal(left.id,right.id);assert.equal(left.id,a.genomeSha256);
  assert.deepEqual(verifyConstruction(g),verifyConstruction(restored));
  for(const x of syntheticFixtures(0)){
   const out=left.run('encode',[x]).value;
   assert.equal(out.tag,'some');assert.deepEqual(right.run('encode',[x]).value,out);
   assert.deepEqual(right.run('decode',[out.value]).value,{tag:'some',value:x});
  }
 }
});
test('expanded repeated-list archive is substantially smaller without changing its identity',()=>{
 const g=fixture(22,5000,true),a=packGenome(g),stats=archiveStats(g,a);
 assert.ok(stats.originalChars>1000000);
 assert.ok(stats.ratio<.2,JSON.stringify(stats));
 assert.equal(stats.distinctOrderedLists,24); // 22 singleton roots and two ordered target lists
 assert.equal(canonicalJSON(unpackGenome(a)),canonicalJSON(g));
});
test('archive rejects corruption, invalid references, duplicate words and expansion bombs',()=>{
 const a=packGenome(fixture());
 for(const mutate of [
  x=>x.genomeSha256='0'.repeat(64),x=>x.genomeChars--,x=>x.words.reverse(),
  x=>x.lists[0]=[x.words.length],x=>x.lists[0]=[[0,x.words.length+1]],
  x=>x.lists[0]=[0,0],x=>x.sentences[0].nodes[0].edges[0].list=x.lists.length,
  x=>x.lists.push([0]),x=>x.words.push('zzzzzz'),x=>x.genomeSchema='unknown',
  x=>x.sentences[0].nodes[0].id='__proto__',
 ]){const changed=clone(a);mutate(changed);assert.throws(()=>unpackGenome(changed),/Invalid genome archive/);}
 const bomb=clone(a);bomb.genomeChars=20;
 assert.throws(()=>unpackGenome(bomb),/expanded size lower bound/);
});
