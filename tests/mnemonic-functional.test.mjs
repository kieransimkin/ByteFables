import test from 'node:test';
import assert from 'node:assert/strict';
import { compileProgram, CandidateFault, canonicalJSON } from '../experiments/mnemonic/functional-ir.mjs';
import { compileGenome, validateCandidate, syntheticFixtures } from '../experiments/mnemonic/functional-genome.mjs';
import { makeSeed, MAPPINGS } from '../experiments/mnemonic/functional-seeds.mjs';
import { mutateAST, crossoverAST, mutateGrammar, randomSource, evolve } from '../experiments/mnemonic/evolve-functional.mjs';
import { analyse, typedCrossover, growAST, growFunction, mutateStructure, crossoverResources } from '../experiments/mnemonic/functional-genetics.mjs';
import { verifyConstruction } from '../experiments/mnemonic/functional-certificate.mjs';
const n=value=>({op:'nat',value:String(value)}),v=name=>({op:'var',name}),p=(name,...args)=>({op:'prim',name,args}),c=(name,...args)=>({op:'call',name,args});
const fn=(name,params,returns,body)=>({name,params,returns,body});
const host={id:'fixture',sha256:()=>{throw Error('unexpected');},story:()=>{throw Error('unexpected');}};
test('general recursion computes factorial; mutual recursion and immutable list matching',()=>{
 const factorial=fn('factorial',[{name:'x',type:'nat'}],'nat',{op:'if',test:p('natEq',v('x'),n(0)),then:n(1),else:p('mul',v('x'),c('factorial',p('sub',v('x'),n(1))))});
 const even=fn('even',[{name:'x',type:'nat'}],'bool',{op:'if',test:p('natEq',v('x'),n(0)),then:{op:'bool',value:true},else:c('odd',p('sub',v('x'),n(1)))});
 const odd=fn('odd',[{name:'x',type:'nat'}],'bool',{op:'if',test:p('natEq',v('x'),n(0)),then:{op:'bool',value:false},else:c('even',p('sub',v('x'),n(1)))});
 const sum=fn('sum',[{name:'xs',type:['list','nat']}],'nat',{op:'matchList',value:v('xs'),empty:n(0),head:'h',tail:'t',nonempty:p('add',v('h'),c('sum',v('t')))});
 const program={functions:[factorial,even,odd,sum]};
 const vm=compileProgram(program,host);
 assert.equal(vm.run('factorial',[10n]).value,3628800n);
 assert.equal(vm.run('even',[11n]).value,false);assert.equal(vm.run('odd',[11n]).value,true);
 const a=[1n,2n,3n];assert.equal(vm.run('sum',[a]).value,6n);assert.deepEqual(a,[1n,2n,3n]);
 factorial.body=n(0);assert.equal(vm.run('factorial',[5n]).value,120n);
});
test('nonterminating, ill-typed and unknown primitive programs are rejected',()=>{
 const loop={functions:[fn('loop',[],'nat',c('loop'))]};
 assert.throws(()=>compileProgram(loop,host,{fuel:20}).run('loop',[]),e=>e instanceof CandidateFault&&e.code==='resource');
 assert.throws(()=>compileProgram({functions:[fn('bad',[],'nat',{op:'bool',value:true})]},host),/Expected/);
 assert.throws(()=>compileProgram({functions:[fn('bad',[],'nat',p('exec'))]},host),/Unknown/);
 assert.throws(()=>compileProgram({functions:[fn('bad',[],'nat',p('pow2',n(999999)))]},host).run('bad',[]),/Exponent/);
});
test('all mapping seeds recover bytes and reject malformed inputs',()=>{
 for(const mapping of MAPPINGS){
  const g=makeSeed({mapping}),r=validateCandidate(g,{samples:0});
  assert.equal(r.status,'tested',JSON.stringify(r));assert.equal(r.tests,12);
 }
 const alternate=validateCandidate(makeSeed({mode:'alternating',filter:'clear'}),{samples:0});
 assert.equal(alternate.status,'tested',JSON.stringify(alternate));
});
test('invalid candidates cannot enter fitness population',()=>{
 const g=makeSeed();const bad=JSON.parse(JSON.stringify(g));
 bad.program.functions.find(f=>f.name==='decode').body={op:'none',item:'bytes'};
 const r=validateCandidate(bad,{samples:0});assert.equal(r.status,'rejected');assert.equal(r.code,'roundtrip');
 const badType=JSON.parse(JSON.stringify(g));badType.program.functions.find(f=>f.name==='decode').body=n(0);
 assert.equal(validateCandidate(badType,{samples:0}).code,'type');
 const badGrammar=JSON.parse(JSON.stringify(g));const s=badGrammar.resources.stories[0].states[0];s.edges.push({...s.edges[0]});
 assert.equal(validateCandidate(badGrammar,{samples:0}).code,'grammar');
 const c=compileGenome(g);const x=syntheticFixtures(0)[0];const out=c.run('encode',[x]).value;
 g.program.functions.length=0;assert.deepEqual(c.run('encode',[x]).value,out);
});
test('genetic operations preserve parent and produce deterministic data',()=>{
 const a=makeSeed(),b=makeSeed({mapping:'spread'}),before=canonicalJSON(a);
 for(const op of [r=>mutateAST(a,r),r=>mutateGrammar(a,r),r=>crossoverAST(a,b,r)]){
  assert.equal(canonicalJSON(op(randomSource(99))),canonicalJSON(op(randomSource(99))));
 }
 assert.equal(canonicalJSON(a),before);
});
test('small evolutionary run selects only tested genomes and reports holdout',()=>{
 const r=evolve({seed:99,generations:1,population:2,samples:0});
 assert.ok(r.finalists.length);assert.ok(r.finalists.every(f=>f.report.status==='tested'));
 assert.ok(r.finalists.every(f=>f.holdout.status==='tested'||f.holdout.status==='rejected'));
});

test('typed genetic growth and crossover generate well-typed recursive programs',()=>{
 const a=makeSeed(),b=makeSeed({mapping:'reverse-spread'}),before=canonicalJSON(a);
 const sites=analyse(a).sites;
 assert.ok(sites.some(s=>s.type==='nat'&&s.scope.some(([n,t])=>n==='size'&&t==='nat')));
 for(let i=0;i<30;i++){
  for(const g of [typedCrossover(a,b,randomSource(i)),growAST(a,randomSource(i)),growFunction(a,randomSource(i))])compileProgram(g.program,{});
 }
 assert.equal(canonicalJSON(a),before);
 assert.equal(canonicalJSON(mutateStructure(a,randomSource(4))),canonicalJSON(mutateStructure(a,randomSource(4))));
 assert.equal(canonicalJSON(crossoverResources(a,b,randomSource(4))),canonicalJSON(crossoverResources(a,b,randomSource(4))));
});
test('validation fixtures cannot bypass any supported size or boundary case',()=>{
 const g=makeSeed();
 assert.equal(validateCandidate(g,{fixtures:[]}).code,'contract');
 assert.equal(validateCandidate(g,{fixtures:syntheticFixtures(0).slice(1)}).code,'contract');
});

test('construction verification is separate from sampled validity',()=>{
 for(const mapping of MAPPINGS){
  const g=makeSeed({mapping}),r=verifyConstruction(g);
  assert.equal(r.status,'construction-verified',JSON.stringify(r));
  assert.equal(r.checksumBits,32);
  assert.ok(BigInt(r.capacity)>=BigInt(r.frameCount));
 }
 const g=makeSeed();
 g.program.functions.find(f=>f.name==='decode').body={op:'none',item:'bytes'};
 assert.equal(verifyConstruction(g).status,'unproved');
 const invalid=makeSeed();invalid.resources.stories[0].states[0].edges.length=0;
 assert.equal(verifyConstruction(invalid).status,'unproved');
});
