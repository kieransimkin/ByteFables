import test from 'node:test';
import assert from 'node:assert/strict';
import { corpusPackReferences,corpusFounders } from '../experiments/mnemonic/corpus-source-packs.mjs';
import { compileCountedGrammar } from '../experiments/mnemonic/counted-grammar.mjs';
import { checkLanguageInclusion, candidateStoryValidator,qualifyLanguage } from '../experiments/mnemonic/grammar-language-policy.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
const p={id:'corpus-absurd-valency-fixture-v2',mode:'absurd',modifiers:['rusty'],groups:[{id:'things',actors:['kettles','lamps'],
 actions:[{id:'clean',verbs:['clean','cleaned'],objects:['cups','bowls'],objectMods:['dirty']}]}]};
const q=copy(p);q.id='corpus-absurd-valency-compact-fixture-v3';q.syntax='compact-v1';
Object.assign(q.groups[0],{imperatives:[{id:'clean',verbs:['clean'],objects:['cups','bowls'],objectMods:['dirty']}],intransitive:['dance','sing'],
 singular:{actors:['kettle','lamp'],actions:[{id:'clean',verbs:['cleans','cleaned'],objects:['cups','bowls'],objectMods:['dirty']}]}});
const pack={schema:'BFL-corpus-packs/1',provenance:{fixture:true},profiles:[p,q]};
test('compact syntax is additive and exact at every length',()=>{
 const [a,b]=corpusPackReferences(pack),g=compileCountedGrammar(q.id,b.graph);
 assert.ok(checkLanguageInclusion(a.graph,[b.graph]).included);
 assert.equal(g.rows.find(r=>r.words===2).capacity,6n); // clean objects + plural intransitives
 assert.equal(g.rows.find(r=>r.words===3).capacity,14n);
 for(const row of g.rows)for(let i=0n;i<row.capacity;i++)assert.equal(row.rankWords(row.unrankWords(i)),i);
 const genome=corpusFounders(pack)[1].build(),valid=candidateStoryValidator(genome,pack,'valency');
 assert.equal(genome.resources.stories[0].states[0].edges[0].maxWords,6);
 assert.equal(qualifyLanguage(genome,'valency',pack).status,'reference-qualified');
 for(const text of ['Kettles dance.','Clean cups.','Clean dirty bowls.','The kettle cleans cups.','The rusty lamp cleaned dirty cups.','Rusty lamps clean bowls.'])assert.ok(valid(text),text);
 for(const text of ['Clean lamps.','The kettle clean cups.','Kettles cleans cups.','Kettle cleans cups.','The kettle cleans.','The kettle dances.','The lamps cleans cups.'])assert.ok(!valid(text),text);
});
test('root and action ambiguity fail closed and legacy ids reject new markers',()=>{
 const collision=copy(pack);collision.profiles[1].groups[0].imperatives[0].verbs.push('kettles');
 assert.throws(()=>corpusPackReferences(collision),/Overlapping outgoing token/);
 const action=copy(pack);action.profiles[1].groups[0].intransitive.push('clean');
 assert.throws(()=>corpusPackReferences(action),/Overlapping outgoing token/);
 const marker=copy(pack);marker.profiles[1].id='corpus-absurd-valency-notmarked-v3';
 assert.throws(()=>corpusPackReferences(marker),/Invalid compact syntax marker/);
});
