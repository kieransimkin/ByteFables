import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveStateful,createStatefulWordLayout} from '../experiments/mnemonic/stateful-word-layout.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {compileGenome,LARGE_SCHEMA} from '../experiments/mnemonic/functional-genome.mjs';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
import {makeFixedSeed} from '../experiments/mnemonic/functional-founders.mjs';
const row=n=>({words:n,rankWords:ws=>ws.length===n?0n:null});
const any2=row(2),any3=row(3),none=()=>({tag:'none'}),some=value=>({tag:'some',value});
const words='one two three four five'.split(' ');
const machine=[{accept:false,edges:[{row:any2,to:1},{row:any3,to:1}]},{accept:true,edges:[{row:any2,to:1},{row:any3,to:1}]}];
test('all segmentations checked, including checksum-valid alternatives',()=>{
 const a=resolveStateful(words,machine,t=>some(t));
 assert.equal(a.status,'payload-ambiguous');assert.equal(a.parseCount,2);assert.equal(a.distinctPayloads,2);assert.equal('payload' in a,false);
 const b=resolveStateful(words,machine,()=>some('same'));
 assert.deepEqual(b,{status:'unique-payload',parseCount:2,validParses:2,distinctPayloads:1,payload:'same'});
 const c=resolveStateful(words,machine,t=>t==='One two. Three four five.'?some('original'):none());
 assert.equal(c.status,'unique-payload');assert.equal(c.payload,'original');assert.equal(c.validParses,1);
 assert.equal(resolveStateful(words,machine,none).status,'no-valid-payload');
});
test('parse budget fails closed before any decoder runs',()=>{
 let calls=0;
 const r=resolveStateful(words,machine,()=>{calls++;return some('x');},{maxParses:1});
 assert.deepEqual(r,{status:'budget',parseCountLowerBound:2});assert.equal(calls,0);
 assert.throws(()=>resolveStateful(words,machine,none,{maxParses:0}));
 assert.equal(resolveStateful(['bad!'],machine,none).status,'invalid');
});
test('phase transitions constrain segmentation and enforce accepting states',()=>{
 const gated=[{accept:false,edges:[{row:any2,to:1},{row:any3,to:2}]},{accept:false,edges:[{row:any3,to:3}]},{accept:false,edges:[{row:any3,to:3}]},{accept:true,edges:[]}];
 const r=resolveStateful(words,gated,t=>some(t));
 assert.deepEqual(r,{status:'unique-payload',parseCount:1,validParses:1,distinctPayloads:1,payload:'One two. Three four five.'});
 assert.equal(resolveStateful(words.slice(0,2),gated,none).status,'invalid');
});
test('stateful counting agrees with independent brute force on small inputs',()=>{
 for(let n=1;n<=16;n++){
  const ws=Array(n).fill('word');
  const allowed=(length,state,i)=>state===0?length===2||length===3:state===1?length===2&&i%2===0:length===3;
  const m=Array.from({length:3},(_,state)=>({accept:state!==0,edges:[2,3].map(length=>({to:(state+1)%3,row:{words:length,rankWords:xs=>xs.length===length&&allowed(length,state,Number(xs[0]?.slice(1)))?0n:null}}))}));
  const tokens=ws.map((_,i)=>'w'+String.fromCharCode(97+i)); // ASCII-only
  for(const [state,s] of m.entries())for(const e of s.edges)e.row.rankWords=xs=>xs.length===e.row.words&&allowed(e.row.words,state,xs[0].charCodeAt(1)-97)?0n:null;
  function count(i,s){if(i===n)return Number(m[s].accept);if(i>n)return 0;return [2,3].reduce((sum,l)=>sum+(allowed(l,s,i)?count(i+l,(s+1)%3):0),0);}
  const r=resolveStateful(tokens,m,none);
  assert.equal(r.parseCount,count(0,0));
 }
});
test('certified exact-length genome: real canonical roundtrip without punctuation',()=>{
 const tokens=Array.from({length:512},(_,i)=>'w'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26));
 const graph={start:'a',nodes:{a:{accept:false,edges:[{words:tokens,to:'b'}]},b:{accept:false,edges:[{words:tokens,to:'c'}]},c:{accept:true,edges:[]}}};
 const resource={sentences:[{id:'pair',graph}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'pair',to:0,maxWords:2}]}]}]};
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:1,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),adapter=createStatefulWordLayout(genome),payload='ab'.repeat(32);
 const canonical=c.run('encode',[payload]).value.value,flat=canonical.replaceAll('.','');
 assert.deepEqual(adapter.decode(flat),some(payload));
 assert.deepEqual(adapter.decode(flat.toUpperCase().replaceAll(' ','\n')),some(payload));
 assert.equal(adapter.inspect(canonical).status,'invalid');
 assert.equal(adapter.inspect('unknown').status,'invalid');
});

test('singleton opening is rendered without a spurious space and checked before checksum',()=>{
 const single=row(1),m=[{accept:false,edges:[{row:single,to:1}]},{accept:false,edges:[{row:any2,to:2}]},{accept:true,edges:[]}];
 assert.deepEqual(resolveStateful(['cue','one','two'],m,t=>some(t)),{status:'unique-payload',parseCount:1,validParses:1,distinctPayloads:1,payload:'Cue. One two.'});
 const ambiguous=[{accept:true,edges:[{row:single,to:0},{row:any2,to:0}]}];
 let calls=0;
 assert.equal(resolveStateful(['one','two'],ambiguous,()=>{calls++;return some('x');},{maxParses:1}).status,'budget');
 assert.equal(calls,0);
 assert.equal(resolveStateful(['one','two'],ambiguous,t=>some(t)).status,'payload-ambiguous');
});
test('certified singleton opening roundtrips canonical and punctuation-free fixtures',()=>{
 const tokens=Array.from({length:512},(_,i)=>'w'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26));
 const cue={start:'r',nodes:{r:{accept:false,edges:[{words:['cue'],to:'e'}]},e:{accept:true,edges:[]}}};
 const pair={start:'r',nodes:{r:{accept:false,edges:[{words:tokens,to:'m'}]},m:{accept:false,edges:[{words:tokens,to:'e'}]},e:{accept:true,edges:[]}}};
 const resources={sentences:[{id:'cue',graph:cue},{id:'pair',graph:pair}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'cue',to:1,maxWords:1}]},{accept:true,edges:[{grammar:'pair',to:1,maxWords:2}]}]}]};
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources},checkBytes:2,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),adapter=createStatefulWordLayout(genome);
 for(const n of [32,33])for(const payload of ['00'.repeat(n),'ff'.repeat(n)]){
  const text=c.run('encode',[payload]).value.value;
  assert.ok(text.startsWith('Cue. '));
  assert.deepEqual(c.run('decode',[text]).value,some(payload));
  assert.deepEqual(adapter.decode(text.replaceAll('.','')),some(payload));
 }
});
