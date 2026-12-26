// Matched public synthetic runs with and without learned compatibility.
// Both arms use the same frozen model for cross-scoring, not independent
// human evaluation. Only the selection objective differs.
import { readFileSync } from 'node:fs';
import { createEvolutionSession,restoreEvolutionSession } from './evolve-functional.mjs';
import { createCandidatePool } from './candidate-pool.mjs';
import { trainPreferences,preferencePairsFromRatings } from './quality-preferences.mjs';
import { compileGenome,syntheticFixtures } from './functional-genome.mjs';
import { candidateStoryValidator } from './grammar-language-policy.mjs';
import { validateContextualModel,scoreCompatibilityStory } from './contextual-reward.mjs';
import { atomicWriteJSON } from './evolution-checkpoint.mjs';
const [packPath,evidencePath,modelPath,outPath]=process.argv.slice(2);
if(!packPath||!evidencePath||!modelPath||!outPath)throw Error('Usage: pilot-contextual-evolution.mjs packs.json evidence.json context.json report.json');
const read=p=>JSON.parse(readFileSync(p,'utf8')),labels=read(new URL('./quality-labels-v1.json',import.meta.url));
const training=trainPreferences(labels,preferencePairsFromRatings(labels));
training.model.corpusPacks=read(packPath);training.model.lexicalEvidence=read(evidencePath);
training.model.contextual=validateContextualModel(read(modelPath));
const pack=training.model.corpusPacks;
if(pack.schema!=='BFL-corpus-packs/1')throw Error('Expected valency pack');
const arms=[],pool=createCandidatePool({workers:2}),generations=8;
const examples=syntheticFixtures(2,0x43545845).filter(x=>x.length===64).slice(-2);
try{
 for(const [name,objectives] of [['baseline',['cool','coherent','familiarity','phonetic']],['contextual',['cool','coherent','familiarity','phonetic','compatibility']]]){
  const config={mode:'all',seed:0x43545850,population:8,samples:1,objectives,requireConstruction:true,languagePolicy:'valency'};
  let session=createEvolutionSession({...config,qualityTraining:training});
  for(let i=0;i<generations;i++){
   if(!await session.stepParallel(pool.evaluate))break;
   if(i===3)session=restoreEvolutionSession(JSON.parse(JSON.stringify(session.snapshot())),{qualityTraining:training});
  }
  const result=session.finish();
  if(!result.finalists.length)throw Error('No qualified finalists');
  const finalists=result.finalists.map(f=>{
   const c=compileGenome(f.genome),valid=candidateStoryValidator(f.genome,pack,'valency');
   const stories=examples.map(x=>{
    const r=c.run('encode',[x]).value;
    if(r.tag!=='some'||!valid(r.value)||c.run('decode',[r.value]).value.value!==x)throw Error('Invalid extra fixture');
    return {text:r.value,words:r.value.split(' ').length,...scoreCompatibilityStory(training.model.contextual,r.value)};
   });
   return {id:f.report.id,words:f.holdout.bySize[32].maxWords,construction:f.construction.status,
    objectives:f.heldOutQuality.objectiveValues,contextual:f.heldOutQuality.contextual,stories};
  });
  arms.push({name,config,result,finalists});
 }
}finally{await pool.close();}
const report={schema:'BFL-contextual-evolution-pilot/0',generations,arms,
 warning:'Same learned policy scorer used for selection and cross-scoring. This pilot cannot demonstrate human acceptability or recall improvement.'};
atomicWriteJSON(outPath,report);
console.log(JSON.stringify({schema:report.schema,generations,arms:arms.map(a=>({name:a.name,attempts:a.result.attempts,rejections:a.result.rejections,
 finalists:a.finalists.map(f=>({id:f.id,words:f.words,objectives:f.objectives,contextual:f.contextual,example:f.stories[0]}))})),warning:report.warning},null,2));
