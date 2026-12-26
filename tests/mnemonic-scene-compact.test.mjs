import test from 'node:test';
import assert from 'node:assert/strict';
import {corpusPackReferences,corpusFounders} from '../experiments/mnemonic/corpus-source-packs.mjs';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {checkLanguageInclusion,candidateStoryValidator,qualifyLanguage} from '../experiments/mnemonic/grammar-language-policy.mjs';
import {constructiveCatalogue} from '../experiments/mnemonic/constructive-search.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
const original={id:'corpus-absurd-valency-compact-scene-fixture-v3',mode:'absurd',syntax:'compact-v1',modifiers:['rusty'],groups:[{
 id:'things',actors:['kettles','lamps'],actions:[{id:'clean',verbs:['clean','cleaned'],objects:['cups','bowls'],objectMods:['dirty']}],
 imperatives:[{id:'clean',verbs:['clean'],objects:['cups','bowls'],objectMods:['dirty']}],intransitive:['dance','sing']}]};
const added={...copy(original),id:'corpus-absurd-valency-compact-expanded-fixture-v4',syntax:'compact-v2',shortClauses:[
 {id:'animal',actors:['cats','dogs'],verbs:['purr','prance']},{id:'human',actors:['clerks'],verbs:['juggle','sing','danced']}]};
const pack={schema:'BFL-corpus-packs/1',provenance:{fixture:true},profiles:[original,added]};
test('independent subject groups add exact disjoint two-word products only',()=>{
 const [a,b]=corpusPackReferences(pack),ga=compileCountedGrammar(a.id,a.graph),gb=compileCountedGrammar(b.id,b.graph);
 assert.ok(checkLanguageInclusion(a.graph,[b.graph]).included);
 assert.equal(gb.rows.find(r=>r.words===2).capacity,ga.rows.find(r=>r.words===2).capacity+7n);
 for(const r of ga.rows.filter(r=>r.words!==2))assert.equal(gb.rows.find(x=>x.words===r.words).capacity,r.capacity);
 for(const row of gb.rows)for(let rank=0n;rank<row.capacity;rank++)assert.equal(row.rankWords(row.unrankWords(rank)),rank);
 const genome=corpusFounders(pack)[1].build(),valid=candidateStoryValidator(genome,pack,'valency');
 assert.equal(qualifyLanguage(genome,'valency',pack).status,'reference-qualified');
 for(const s of ['Cats purr.','Dogs prance.','Clerks juggle.','Clerks danced.','Kettles sing.','Clean cups.'])assert.ok(valid(s),s);
 for(const s of ['Cats juggle.','Clerks purr.','Cats clean cups.','Rusty cats prance.','Cats purr cups.'])assert.ok(!valid(s),s);
 const founders=constructiveCatalogue(pack).filter(f=>f.id.startsWith(added.id));
 assert.equal(founders.length,5);
 assert.ok(founders.some(f=>f.build().resources.stories[0].states[0].edges[0].maxWords===2));
});
test('independent root collisions, duplicate groups and wrong syntax reject',()=>{
 const a=copy(pack);a.profiles[1].shortClauses[0].actors.push('kettles');
 assert.throws(()=>corpusPackReferences(a),/Overlapping outgoing token/);
 const b=copy(pack);b.profiles[1].shortClauses[1].actors.push('cats');
 assert.throws(()=>corpusPackReferences(b),/Overlapping outgoing token/);
 const c=copy(pack);c.profiles[1].shortClauses[1].id='animal';
 assert.throws(()=>corpusPackReferences(c),/Invalid short clause group ID/);
 const d=copy(pack);d.profiles[1].syntax='compact-v1';
 assert.throws(()=>corpusPackReferences(d),/require compact-v2/);
});
