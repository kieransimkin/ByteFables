import test from 'node:test';
import assert from 'node:assert/strict';
import { graphDefinition, researchGraphDefinition } from '../experiments/mnemonic/conditional-profiles.mjs';
import { compileCountedGrammar } from '../experiments/mnemonic/counted-grammar.mjs';
import { evaluateExpansion, readProposals } from '../experiments/mnemonic/evaluate-expansion.mjs';
const proposal=(word,tag,similarity)=>({word,role:'nouns',status:'needs-review',morphology:'wordnet-base-match',pronunciation:'cmudict-exact-spelling',suggestions:[{tag,similarity}]});
const rows=[proposal('bookends','absurd:personification:actor',0.8),proposal('briefcases','diligent:records:documents:object',0.9),proposal('knickknacks','absurd:personification:actor',0.2)];
test('review-only expansion preserves original graph and filters by global first tag',()=>{
 const id='absurd-conditional-en-gb',before=JSON.stringify(graphDefinition(id));
 const r=researchGraphDefinition(id,rows,0.5);
 assert.deepEqual(r.added.map(x=>x.word),['bookends']);
 assert.equal(JSON.stringify(graphDefinition(id)),before);
 const p=compileCountedGrammar('expansion',r.spec);
 assert.notEqual(p.rows.find(r=>r.words===3).rankWords(['bookends','interrogated','judges']),null);
 assert.equal(compileCountedGrammar('original',graphDefinition(id)).rows.find(r=>r.words===3).rankWords(['bookends','interrogated','judges']),null);
 assert.throws(()=>researchGraphDefinition(id,[{...rows[0],status:'approved'}]),/Invalid research proposal/);
});
test('candidate search runs across both styles and all four sizes',()=>{
 const result=evaluateExpansion(rows);
 assert.equal(result.length,6);
 assert.ok(result.every(r=>r.capacities.length===8&&r.capacities.every(c=>c.candidateWords<=c.baselineWords)));
 const raw=[{type:'provenance',model:'semantic-centroid-v0',stats:{proposals:rows.length}},...rows].map(r=>JSON.stringify(r)).join('\n');
 assert.deepEqual(readProposals(raw).proposals,rows);
 assert.throws(()=>readProposals(raw+'\n'+JSON.stringify(rows[0])),/Invalid proposal provenance/);
});
