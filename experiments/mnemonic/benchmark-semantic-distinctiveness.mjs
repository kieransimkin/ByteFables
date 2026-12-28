// Bounded cross-founder audit with pinned public semantic evidence.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {founderCatalogue} from './functional-founders.mjs';
import {compileGenome,validateCandidate,syntheticFixtures} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {trainQuality} from './quality-model.mjs';
import {scoreGenomeQuality} from './quality-fitness.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
const path=process.argv[2];if(!path)throw Error('Usage: benchmark-semantic-distinctiveness.mjs embeddings.json');
const raw=readFileSync(path,'utf8'),table=validateSemanticEmbeddings(JSON.parse(raw));
const labels=JSON.parse(readFileSync(new URL('./quality-labels-v0.json',import.meta.url),'utf8'));
const {model}=trainQuality(labels,{semantic:table});
const fixtures=syntheticFixtures(1,0x53444953),rows=[];
const ids=['absurd-global-direct','dense-absurd-triples','reviewed-absurd-flexible'];
for(const id of ids){
 const founder=founderCatalogue().find(x=>x.id===id);assert.ok(founder);
 const genome=founder.build(),validation=validateCandidate(genome,{fixtures}),construction=verifyConstruction(genome);
 if(validation.status!=='tested'||construction.status!=='construction-verified'){
  rows.push({id,status:'ineligible',validation:validation.status,construction:construction.status});continue;
 }
 const quality=scoreGenomeQuality(genome,model,fixtures,['compact','coherent','semanticDistinctiveness']);
 const c=compileGenome(genome);
 const examples=fixtures.filter(x=>x.length===64).map(x=>c.run('encode',[x]).value.value);
 assert.ok(Number.isFinite(quality.objectiveValues.semanticDistinctiveness));
 rows.push({id,genomeId:c.id,status:'tested',words32:validation.bySize[32].maxWords,
  words33:validation.bySize[33].maxWords,construction:construction.status,
  stories:quality.stories,objectiveValues:quality.objectiveValues,semanticRisk:quality.semanticRisk,examples});
}
assert.ok(rows.some(x=>x.status==='tested'),'No qualified candidate');
console.log(JSON.stringify({schema:'BFL-semantic-distinctiveness-screen/1',embeddingSha256:createHash('sha256').update(raw).digest('hex'),
 fixtureSeed:0x53444953,fixtures:fixtures.length,rows,warning:'Grammar-constrained pooled lexical similarity is a proxy, not measured recall or verified paraphrase equivalence. No finalist promoted.'},null,2));
