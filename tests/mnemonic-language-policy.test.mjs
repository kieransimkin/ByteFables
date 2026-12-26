import test from 'node:test';
import assert from 'node:assert/strict';
import { compileCountedGrammar } from '../experiments/mnemonic/counted-grammar.mjs';
import { checkLanguageInclusion,qualifyLanguage,referenceGraphs,referenceStoryAccepted,unionLanguage,mutateReferenceLanguage } from '../experiments/mnemonic/grammar-language-policy.mjs';
import { makeSeed } from '../experiments/mnemonic/functional-seeds.mjs';
import { founderCatalogue,makeDenseDiligentSeed,makeDenseSeed } from '../experiments/mnemonic/functional-founders.mjs';
import { validateCandidate } from '../experiments/mnemonic/functional-genome.mjs';
import { evaluateGenome } from '../experiments/mnemonic/candidate-evaluation.mjs';
import { trainDefaultQuality } from '../experiments/mnemonic/quality-fitness.mjs';
import { denseDiligentVocabulary } from '../experiments/mnemonic/dense-diligent.mjs';
import { randomSource } from '../experiments/mnemonic/evolve-functional.mjs';

const graph=(actors,verbs,objects)=>({start:'s',nodes:{s:{accept:false,edges:[{words:actors,to:'a'}]},a:{accept:false,edges:[{words:verbs,to:'b'}]},b:{accept:false,edges:[{words:objects,to:'e'}]},e:{accept:true,edges:[]}}});
test('language inclusion covers union of references, and produces concrete counterexample',()=>{
 const a=graph(['cats'],['chased'],['mice']),b=graph(['dogs'],['chased'],['mice']),both=graph(['cats','dogs'],['chased'],['mice']);
 assert.equal(checkLanguageInclusion(both,[a,b]).included,true);
 const bad=checkLanguageInclusion(both,[a]);
 assert.equal(bad.included,false);assert.equal(bad.witness,'dogs chased mice');
 const fragment=graph(['cats'],['chased'],['mice']);fragment.nodes.a.accept=true;
 assert.equal(checkLanguageInclusion(fragment,[a]).witness,'cats');
 const union=unionLanguage(a,b),pack=compileCountedGrammar('union-test',union);
 assert.equal(pack.rows[0].capacity,2n);assert.equal(checkLanguageInclusion(union,[a,b]).included,true);
 assert.throws(()=>checkLanguageInclusion(both,[a,b],{maxWork:1}),/budget/);
});
test('every founder resource is contained in declared reference languages',()=>{
 for(const row of founderCatalogue()){
  const result=qualifyLanguage(row.build());
  assert.equal(result.status,'reference-qualified',row.id+': '+JSON.stringify(result));
 }
 assert.equal(referenceStoryAccepted('Kettles applauded penguins. Auditors checked records.'),true);
 assert.equal(referenceStoryAccepted('Curious. Jealous.'),false);
 assert.equal(referenceStoryAccepted('Kettles applauded.'),false);
 assert.equal(referenceStoryAccepted('Auditors checked dated.'),false);
});
test('premature acceptance is rejected universally before sampled scoring',()=>{
 const g=makeDenseSeed(),s=g.resources.sentences[0];
 s.graph.nodes.verb.accept=true;
 assert.equal(qualifyLanguage(g).status,'rejected');
 const model=trainDefaultQuality().model,result=evaluateGenome(g,{model,goals:['cool'],requireConstruction:true});
 assert.equal(result.failure.code,'language');assert.ok(result.failure.witness);
 assert.equal(qualifyLanguage(g,'open').status,'open-research');
});
test('reference-aware pruning/union mutations do not invent unqualified paths',()=>{
 const parent=makeDenseSeed(),before=JSON.stringify(parent);
 for(let i=0;i<50;i++){
  const child=mutateReferenceLanguage(parent,randomSource(i*1234567+23));
  assert.equal(qualifyLanguage(child).status,'reference-qualified',JSON.stringify(qualifyLanguage(child)));
 }
 assert.equal(JSON.stringify(parent),before);
});
test('dense diligent alternatives retain exact byte recovery and grammatical qualification',()=>{
 const v=denseDiligentVocabulary(),actors=v.groups.flatMap(g=>g.actors);
 assert.equal(new Set(actors).size,actors.length);
 for(const triplesOnly of [true,false]){
  const genome=makeDenseDiligentSeed({triplesOnly});
  const result=validateCandidate(genome,{samples:1,validateStory:referenceStoryAccepted});
  assert.equal(result.status,'tested',JSON.stringify(result));assert.equal(qualifyLanguage(genome).status,'reference-qualified');
 }
});

test('large single-reference equivalence ignores rank order and state names without accepting changed languages',()=>{
 const a=graph(['cats','dogs'],['chased'],['mice','birds']);
 const b={start:'root',nodes:{root:{accept:false,edges:[{words:['dogs'],to:'v'},{words:['cats'],to:'v2'}]},v:{accept:false,edges:[{words:['chased'],to:'o'}]},v2:{accept:false,edges:[{words:['chased'],to:'o'}]},o:{accept:false,edges:[{words:['birds','mice'],to:'end'}]},end:{accept:true,edges:[]}}};
 const opts={large:true,maxWork:1000};
 const equal=checkLanguageInclusion(a,[b],opts);
 assert.equal(equal.included,true);assert.equal(equal.method,'exact-suffix-equivalence');
 assert.equal(checkLanguageInclusion(b,[a],opts).included,true);
 b.nodes.o.edges[0].words=['birds'];
 const bad=checkLanguageInclusion(a,[b],opts);
 assert.equal(bad.included,false);assert.equal(bad.witness,'cats chased mice');
 assert.equal(checkLanguageInclusion(b,[a],opts).included,true);
 assert.throws(()=>checkLanguageInclusion(a,[b],{large:true,maxWork:1}),/budget/);
});
