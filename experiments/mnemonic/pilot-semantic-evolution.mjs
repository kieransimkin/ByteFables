// Reproducible bounded semantic-vs-surface evolutionary pilot.
// No new labels or model selection from held-out examples.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createEvolutionSession } from './evolve-functional.mjs';
import { createCandidatePool } from './candidate-pool.mjs';
import { trainPreferences,preferencePairsFromRatings } from './quality-preferences.mjs';
import { compileGenome,syntheticFixtures } from './functional-genome.mjs';
import { semanticCoverage,validateSemanticEmbeddings } from './semantic-quality-features.mjs';
import { scoreStory } from './quality-model.mjs';
import { referenceStoryAccepted } from './grammar-language-policy.mjs';
import { atomicWriteJSON } from './evolution-checkpoint.mjs';

const [embeddingPath,outputPath]=process.argv.slice(2);
if(!embeddingPath||!outputPath)throw Error('Usage: pilot-semantic-evolution.mjs embeddings.json report.json');
const raw=readFileSync(embeddingPath,'utf8'),table=validateSemanticEmbeddings(JSON.parse(raw));
const labels=JSON.parse(readFileSync(new URL('./quality-labels-v0.json',import.meta.url),'utf8')),prefs=preferencePairsFromRatings(labels);
const surface=trainPreferences(labels,prefs),semantic=trainPreferences(labels,prefs,{semantic:table});
const cfg={mode:'all',seed:0x53454d,population:12,samples:2,objectives:['cool','coherent','vivid'],requireConstruction:true,languagePolicy:'reference'};
const generations=12,examples=syntheticFixtures(2,0x6578616d).filter(x=>x.length===64).slice(-2);
const arms=[],pool=createCandidatePool({workers:2});
try{
 for(const [name,qualityTraining] of [['surface',surface],['semantic',semantic]]){
  const session=createEvolutionSession({...cfg,qualityTraining});
  for(let i=0;i<generations;i++)if(!await session.stepParallel(pool.evaluate))break;
  const result=session.finish();
  if(!result.finalists.length)throw Error('No validated finalists in '+name+' arm');
  const candidates=result.finalists.map(f=>{
   const c=compileGenome(f.genome),stories=examples.map(x=>{
    const out=c.run('encode',[x]).value;
    if(out.tag!=='some'||!referenceStoryAccepted(out.value))throw Error('Finalist failed extra synthetic language/encoding validation');
    const back=c.run('decode',[out.value]).value;
    if(back.tag!=='some'||back.value!==x)throw Error('Finalist failed extra synthetic recovery');
    return {text:out.value,words:out.value.split(' ').length,coverage:semanticCoverage(table,out.value),
     surface:scoreStory(surface.model,out.value),semantic:scoreStory(semantic.model,out.value)};
   });
   return {id:f.report.id,family:f.family,operator:f.operator,construction:f.construction.status,language:f.heldOutLanguage.status,
    heldOutWords32:f.holdout.bySize[32].maxWords,heldOutQuality:f.heldOutQuality,stories};
  });
  arms.push({name,result,candidates});
 }
}finally{await pool.close();}
const report={schema:'BFL-semantic-evolution-pilot/0',embeddingSha256:createHash('sha256').update(raw).digest('hex'),config:cfg,generations,arms,
 warning:'Two illustrative reward proxies, one fixed run per arm, no human preference or recall outcomes. Extra synthetic stories are cross-scored by both models, not independently judged.'};
atomicWriteJSON(outputPath,report);
console.log(JSON.stringify({schema:report.schema,config:cfg,generations,arms:arms.map(a=>({name:a.name,attempts:a.result.attempts,unique:a.result.unique,rejections:a.result.rejections,
 candidates:a.candidates.map(c=>({id:c.id,family:c.family,operator:c.operator,language:c.language,heldOutWords32:c.heldOutWords32,heldOutQuality:c.heldOutQuality.objectiveValues,
 examples:c.stories.map(s=>({text:s.text,words:s.words,coverage:s.coverage,surfaceCool:s.surface.cool,semanticCool:s.semantic.cool}))}))}))},null,2));
