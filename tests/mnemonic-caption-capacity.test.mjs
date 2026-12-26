import test from 'node:test';
import assert from 'node:assert/strict';
import {corpusPackReferences,corpusFounders} from '../experiments/mnemonic/corpus-source-packs.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {checkLanguageInclusion,candidateStoryValidator} from '../experiments/mnemonic/grammar-language-policy.mjs';
import {constructiveCatalogue} from '../experiments/mnemonic/constructive-search.mjs';
const captionGroups=[{id:'colour',descriptors:['crimson','blue'],nouns:['lanterns','cabinets']},{id:'animate',descriptors:['sleepy'],nouns:['cats','clerks']}];
const a={id:'corpus-absurd-valency-compact-caption-test-v6',mode:'absurd',syntax:'caption-v1',groups:[],modifiers:[],captionGroups};
const b={id:'corpus-absurd-valency-compact-clause-test-v5',mode:'absurd',syntax:'compact-v2',groups:[{
 id:'things',actors:['kettles'],actions:[{id:'clean',verbs:['clean'],objects:['cups'],objectMods:[]}],imperatives:[],intransitive:['dance']}],modifiers:['rusty'],shortClauses:[]};
const h={...b,id:'corpus-absurd-valency-compact-caption-hybrid-test-v6',syntax:'compact-v3',captionGroups};
const pack={schema:'BFL-corpus-packs/1',provenance:{fixture:true},profiles:[a,b,h]};
test('caption-only and hybrid languages have exact disjoint branch counts',()=>{
 const [ca,cb,ch]=corpusPackReferences(pack),g=compileCountedGrammar(ca.id,ca.graph),base=compileCountedGrammar(cb.id,cb.graph),hybrid=compileCountedGrammar(ch.id,ch.graph);
 assert.equal(g.rows.length,1);assert.equal(g.rows[0].words,2);assert.equal(g.rows[0].capacity,6n);
 assert.equal(hybrid.rows.find(r=>r.words===2).capacity,base.rows.find(r=>r.words===2).capacity+6n);
 assert.ok(checkLanguageInclusion(ca.graph,[ch.graph]).included);assert.ok(checkLanguageInclusion(cb.graph,[ch.graph]).included);
 for(const row of hybrid.rows)for(let rank=0n;rank<row.capacity;rank++)assert.equal(row.rankWords(row.unrankWords(rank)),rank);
 const [cap,clause,both]=corpusFounders(pack).map(f=>candidateStoryValidator(f.build(),pack,'valency'));
 assert.ok(cap('Crimson lanterns.'));assert.ok(!cap('Sleepy lanterns.'));assert.ok(!cap('Kettles dance.'));
 assert.ok(clause('Kettles dance.'));assert.ok(!clause('Crimson lanterns.'));
 assert.ok(both('Crimson lanterns. Kettles dance.'));
 assert.equal(constructiveCatalogue(pack).filter(f=>f.id.startsWith(a.id)).length,4);
});
test('caption marker and root collisions fail closed',()=>{
 const copy=()=>JSON.parse(JSON.stringify(pack));let x=copy();x.profiles[2].captionGroups[0].descriptors.push('kettles');
 assert.throws(()=>corpusPackReferences(x),/Overlapping outgoing token/);
 x=copy();x.profiles[2].syntax='compact-v2';assert.throws(()=>corpusPackReferences(x),/Caption groups require/);
 x=copy();x.profiles[0].groups=b.groups;assert.throws(()=>corpusPackReferences(x),/Caption-only profile/);
});
