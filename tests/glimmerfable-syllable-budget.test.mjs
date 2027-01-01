import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {syllableScores,syllableCount,project,frontier,syllableQuality,CAPS,resourceSize,compactTails,selectRepresentable} from '../experiments/mnemonic/glimmerfable-syllable-budget.mjs';
const pair=(roots,words)=>({start:'r',nodes:{r:{accept:false,edges:[{words:roots,to:'s'}]},s:{accept:false,edges:[{words,to:'e'}]},e:{accept:true,edges:[]}}});
const full=pair(['one','two','three','unknown'],['four','five','six']);
const anchored=pair(['one','two'],['four','five','six']);
const early=pair(['one'],['four','five','six']);
const deferred=pair(['two','three','unknown'],['four','five','six']);
const graphs={global:anchored,unrestricted:full,'early-anchor':early,'defer-anchor':deferred};
const syllables=new Map([['one',1],['two',2],['three',3],['four',1],['five',2],['six',3]]);
const scores=new Map([...syllables.keys()].map(w=>[w,300]));
test('projection and independent count equal exhaustive accepted pairs at every cap',()=>{
 const row=compileCountedGrammar('source',full).rows[0];
 const pairs=Array.from({length:Number(row.capacity)},(_,i)=>row.unrankWords(BigInt(i)));
 for(const cap of CAPS){
  const expected=pairs.filter(ws=>ws.every(w=>syllables.has(w))&&ws.reduce((n,w)=>n+syllables.get(w),0)<=cap);
  const g=project(full,syllables,cap);
  assert.equal(syllableCount(full,syllables,cap),BigInt(expected.length));
  const r=compileCountedGrammar('projected',g).rows[0];
  assert.equal(r.capacity,BigInt(expected.length));
  assert.deepEqual(Array.from({length:Number(r.capacity)},(_,i)=>r.unrankWords(BigInt(i)).join(' ')).sort(),expected.map(ws=>ws.join(' ')).sort());
 }
 assert.equal(project(full,new Map(),6),null);
});
test('frontier picks tightest feasible cap and next infeasible frequency step',()=>{
 const result=frontier(graphs,scores,syllables,[1n<<260n,1n<<268n],[6,7],8,'one-per-two');
 assert.equal(result.best.cap,3);
 assert.equal(result.rows[0].feasible,false);
 assert.equal(result.best.selected.floor,300);
 assert.equal(result.best.next.floor,301);
 assert.equal(result.best.next.feasible,false);
});
test('missing or out-of-range pronunciation evidence is excluded; opening not counted',()=>{
 const evidence={schema:'BFL-lexical-evidence/0',words:{one:{syllables:1},two:{syllables:2},unknown:{syllables:null},bad:{syllables:4}}};
 assert.deepEqual([...syllableScores(evidence)],[['one',1],['two',2]]);
 assert.deepEqual(syllableQuality('Ben danced. One six. Two six.',syllables),{pairs:2,sum:9,maximum:5,overFour:1});
 assert.throws(()=>syllableQuality('Ben danced. Unknown six.',syllables));
});

test('equivalent suffix states compact without changing the language',()=>{
 const duplicate={start:'r',nodes:{r:{accept:false,edges:[{words:['one'],to:'s'},{words:['two'],to:'t'}]},s:{accept:false,edges:[{words:['four','five'],to:'e'}]},t:{accept:false,edges:[{words:['four','five'],to:'e'}]},e:{accept:true,edges:[]}}};
 const resource={sentences:[{id:'global',graph:duplicate},{id:'opening',graph:duplicate}],stories:[]};
 const compact=compactTails(resource);
 assert.deepEqual(compact.sentences[1],resource.sentences[1]);
 assert.ok(resourceSize(compact).tokenOccurrences<resourceSize(resource).tokenOccurrences);
 const pairs=g=>{const row=compileCountedGrammar('pair',g).rows[0];return Array.from({length:Number(row.capacity)},(_,i)=>row.unrankWords(BigInt(i)).join(' ')).sort();};
 assert.deepEqual(pairs(compact.sentences[0].graph),pairs(duplicate));
});
test('resource-aware selection rejects oversized graphs and preserves compiler errors',()=>{
 const rows=[{cap:2,feasible:false},{cap:3,feasible:true},{cap:4,feasible:true},{cap:5,feasible:true},{cap:6,feasible:true}];
 const small={sentences:[{id:'global',graph:pair(['one'],['four'])}],stories:[]};
 const big={sentences:[{id:'global',graph:full}],stories:[]};
 const build=row=>{const resource=row.cap===3?big:small;return {resource,total:[BigInt(row.cap)],rawSize:resourceSize(resource)};};
 let calls=0;
 const result=selectRepresentable(rows,build,{tokenOccurrences:3,jsonChars:10000},()=>{
  if(++calls===1)throw Error('Large genome exceeds 32 MB');
  return {checked:true};
 });
 assert.equal(result.row.cap,5);assert.deepEqual(result.total,[5n]);assert.deepEqual(result.genome,{checked:true});
 assert.deepEqual(result.attempts.map(x=>x.status),['capacity-infeasible','resource-infeasible','resource-infeasible','selected']);
 assert.throws(()=>selectRepresentable(rows,build,{tokenOccurrences:3,jsonChars:10000},()=>{throw Error('Unrelated compiler failure');}),/Unrelated compiler failure/);
 assert.throws(()=>selectRepresentable(rows,build,{tokenOccurrences:1,jsonChars:10000}),/No representable/);
});
