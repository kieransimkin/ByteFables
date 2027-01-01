import test from 'node:test';
import assert from 'node:assert/strict';
import {PACK,GOALS,PROGRESS,SETBACKS,COMPACT,sceneResources,schedule,fixture,expandContext,storyCoverage} from '../experiments/mnemonic/glimmerfable-persistent-context.mjs';
import {sceneResources as parent,fixture as oldFixture} from '../experiments/mnemonic/glimmerfable-coordinated-objects.mjs';
import {traceFor,counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {compileGenome,LARGE_SCHEMA} from '../experiments/mnemonic/functional-genome.mjs';
import {makeFixedSeed,makeExactLengthProgram} from '../experiments/mnemonic/functional-founders.mjs';
import {makeSeed} from '../experiments/mnemonic/functional-seeds.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
import {canonicalJSON} from '../experiments/mnemonic/functional-ir.mjs';
const cap=s=>s[0].toUpperCase()+s.slice(1)+'.';
function parts(s){
 const goal=GOALS.scenes.find(x=>x.id===s.id),f=PROGRESS.scenes.find(x=>x.id===s.id),p=SETBACKS.scenes.find(x=>x.id===s.id).pairs[0],short=COMPACT.scenes.find(x=>x.id===s.id);
 return [cap(goal.opening.join(' ')),cap(['then',PACK.aliases[s.characters[0]],p[2],short.adjectives[0].adjective,p[3],'and',...f.actions[0]].join(' ')),cap(short.closing.join(' '))];
}
test('exact schedules and conservative resource ceilings',()=>{
 const r=sceneResources(),p=parent();
 assert.equal(r.sentences.length,88);assert.equal(r.stories[0].states.length,82);
 assert.deepEqual(r.sentences.filter(s=>!/-named-|-implicit-/.test(s.id)),p.sentences.filter(s=>!s.id.endsWith('-action')));
 const a=counts(p,40),b=counts(r,40);assert.ok(b.every((n,i)=>n>=a[i]));
 assert.deepEqual(schedule(),[80,82,495,510]);
 const source=makeSeed({checkBytes:4});
 // Full resource may hit the earlier JSON-size guard. Exercise the count
 // guard separately with a small, otherwise valid resource roster.
 assert.throws(()=>compileGenome({...source,resources:r}),/Genome exceeds 1 MB|Resource count exceeded/);
 const graph={start:'root',nodes:{root:{accept:false,edges:[{words:['word'],to:'end'}]},end:{accept:true,edges:[]}}};
 const small={sentences:Array.from({length:17},(_,i)=>({id:'guard-'+i,graph})),stories:[{id:'story',states:[{accept:false,edges:[{grammar:'guard-0',to:1,maxWords:1}]},{accept:true,edges:[]}]}]};
 assert.throws(()=>compileGenome({...source,resources:small}),/Resource count exceeded/);
 assert.ok(compileGenome({...source,schema:LARGE_SCHEMA,resources:r}));
});
test('all actor contexts bind, switch and reset; explicit parent paths retained',()=>{
 const r=sceneResources(),trace=traceFor(r),old=traceFor(parent());
 for(const s of PACK.scenes){
  const [entry,step,end]=parts(s),suffix=[s.verbs[0],s.objects[0]].join(' '),ellipsis=cap(suffix);
  for(const [i,id] of s.characters.entries()){
   const actor=PACK.aliases[id],other=PACK.aliases[s.characters[(i+1)%4]];
   const named=cap(actor+' '+suffix),switched=cap(other+' '+suffix);
   const story=[entry,named,ellipsis,switched,ellipsis,step,named,ellipsis,end].join(' ');
   const expanded=[entry,named,named,switched,switched,step,named,named,end].join(' ');
   assert.ok(trace(story));assert.ok(trace(expanded));assert.ok(old(expanded));assert.equal(old(story),null);
   assert.deepEqual(expandContext(story,trace),{text:expanded,implicitClauses:3});
   const row=storyCoverage(story,trace);assert.equal(row.implicitClauses,3);assert.ok(row.characterIds.includes(id));assert.equal(row.setbackRecovered,true);
   assert.equal(trace([entry,ellipsis,step,end].join(' ')),null);
   assert.equal(trace([entry,named,step,ellipsis,end].join(' ')),null);
   assert.equal(trace([entry,named,ellipsis,end].join(' ')),null);
  }
 }
});
test('literal capacity certificate rejects tampering without changing default AST',()=>{
 const r=sceneResources(),source={...makeSeed({checkBytes:4}),schema:LARGE_SCHEMA,resources:r};
 const g=makeFixedSeed({source,checkBytes:4,multiplier:17,placement:'prefix',spread:true,literalCapacity:true});
 assert.equal(verifyConstruction(g).status,'construction-verified');
 const bad=structuredClone(g),table=bad.program.functions.find(f=>f.name==='capacityFor');
 table.body.then.value=(BigInt(table.body.then.value)+1n).toString();
 assert.equal(verifyConstruction(bad).status,'unproved');
 const c=compileGenome(g);
 for(const n of [32,33,256,264]){
  const payload='01'.repeat(n),encoded=c.run('encode',[payload]).value;
  assert.equal(encoded.tag,'some');assert.deepEqual(c.run('decode',[encoded.value]).value,{tag:'some',value:payload});
 }
 const wordSchedule=[80,82,495,510];
 assert.equal(canonicalJSON(makeExactLengthProgram({wordSchedule,spread:true})),canonicalJSON(makeExactLengthProgram({wordSchedule,spread:true,capacities:null})));
 for(const n of [32,33])for(let i=0;i<64;i++)assert.equal(fixture(n,i),oldFixture(n,i));
});
