import test from 'node:test';
import assert from 'node:assert/strict';
import { corpusPackReferences,corpusFounders } from '../experiments/mnemonic/corpus-source-packs.mjs';
import { compileCountedGrammar } from '../experiments/mnemonic/counted-grammar.mjs';
import { qualifyLanguage,referenceStoryAccepted,mutateReferenceLanguage,candidateStoryValidator } from '../experiments/mnemonic/grammar-language-policy.mjs';
import { compileGenome,validateCandidate,syntheticFixtures } from '../experiments/mnemonic/functional-genome.mjs';
import { verifyConstruction } from '../experiments/mnemonic/functional-certificate.mjs';
import { randomSource,createEvolutionSession,restoreEvolutionSession } from '../experiments/mnemonic/evolve-functional.mjs';
import { trainDefaultQuality } from '../experiments/mnemonic/quality-fitness.mjs';

const fixture=()=>({schema:'BFL-corpus-packs/1',provenance:{source:'test fixture'},profiles:[{
 id:'corpus-absurd-valency-test-v1',mode:'absurd',modifiers:['rusty','purple'],
 groups:[{id:'things',actors:['kettles','chairs','lamps','boots'],actions:[
 {id:'advice',verbs:['advised','lectured'],objects:['clerks','auditors'],objectMods:['careful']},
 {id:'reaction',verbs:['startled','amused'],objects:['cats','mice'],objectMods:['sleepy']}
 ]}]}]});
const bigFixture=()=>{
 const p=fixture(),g=p.profiles[0].groups[0];
 g.actors.push('tables','plates','cups','mugs','bells','clocks','shoes','vases');
 p.profiles[0].modifiers.push('green','bright','small','golden');
 g.actions[0].verbs.push('greeted','warned','thanked','reminded','persuaded','encouraged');
 g.actions[0].objects.push('teachers','nurses','bakers','doctors','singers','painters');
 g.actions[0].objectMods.push('curious','nervous','happy');
 g.actions[1].verbs.push('alarmed','frightened','surprised','shocked','confused','delighted');
 g.actions[1].objects.push('dogs','birds','rabbits','foxes','wolves','owls');
 g.actions[1].objectMods.push('tiny','hungry','wild');
 return p;
};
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
 const p=bigFixture(),g=corpusFounders(p)[0].build();
 assert.equal(verifyConstruction(g).status,'construction-verified');
 const r=validateCandidate(g,{samples:1,validateStory:s=>referenceStoryAccepted(s,p)});
 assert.equal(r.status,'tested',JSON.stringify(r));
 const c=compileGenome(JSON.parse(JSON.stringify(g)));
 for(const x of syntheticFixtures(0)){
  const out=c.run('encode',[x]).value;
  assert.equal(c.run('decode',[out.value]).value.value,x);
 }
});

test('valency-only search uses only supplied founders and actual candidate sentence resources',()=>{
 const p=bigFixture(),g=corpusFounders(p)[0].build(),v=candidateStoryValidator(g,p,'valency');
 assert.ok(v('Kettles advised clerks.'));
 assert.equal(v('Kettles advised cats.'),false);
 assert.equal(qualifyLanguage(g,'valency',p).status,'reference-qualified');
 const non=JSON.parse(JSON.stringify(g));non.resources.sentences[0].id='absurd';
 assert.equal(qualifyLanguage(non,'valency',p).status,'rejected');
 const qualityTraining=trainDefaultQuality();qualityTraining.model.corpusPacks=p;
 const options={languagePolicy:'valency',mode:'absurd',samples:0,population:2,qualityTraining};
 const session=createEvolutionSession(options),state=session.snapshot();
 assert.deepEqual(state.founders.map(f=>f.id),['corpus-absurd-valency-test-v1']);
 assert.equal(state.founders[0].status,'tested');
 assert.deepEqual(restoreEvolutionSession(state,{qualityTraining}).snapshot(),state);
 assert.throws(()=>createEvolutionSession({languagePolicy:'valency'}),/requires.*v1/);
 assert.ok(session.step());assert.ok(session.finish().finalists.length);
});
