import test from 'node:test';
import assert from 'node:assert/strict';
import {weightedDistinctCapacity,rankWeightedDistinct,unrankWeightedDistinct} from '../experiments/mnemonic/weighted-permutation.mjs';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
import {makeMixedDistinctSeed,makeMixedDistinctProgram} from '../experiments/mnemonic/functional-founders.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
import {compileGenome,syntheticFixtures,validateCandidate} from '../experiments/mnemonic/functional-genome.mjs';
import {canonicalJSON} from '../experiments/mnemonic/functional-ir.mjs';
import {storyStructure,createFixedWordLayout} from '../experiments/mnemonic/structured-layout.mjs';
import {exactPairGroups,pairGraph,auditPairAmbiguity,minimumDistinctPairs,trimHomophones,compactPairCapacityAudit} from '../experiments/mnemonic/compact-precision.mjs';
import {fallingFactorial} from '../experiments/mnemonic/distinct-permutation.mjs';
function brute(A,B,a,b,W){
 const out=[];function go(left,items,used){
  if(left===0){out.push(items);return;}
  for(let i=0;i<A+B;i++)if(!used.has(i)){
   const cost=i<A?a:b;if(cost>left)continue;
   go(left-cost,[...items,BigInt(i)],new Set([...used,i]));
  }
 }
 go(W,[],new Set());return out;
}
test('weighted partial permutations agree exhaustively with explicit finite sequences',()=>{
 for(const [A,B,a,b] of [[3,2,2,3],[2,3,3,5],[1,1,4,5]])for(let W=1;W<=16;W++){
  const expected=brute(A,B,a,b,W),cap=weightedDistinctCapacity(BigInt(A),BigInt(B),a,b,W);
  assert.equal(cap,BigInt(expected.length));
  const ranks=new Set();
  for(const xs of expected){
   const r=rankWeightedDistinct(BigInt(A),BigInt(B),a,b,W,xs);
   assert.ok(r!==null&&r<cap&&!ranks.has(r));ranks.add(r);
   assert.deepEqual(unrankWeightedDistinct(BigInt(A),BigInt(B),a,b,W,r),xs);
  }
  assert.equal(unrankWeightedDistinct(BigInt(A),BigInt(B),a,b,W,cap),null);
 }
 assert.equal(rankWeightedDistinct(3n,3n,2,3,4,[0n,0n]),null);
 assert.equal(rankWeightedDistinct(3n,3n,2,3,5,[0n,6n]),null);
 assert.throws(()=>weightedDistinctCapacity(3n,3n,3,3,10),/Invalid weighted/);
 assert.throws(()=>weightedDistinctCapacity(100000n,100000n,2,3,50,{maxBits:20}),/bit budget/);
});
test('known Quirky exact capacities cover all four distinct mixed widths',()=>{
 const A=16438082n,B=184185540n;
 for(const [size,W] of [[32,48],[33,50],[256,345],[264,355]]){
  const T=1n<<BigInt(8*(size+4));
  assert.ok(weightedDistinctCapacity(A,B,4,5,W)>=T);
  assert.ok(weightedDistinctCapacity(A,B,4,5,W-1)<T);
 }
});
function word(prefix,i){let s='';for(let k=0;k<3;k++){s=String.fromCharCode(97+i%26)+s;i=Math.floor(i/26);}return prefix+s;}
function fixture(){
 const base=makeSeed(),A=Array.from({length:64},(_,i)=>word('a',i)),B=Array.from({length:64},(_,i)=>word('b',i)),C=Array.from({length:64},(_,i)=>word('c',i)),D=Array.from({length:64},(_,i)=>word('d',i)),E=Array.from({length:12},(_,i)=>word('e',i));
 base.resources={sentences:[{id:'fixture',graph:{start:'root',nodes:{
  root:{accept:false,edges:[{words:A,to:'b'}]},b:{accept:false,edges:[{words:B,to:'c'}]},c:{accept:false,edges:[{words:C,to:'d'}]},d:{accept:false,edges:[{words:D,to:'end'}]},end:{accept:true,edges:[{words:E,to:'last'}]},last:{accept:true,edges:[]}
 }}}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'fixture',to:0,maxWords:5}]}]}]};
 return base;
}
test('functional mixed scene mapping recovers all four byte widths and rejects repeated clauses',()=>{
 const source=fixture(),raw=canonicalJSON(source);
 for(const placement of ['prefix','suffix']){
  const g=makeMixedDistinctSeed({source,placement}),cert=verifyConstruction(g),c=compileGenome(g);
  assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,32);
  assert.equal(cert.scheme,'mixed-width-distinct-permutation+spread');
  for(const x of syntheticFixtures(0)){
   const t=c.run('encode',[x]).value;
   assert.equal(t.tag,'some');assert.equal(t.value.split(' ').length,cert.sizes.find(r=>r.size===x.length/2).maxWords);
   assert.equal(storyStructure(t.value).duplicateClauseFraction,0);
   assert.deepEqual(c.run('decode',[t.value]).value,{tag:'some',value:x});
  }
  const x=syntheticFixtures(0)[0],t=c.run('encode',[x]).value.value,clauses=t.slice(0,-1).split('. ');
  const i=clauses.findIndex((s,i)=>i>0&&s.split(' ').length===clauses[0].split(' ').length);
  assert.ok(i>0);clauses[i]=clauses[0];assert.equal(c.run('decode',[clauses.join('. ')+'.']).value.tag,'none');
  assert.equal(c.run('decode',[t.toLowerCase()]).value.tag,'none');
  assert.throws(()=>createFixedWordLayout(g),/fixed-block/);
  const bad={...g,program:makeMixedDistinctProgram({wordSchedule:[4,5,6,7]})};
  assert.equal(verifyConstruction(bad).status,'unproved');
  const altered=JSON.parse(JSON.stringify(g));altered.program.functions.find(f=>f.name==='checksum').body.args[2].value='1';
  assert.equal(verifyConstruction(altered).status,'unproved');
 }
 assert.equal(canonicalJSON(source),raw);
});
test('conditional pair ambiguity counts equal explicit pair enumeration and trimming stays bounded',()=>{
 const groups=[{first:['blue','blew'],second:['night','knight','lamp']},{first:['read'],second:['night','bell']},{first:['reed'],second:['night','lamp']}];
 const phones={blue:'B L UW',blew:'B L UW',night:'N AY T',knight:'N AY T',lamp:'L AE M P',read:'R IY D',reed:'R IY D',bell:'B EH L'};
 const table={schema:'BFL-lexical-evidence/0',provenance:{fixture:true},words:Object.fromEntries(Object.entries(phones).map(([w,p],i)=>[w,{phones:[p],zipf:3+i/10,syllables:1,sensory:3}]))};
 const pairList=groups.flatMap(g=>g.first.flatMap(a=>g.second.map(b=>[a,b])));
 const count=pairList.filter(([a,b])=>pairList.some(([x,y])=>a===x&&b!==y&&phones[b]===phones[y]||b===y&&a!==x&&phones[a]===phones[x])).length;
 const stats=auditPairAmbiguity(groups,table);
 assert.equal(BigInt(stats.ambiguousPairs),BigInt(count));
 assert.deepEqual(exactPairGroups(pairGraph(groups)),groups);
 const trimmed=trimHomophones(groups,table,4n);
 assert.ok(BigInt(trimmed.deleted)<=4n);
 assert.ok(BigInt(trimmed.audit.ambiguousPairs)<BigInt(stats.ambiguousPairs));
 assert.equal(BigInt(trimmed.audit.pairs)+BigInt(trimmed.deleted),BigInt(stats.pairs));
 const threshold=minimumDistinctPairs();
 assert.ok(fallingFactorial(threshold,12)>=1n<<288n);
 assert.ok(fallingFactorial(threshold-1n,12)<1n<<288n);
});

test('compact capacity audit gives exact minimum and shorter layout deficit',()=>{
 const g=[{first:['a','b'],second:['c','d','e']}];
 const a=compactPairCapacityAudit(g,4,3);
 assert.equal(a.available,'6');assert.equal(a.required,'4');
 assert.equal(a.shorterRequired,'5');assert.equal(a.shorterFeasible,true);
 const b=compactPairCapacityAudit(g,5,3);
 assert.equal(b.currentFeasible,true);assert.equal(b.shorterRequired,'7');
 assert.equal(b.shorterDeficit,'1');assert.equal(b.shorterFeasible,false);
 const minimum=minimumDistinctPairs(11,288);
 assert.ok(fallingFactorial(minimum,11)>=2n**288n);
 assert.ok(fallingFactorial(minimum-1n,11)<2n**288n);
});
