import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLexicalEvidence,scoreLexicalStory,lexicalConfusions } from '../experiments/mnemonic/lexical-fitness.mjs';
import { corpusFounders,corpusPackReferences } from '../experiments/mnemonic/corpus-source-packs.mjs';
import { qualifyLanguage,referenceStoryAccepted } from '../experiments/mnemonic/grammar-language-policy.mjs';
import { validateCandidate } from '../experiments/mnemonic/functional-genome.mjs';
import { verifyConstruction } from '../experiments/mnemonic/functional-certificate.mjs';
import { trainDefaultQuality } from '../experiments/mnemonic/quality-fitness.mjs';
import { createEvolutionSession,restoreEvolutionSession } from '../experiments/mnemonic/evolve-functional.mjs';
const row=(zipf,syllables,phones,sensory)=>({zipf,syllables,phones,sensory,normWord:null});
const table=()=>({schema:'BFL-lexical-evidence/0',provenance:{source:'test fixture'},words:{
  pears:row(4,1,['P EH R Z'],4.5),pairs:row(4.5,1,['P EH R Z'],null),applauded:row(3,2,['AH P L AO D IH D'],2),cats:row(5,1,['K AE T S'],5)
}});
const pack=()=>({schema:'BFL-corpus-packs/0',provenance:{source:'test fixture'},profiles:[{
 id:'corpus-absurd-test',mode:'absurd',modifiers:['green','small','bright','angry'],
 groups:[{id:'objects',actors:['pears','pairs','stools','pillows'],verbs:['applauded','haunted','startled','greeted'],objects:['cats','dogs','birds','mice'],objectMods:['green','small','bright','angry']}]
}]});
test('lexical evidence penalises missing words, homophones and syllable burden',()=>{
 const t=validateLexicalEvidence(table()),g=corpusFounders(pack())[0].build(),c=lexicalConfusions(t,g);
 assert.ok(c.confusable.has('pears')&&c.confusable.has('pairs'));
 const a=scoreLexicalStory(t,'Pears applauded cats.',c.confusable),b=scoreLexicalStory(t,'Pears applauded cats.');
 assert.ok(a.phonetic<b.phonetic);assert.equal(a.frequencyCoverage,1);assert.equal(a.sensoryCoverage,1);
 assert.equal(scoreLexicalStory(t,'Unknown.').familiarity,0);
 assert.equal(scoreLexicalStory(t,'Pairs.').sensory,0);
 const bad=table();bad.words.pears.sensory=99;assert.throws(()=>validateLexicalEvidence(bad),/Invalid lexical evidence/);
});
test('external source reference is explicit, qualified, and not in default language',()=>{
 const p=pack(),refs=corpusPackReferences(p),g=corpusFounders(p)[0].build();
 assert.equal(refs.length,1);
 assert.equal(referenceStoryAccepted('Pairs haunted cats.',p),true);
 assert.equal(referenceStoryAccepted('Pairs haunted cats.'),false);
 assert.equal(qualifyLanguage(g,'reference',p).status,'reference-qualified');
 assert.equal(qualifyLanguage(g).status,'rejected');
 assert.equal(verifyConstruction(g).status,'construction-verified');
 const r=validateCandidate(g,{samples:0,validateStory:s=>referenceStoryAccepted(s,p)});
 assert.equal(r.status,'tested',JSON.stringify(r));
 const invalid=pack();invalid.profiles[0].groups[0].actors.push('green');assert.throws(()=>corpusPackReferences(invalid));
});
test('lexical objectives require evidence and resume binds exact pack and table',()=>{
 assert.throws(()=>createEvolutionSession({objectives:['familiarity']}),/require.*evidence/);
 const qualityTraining=trainDefaultQuality();
 qualityTraining.model.lexicalEvidence=table();qualityTraining.model.corpusPacks=pack();
 const options={mode:'absurd',population:2,samples:0,objectives:['familiarity','sensory','phonetic'],qualityTraining};
 const session=createEvolutionSession(options),state=session.snapshot();
 assert.ok(state.founders.some(f=>f.id==='corpus-absurd-test'&&f.status==='tested'));
 assert.deepEqual(restoreEvolutionSession(state,{qualityTraining}).snapshot(),state);
 const changed=JSON.parse(JSON.stringify(qualityTraining));changed.model.lexicalEvidence.words.pears.zipf=4.1;
 assert.throws(()=>restoreEvolutionSession(state,{qualityTraining:changed}),/model mismatch/);
 assert.ok(session.step());const report=session.finish();
 assert.ok(report.lineageFinalists.some(f=>f.family==='corpus-source'));
 assert.ok(report.finalists.every(f=>Object.values(f.heldOutQuality.objectiveValues).every(v=>v>=0&&v<=1)));
});
