import test from 'node:test';
import assert from 'node:assert/strict';
import {weightedSubsetCapacity,rankWeightedSubset,unrankWeightedSubset} from '../experiments/mnemonic/weighted-subset.mjs';
import {actorOrdering,fieldOrder,thematicDiagnostics} from '../experiments/mnemonic/themed-order.mjs';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
import {makeThemedSubsetSeed,makeThemedSubsetProgram} from '../experiments/mnemonic/functional-founders.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
import {compileGenome,syntheticFixtures} from '../experiments/mnemonic/functional-genome.mjs';
import {storyStructure} from '../experiments/mnemonic/structured-layout.mjs';
test('weighted subset combinadics exhaustively rank small sets independently of presentation order',()=>{
 for(const [A,B,a,b] of [[3,2,2,3],[2,4,4,5],[1,1,4,5]])for(let W=1;W<=24;W++){
  const cap=weightedSubsetCapacity(BigInt(A),BigInt(B),a,b,W),seen=new Set();let count=0;
  for(let mask=0;mask<1<<(A+B);mask++){
   const xs=Array.from({length:A+B},(_,i)=>i).filter(i=>mask&(1<<i)),cost=xs.reduce((n,i)=>n+(i<A?a:b),0);
   if(cost!==W)continue;count++;
   const values=xs.map(BigInt),r=rankWeightedSubset(BigInt(A),BigInt(B),a,b,W,values);
   assert.ok(r!==null&&r<cap&&!seen.has(r));seen.add(r);
   assert.deepEqual(unrankWeightedSubset(BigInt(A),BigInt(B),a,b,W,r),values);
   assert.equal(rankWeightedSubset(BigInt(A),BigInt(B),a,b,W,values.reverse()),r);
  }
  assert.equal(cap,BigInt(count));assert.equal(unrankWeightedSubset(BigInt(A),BigInt(B),a,b,W,cap),null);
 }
 assert.equal(rankWeightedSubset(3n,2n,2,3,4,[0n,0n]),null);
 assert.throws(()=>weightedSubsetCapacity(100000n,100000n,2,3,100,{maxBits:20}),/bit budget/);
});
test('known Quirky domain has exact 54/55/434/449 subset schedule',()=>{
 for(const [size,W] of [[32,54],[33,55],[256,434],[264,449]]){
  const T=1n<<BigInt(8*(size+4));
  assert.ok(weightedSubsetCapacity(16438082n,184185540n,4,5,W)>=T);
  assert.ok(weightedSubsetCapacity(16438082n,184185540n,4,5,W-1)<T);
 }
});
test('actor ordering selects subject fields, groups scenes and preserves every original string',()=>{
 const o=actorOrdering({modifiers:['golden','brave'],groups:[{id:'animals',actors:['foxes','owls'],singular:{actors:['fox']}},{id:'people',actors:['nurses','pilots']}]});
 const f=fieldOrder(o.selectors,o.keys);
 const xs=['Brave nurses saved cats','Golden owls helped dogs','The brave fox saved nurses','Pilots saw clouds','Foxes lifted rocks'];
 const sorted=f.order(xs);
 assert.deepEqual(sorted,['The brave fox saved nurses','Foxes lifted rocks','Golden owls helped dogs','Brave nurses saved cats','Pilots saw clouds']);
 assert.deepEqual(f.order(sorted),sorted);assert.deepEqual([...sorted].sort(),[...xs].sort());
 assert.equal(thematicDiagnostics(sorted,o).sameGroup,3);
 assert.throws(()=>fieldOrder('foo\t3',''),/Invalid field selector/);
 assert.throws(()=>fieldOrder('','z\tgroup\na\tgroup'),/Invalid field ordering table/);
});
function fixture(){
 const words=(prefix,n)=>Array.from({length:n},(_,i)=>prefix+String.fromCharCode(97+Math.floor(i/26),97+i%26));
 const base=makeSeed(),A=words('a',64),B=words('b',64),C=words('c',64),D=words('d',64),E=words('e',12);
 base.resources={sentences:[{id:'fixture',graph:{start:'root',nodes:{
  root:{accept:false,edges:[{words:A,to:'b'}]},b:{accept:false,edges:[{words:B,to:'c'}]},c:{accept:false,edges:[{words:C,to:'d'}]},d:{accept:false,edges:[{words:D,to:'end'}]},end:{accept:true,edges:[{words:E,to:'last'}]},last:{accept:true,edges:[]}
 }}}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'fixture',to:0,maxWords:5}]}]}]};
 return {base,ordering:actorOrdering({groups:[{id:'one',actors:A.slice(0,32)},{id:'two',actors:A.slice(32)}]})};
}
test('themed subset AST recovers four widths and rejects noncanonical ordering',()=>{
 const {base,ordering}=fixture(),g=makeThemedSubsetSeed({source:base,ordering}),c=compileGenome(g),cert=verifyConstruction(g);
 assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.scheme,'mixed-width-canonical-subset+spread');
 for(const x of syntheticFixtures(0)){
  const t=c.run('encode',[x]).value;assert.equal(t.tag,'some');assert.equal(storyStructure(t.value).duplicateClauseFraction,0);
  assert.deepEqual(c.run('decode',[t.value]).value,{tag:'some',value:x});
  const clauses=t.value.slice(0,-1).split('. '),swapped=[clauses[1],clauses[0],...clauses.slice(2)].join('. ')+'.';
  assert.equal(c.run('decode',[swapped]).value.tag,'none');
 }
 const bad={...g,program:makeThemedSubsetProgram({wordSchedule:[4,5,6,7],ordering})};
 assert.equal(verifyConstruction(bad).status,'unproved');
});
