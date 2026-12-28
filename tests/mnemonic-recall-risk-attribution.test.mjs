import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreRecallDistinctiveness} from '../experiments/mnemonic/lexical-fitness.mjs';
import {summarizeRiskMasks,summarizeRiskStories,pairedRiskDifferences} from '../experiments/mnemonic/recall-risk-attribution.mjs';
const entry=phones=>({zipf:4,sensory:null,syllables:1,phones});
const table={schema:'BFL-lexical-evidence/0',provenance:{fixture:true},words:{pear:entry(['P EH R']),pair:entry(['P EH R']),moon:entry(['M UW N'])}};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
test('overlapping flags account for each occurrence only once and leave old score unchanged',()=>{
 const text='Pear pair. Pear moon. Unknown.';
 const confusable=new Set(['pear','pair']);
 const old=scoreRecallDistinctiveness(table,text,confusable);
 const {riskAttribution:r,...same}=scoreRecallDistinctiveness(table,text,confusable,{includeRiskAttribution:true});
 assert.deepEqual(same,old);assert.equal(r.tokens,5);
 assert.equal(r.masks[14],2); // pear: near + repeat + homophone
 assert.equal(r.masks[10],1); // pair: near + homophone
 assert.equal(r.masks[1],1);assert.equal(r.masks[0],1);
 close(r.clear,.2);close(r.penalty,.8);
 close(r.marginal.nearPhones,.6);close(r.marginal.crossClauseRepeat,.4);close(r.marginal.vocabularyHomophone,.6);
 close(r.allocated.nearPhones,2/15+1/10);close(r.allocated.crossClauseRepeat,2/15);
 close(r.allocated.missingPronunciation,.2);close(Object.values(r.allocated).reduce((a,b)=>a+b,0),r.penalty);
 assert.equal(r.exclusive.nearPhones,0);
});
test('equal-story summary does not overweight a longer story; width and alignment retained',()=>{
 const masks=(clear,bad)=>[clear,bad,...Array(14).fill(0)];
 const row=(bytes,fixture,c,b)=>({bytes,fixture,tokens:c+b,masks:masks(c,b)});
 const a=[row(32,'32:0',1,1),row(32,'32:1',9,1),row(33,'33:0',3,1)];
 const b=[row(32,'32:0',2,0),row(32,'32:1',8,2),row(33,'33:0',2,2)];
 close(summarizeRiskStories(a.slice(0,2)).penalty,.3);
 const d=pairedRiskDifferences(a,b);
 close(d[32].deltaRecallDistinctiveness,.2);close(d[33].deltaRecallDistinctiveness,-.25);
 close(d[32].deltaAllocated.missingPronunciation,-.2);
 assert.throws(()=>pairedRiskDifferences(a,[b[1],b[0],b[2]]));
 assert.throws(()=>summarizeRiskMasks(Array(16).fill(0)));
 assert.throws(()=>summarizeRiskMasks([1,2]));
});
