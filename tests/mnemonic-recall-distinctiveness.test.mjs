import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreRecallDistinctiveness,LEXICAL_OBJECTIVES} from '../experiments/mnemonic/lexical-fitness.mjs';
import {OBJECTIVES,objectiveValue} from '../experiments/mnemonic/quality-model.mjs';
const entry=phones=>({zipf:4,sensory:null,syllables:1,phones});
const table={schema:'BFL-lexical-evidence/0',provenance:{fixture:true},words:{
 cat:entry(['K AE T']),bat:entry(['B AE T']),at:entry(['AE T']),
 moon:entry(['M UW N']),fish:entry(['F IH SH']),pear:entry(['P EH R']),pair:entry(['P EH R'])
}};
test('known distinct words outrank near-phone, homophone, repeated or unknown words',()=>{
 const a=scoreRecallDistinctiveness(table,'Cat moon. Fish pear.');
 assert.equal(a.recallDistinctiveness,1);
 const b=scoreRecallDistinctiveness(table,'Cat bat. Moon at.');
 assert.equal(b.withinStoryNearPhoneFraction,.75);
 assert.equal(b.recallDistinctiveness,.25);
 const c=scoreRecallDistinctiveness(table,'Moon fish. Moon unknown.');
 assert.equal(c.crossClauseRepeatFraction,.5);
 assert.equal(c.pronunciationCoverage,.75);
 assert.equal(c.recallDistinctiveness,.25);
 const d=scoreRecallDistinctiveness(table,'Pear moon.',new Set(['pear','pair']));
 assert.equal(d.vocabularyHomophoneFraction,.5);
 assert.equal(d.recallDistinctiveness,.5);
 assert.equal(scoreRecallDistinctiveness(table,'Pear pair.').recallDistinctiveness,0);
 assert.ok(LEXICAL_OBJECTIVES.includes('recallDistinctiveness'));
 assert.ok(OBJECTIVES.includes('recallDistinctiveness'));
 assert.equal(objectiveValue(a,'recallDistinctiveness'),1);
});
