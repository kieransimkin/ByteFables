import test from 'node:test';
import assert from 'node:assert/strict';
import { corpusPackReferences,corpusFounders } from '../experiments/mnemonic/corpus-source-packs.mjs';
import { compileCountedGrammar } from '../experiments/mnemonic/counted-grammar.mjs';
import { qualifyLanguage,referenceStoryAccepted,mutateReferenceLanguage } from '../experiments/mnemonic/grammar-language-policy.mjs';
import { compileGenome,validateCandidate,syntheticFixtures } from '../experiments/mnemonic/functional-genome.mjs';
import { verifyConstruction } from '../experiments/mnemonic/functional-certificate.mjs';
import { randomSource } from '../experiments/mnemonic/evolve-functional.mjs';

const fixture=()=>({schema:'BFL-corpus-packs/1',provenance:{source:'test fixture'},profiles:[{
 id:'corpus-absurd-valency-test-v1',mode:'absurd',modifiers:['rusty','purple'],
 groups:[{id:'things',actors:['kettles','chairs','lamps','boots'],actions:[
 {id:'advice',verbs:['advised','lectured'],objects:['clerks','auditors'],objectMods:['careful']},
 {id:'reaction',verbs:['startled','amused'],objects:['cats','mice'],objectMods:['sleepy']}
 ]}]}]});
const accepts=(g,ws)=>compileCountedGrammar('valency-test',g).rows.some(r=>r.rankWords(ws)!==null);
test('valency graph ranks disjoint actions and their target/modifier combinations exactly',()=>{
 const p=fixture(),g=corpusPackReferences(p)[0].graph;
 assert.equal(accepts(g,['kettles','advised','clerks']),true);
 assert.equal(accepts(g,['kettles','advised','cats']),false);
 assert.equal(accepts(g,['kettles','advised','sleepy','clerks']),false);
 assert.equal(accepts(g,['kettles','startled','sleepy','mice']),true);
 const rows=compileCountedGrammar('valency-test',g).rows;
 assert.deepEqual(rows.map(r=>[r.words,r.capacity]),[[3,32n],[4,96n],[5,64n]]);
 for(const row of rows)for(let i=0n;i<row.capacity;i++)assert.equal(row.rankWords(row.unrankWords(i)),i);
 const bad=fixture();bad.profiles[0].groups[0].actions[1].verbs.push('advised');
 assert.throws(()=>corpusPackReferences(bad),/Overlapping outgoing token/);
});
test('strict reference resource cannot broaden into other same-style languages',()=>{
 const p=fixture(),g=corpusFounders(p)[0].build(),s=g.resources.sentences[0];
 assert.equal(qualifyLanguage(g,'reference',p).status,'reference-qualified');
 assert.equal(qualifyLanguage(g).status,'rejected');
 // These terms also occur in the existing authored absurd grammar; the
 // strict resource cannot use a same-style fallback for added paths.
 const actionNode=s.graph.nodes['g0-o0'];
 actionNode.edges[0].words.push('cats');
 const result=qualifyLanguage(g,'reference',p);
 assert.equal(result.status,'rejected');assert.match(result.witness,/advised cats|lectured cats/);
 const original=corpusFounders(p)[0].build();
 for(let i=0;i<30;i++){
  const child=mutateReferenceLanguage(original,randomSource(i*719+31),p);
  assert.equal(qualifyLanguage(child,'reference',p).status,'reference-qualified');
 }
});
test('new pack compiles into reversible BFL without external recovery data',()=>{
 const p=fixture(),g=corpusFounders(p)[0].build();
 assert.equal(verifyConstruction(g).status,'construction-verified');
 const r=validateCandidate(g,{samples:1,validateStory:s=>referenceStoryAccepted(s,p)});
 assert.equal(r.status,'tested',JSON.stringify(r));
 const c=compileGenome(JSON.parse(JSON.stringify(g)));
 for(const x of syntheticFixtures(0)){
  const out=c.run('encode',[x]).value;
  assert.equal(c.run('decode',[out.value]).value.value,x);
 }
});
