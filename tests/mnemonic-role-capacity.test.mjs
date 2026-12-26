import test from 'node:test';
import assert from 'node:assert/strict';
import {corpusPackReferences,corpusFounders} from '../experiments/mnemonic/corpus-source-packs.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {candidateStoryValidator,checkLanguageInclusion} from '../experiments/mnemonic/grammar-language-policy.mjs';
const p={id:'corpus-absurd-valency-compact-role-fixture-v5',mode:'absurd',syntax:'compact-v2',modifiers:['rusty'],groups:[{
 id:'objects',actors:['kettles','lamps'],actions:[{id:'clean',verbs:['clean'],objects:['cups'],objectMods:[]}],imperatives:[],intransitive:['dance','danced']}],
 shortClauses:[{id:'animal',actors:['cats'],verbs:['purr','purred']},{id:'material',actors:['water','milk'],verbs:['flows','flowed','shimmers','shimmered']}]};
test('mass subjects use independent finite agreeing verbs, not plural base verbs',()=>{
 const base=JSON.parse(JSON.stringify(p));base.id='corpus-absurd-valency-compact-role-baseline-v5';base.shortClauses.pop();
 const pack={schema:'BFL-corpus-packs/1',provenance:{fixture:true},profiles:[base,p]};
 const [a,b]=corpusPackReferences(pack);
 assert.ok(checkLanguageInclusion(a.graph,[b.graph]).included);
 const ga=compileCountedGrammar(a.id,a.graph),gb=compileCountedGrammar(b.id,b.graph);
 assert.equal(gb.rows.find(r=>r.words===2).capacity-ga.rows.find(r=>r.words===2).capacity,8n);
 const valid=candidateStoryValidator(corpusFounders(pack)[1].build(),pack,'valency');
 for(const t of ['Water flows.','Milk shimmered.','Cats purr.','Kettles dance.'])assert.ok(valid(t),t);
 for(const t of ['Water flow.','Milk dance.','Cats flows.','Rusty water flows.','Water clean cups.','Kettles shimmers.'])assert.ok(!valid(t),t);
});
