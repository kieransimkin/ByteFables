// Validate and measure the new reviewed experimental source packs.
import { founderCatalogue } from './functional-founders.mjs';
import { compileGenome,validateCandidate,syntheticFixtures,SIZES } from './functional-genome.mjs';
import { qualifyLanguage,referenceStoryAccepted } from './grammar-language-policy.mjs';
import { verifyConstruction } from './functional-certificate.mjs';
import { reviewedAbsurdVocabulary,reviewedDiligentVocabulary,sourceReview } from './reviewed-source.mjs';
import { denseAbsurdVocabulary } from './dense-absurd.mjs';
import { denseDiligentVocabulary } from './dense-diligent.mjs';
import { readFileSync } from 'node:fs';
import { trainPreferences,preferencePairsFromRatings } from './quality-preferences.mjs';
import { scoreStory } from './quality-model.mjs';
const labels=JSON.parse(readFileSync(new URL('./quality-labels-v1.json',import.meta.url),'utf8'));
const model=trainPreferences(labels,preferencePairsFromRatings(labels)).model;
const fixtures=syntheticFixtures(4,0x53524331),rows=[];
for(const row of founderCatalogue().filter(r=>r.family==='source-reviewed'||['dense-absurd-triples','dense-absurd-flexible','dense-diligent-flexible'].includes(r.id))){
 const genome=row.build(),language=qualifyLanguage(genome),construction=verifyConstruction(genome),report=validateCandidate(genome,{fixtures,validateStory:referenceStoryAccepted});
 if(language.status!=='reference-qualified'||construction.status!=='construction-verified'||report.status!=='tested')throw Error(row.id+': '+JSON.stringify({language,construction,report}));
 const c=compileGenome(genome),sizes=SIZES.map(size=>{
  const off=c.run('offset',[BigInt(size)]).value,hi=off+(1n<<BigInt(size*8+32))-1n,mapped=c.run('mapRank',[hi]).value;
  return {size,frameWordBound:c.storyBounds('story',mapped+1n).maxWords,sampledMaxWords:report.bySize[size].maxWords};
 });
 const samples=fixtures.filter(x=>x.length===64).map(x=>c.run('encode',[x]).value.value);
 const scores=samples.map(text=>scoreStory(model,text));
 rows.push({id:row.id,sizes,tests:report.tests,meanCool:scores.reduce((sum,s)=>sum+s.cool,0)/scores.length,meanVivid:scores.reduce((sum,s)=>sum+s.vivid,0)/scores.length,
  example:samples.at(-1)});
}
const counts=v=>Object.fromEntries(Object.entries(v).map(([k,x])=>[k,x.length]));
const diligent=v=>v.groups.map(g=>({id:g.id,...counts({actors:g.actors,verbs:g.verbs,objects:g.objects,objectMods:g.objectMods})}));
console.log(JSON.stringify({schema:'BFL-reviewed-source-benchmark/1',decisions:sourceReview().decisions.length,
 vocabulary:{absurd:{baseline:counts(denseAbsurdVocabulary()),reviewed:counts(reviewedAbsurdVocabulary())},diligent:{baseline:diligent(denseDiligentVocabulary()),reviewed:diligent(reviewedDiligentVocabulary())}},
 rows,warning:'Author-reviewed experimental grammar, not independent linguistic or human recall qualification. Scores are illustrative.'},null,2));
