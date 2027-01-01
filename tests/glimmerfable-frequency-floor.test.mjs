import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {frequencyScores,pairCount,filterPairs,selectFloor,tailQuality} from '../experiments/mnemonic/glimmerfable-frequency-floor.mjs';
const graph={start:'a',nodes:{a:{accept:false,edges:[{words:['one','two','three'],to:'b'},{words:['four'],to:'c'}]},b:{accept:false,edges:[{words:['one','four'],to:'end'}]},c:{accept:false,edges:[{words:['two','five'],to:'end'}]},end:{accept:true,edges:[]}}};
const scores=new Map([['one',350],['two',310],['three',280],['four',400]]);
test('frequency evidence binds version and quantizes finite scores only',()=>{
 const evidence={schema:'BFL-lexical-evidence/0',provenance:{wordfreqVersion:'3.1.1'},words:{one:{zipf:3.51},two:{zipf:0},three:{zipf:null},four:{zipf:11}}};
 assert.deepEqual([...frequencyScores(evidence)],[['one',351],['two',0]]);
 assert.throws(()=>frequencyScores({...evidence,provenance:{wordfreqVersion:'3.0'}}));
});
test('exact threshold count and projection match exhaustive pair membership',()=>{
 const row=compileCountedGrammar('source',graph).rows[0],pairs=Array.from({length:Number(row.capacity)},(_,i)=>row.unrankWords(BigInt(i)));
 for(const floor of [0,1,280,281,310,311,350,351,400,401]){
  const expected=pairs.filter(ws=>ws.every(w=>(scores.get(w)??0)>=floor));
  assert.equal(pairCount(graph,scores,floor),BigInt(expected.length));
  if(expected.length){
   const r=compileCountedGrammar('filtered',filterPairs(graph,scores,floor)).rows[0];
   assert.equal(r.capacity,BigInt(expected.length));
   for(let i=0;i<expected.length;i++)assert.deepEqual(r.unrankWords(BigInt(i)),expected[i]);
  }else assert.throws(()=>filterPairs(graph,scores,floor));
 }
});
test('maximum feasible floor is exact and the next centi-Zipf step fails',()=>{
 // Deliberately artificial high opening counts to exercise the real target widths.
 const opening=[1n<<245n,1n<<253n];
 const result=selectFloor(graph,graph,scores,opening,[14,15],8);
 const brute=[];
 for(let f=0;f<=901;f++){
  const n=pairCount(graph,scores,f);
  if([32,33].every((size,i)=>8n*opening[i]*n**6n>=1n<<BigInt(size*8+8)))brute.push(f);
 }
 assert.equal(result.selected.floor,brute.at(-1));
 assert.equal(result.selected.floor,280);
 assert.equal(result.next.floor,result.selected.floor+1);
 assert.equal(result.selected.feasible,true);assert.equal(result.next.feasible,false);
});
test('quality counts only tail tokens, including missing scores',()=>{
 assert.deepEqual(tailQuality('Ben danced. One two. Five four.',scores,310),{tokens:4,sum:1060,minimum:0,belowFloor:1,missing:1});
});
