import test from 'node:test';
import assert from 'node:assert/strict';
import {gates,resourceFor,ResourceSelectionError,rejectionDetails} from '../experiments/mnemonic/glimmerfable-concrete-tail-expansion.mjs';
import {overlayPairs} from '../experiments/mnemonic/pair-overlay.mjs';
import {counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {optimalCounts} from '../experiments/mnemonic/glimmerfable-optimal-grounding-gates.mjs';
const pair=(first,second)=>({start:'r',nodes:{r:{accept:false,edges:[{words:first,to:'s'}]},s:{accept:false,edges:[{words:second,to:'e'}]},e:{accept:true,edges:[]}}});
test('pair union counts unique new labels and recomputes exact grounding mass',()=>{
 const base=pair(['cat','dog'],['red','blue']);
 const expanded=overlayPairs(base,[{id:'role-design',first:['cat','pilot'],second:['red','chair']}]);
 const a=gates(base,new Set(['cat'])),b=gates(expanded,new Set(['cat']));
 assert.equal(a.mass[0],2n);assert.equal(a.mass[1],4n);
 assert.equal(b.mass[0],3n);assert.equal(b.mass[1],7n);
 assert.equal(b.mass[2],3n);assert.equal(b.mass[3],4n);
 assert.equal(a.mass[2],2n);assert.equal(a.mass[3],2n);
});
test('reconstructed state machine agrees with exact counts in both grounding modes',()=>{
 const first=['ben','cat','dog','bird','snail','fox','bat','rat'];
 const opening=pair(first,['danced']),base=pair(['cat','dog'],['red','blue']);
 const parent={sentences:[{id:'opening',graph:opening}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'opening',to:1,maxWords:2}]}]}]};
 for(const anchors of [new Set(['cat']),new Set(['cat','dog'])]){
  const {graphs,mass}=gates(base,anchors);
  for(const mode of ['four-of-ten','one-per-two']){
   const resource=resourceFor(parent,graphs,mode);
   assert.deepEqual(counts(resource,20),optimalCounts([1n,0n],...mass,mode,20));
   assert.deepEqual(resource.sentences[0],parent.sentences[0]);
  }
 }
});

test('rejected resource selection preserves full machine-readable receipts beyond stack truncation',()=>{
 const attempts=[...Array.from({length:5},(_,i)=>({cap:i+1,status:'capacity-infeasible'})),
  {cap:6,status:'resource-infeasible',projection:Array.from({length:4},(_,i)=>({id:'logical-'+i,capacity:'123456789',rootEdges:256,reason:null,padding:'x'.repeat(400)})),
   size:{tokenOccurrences:2077482,jsonChars:20000000},sharing:{reason:null,beforeTokens:2077482,afterTokens:2000001,factoredSize:{tokenOccurrences:2000001,jsonChars:19000000}}}];
 const details=rejectionDetails(new ResourceSelectionError(attempts));
 assert.equal(details.reason.length,1500);
 assert.deepEqual(JSON.parse(JSON.stringify(details)).attempts,attempts);
 assert.equal(details.attempts.at(-1).sharing.factoredSize.tokenOccurrences,2000001);
 const unrelated=rejectionDetails(new Error('unexpected invariant violation'));
 assert.match(unrelated.reason,/unexpected invariant violation/);
 assert.equal(Object.hasOwn(unrelated,'attempts'),false);
});
