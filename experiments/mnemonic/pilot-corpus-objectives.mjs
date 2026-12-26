// Three short reproducible experiments; all outputs use synthetic entropy.
import { readFileSync } from 'node:fs';
import { createEvolutionSession,restoreEvolutionSession } from './evolve-functional.mjs';
import { createCandidatePool } from './candidate-pool.mjs';
import { trainPreferences,preferencePairsFromRatings } from './quality-preferences.mjs';
import { compileGenome,syntheticFixtures } from './functional-genome.mjs';
import { candidateStoryValidator } from './grammar-language-policy.mjs';
import { atomicWriteJSON } from './evolution-checkpoint.mjs';
const [packPath,evidencePath,outPath]=process.argv.slice(2);
if(!packPath||!evidencePath||!outPath)throw Error('Usage: pilot-corpus-objectives.mjs packs.json evidence.json report.json');
const labels=JSON.parse(readFileSync(new URL('./quality-labels-v1.json',import.meta.url),'utf8'));
const training=trainPreferences(labels,preferencePairsFromRatings(labels));
training.model.lexicalEvidence=JSON.parse(readFileSync(evidencePath,'utf8'));
training.model.corpusPacks=JSON.parse(readFileSync(packPath,'utf8'));
const sensory=Object.values(training.model.lexicalEvidence.words).some(r=>r.sensory!==null);
const languagePolicy=training.model.corpusPacks.schema==='BFL-corpus-packs/1'?'valency':'reference';
const arms=[{name:'familiar-absurd',mode:'absurd',objectives:['cool','familiarity','phonetic']},
 {name:'sensory-absurd',mode:'absurd',objectives:['vivid',...(sensory?['sensory']:[]),'phonetic']},
 {name:'familiar-diligent',mode:'diligent',objectives:['diligent','coherent','familiarity','phonetic']}];
const output=[],pool=createCandidatePool({workers:2}),exampleInput=syntheticFixtures(2,0x4558414d).filter(s=>s.length===64).at(-1);
try{
 for(const arm of arms){
  const config={seed:0x434f5250,population:8,samples:2,mode:arm.mode,objectives:arm.objectives,languagePolicy,requireConstruction:true};
  let session=createEvolutionSession({...config,qualityTraining:training});
  for(let i=0;i<8;i++){
   if(!await session.stepParallel(pool.evaluate))break;
   // Exercise real evidence/pack-bound resume halfway through each arm.
   if(i===3)session=restoreEvolutionSession(JSON.parse(JSON.stringify(session.snapshot())),{qualityTraining:training});
  }
  const report=session.finish();
  if(!report.finalists.length||!report.lineageFinalists.some(x=>x.family==='corpus-source'))throw Error('No qualified corpus lineage in '+arm.name);
  const finalists=report.finalists.map(f=>{
   const c=compileGenome(f.genome),out=c.run('encode',[exampleInput]).value;
   if(out.tag!=='some'||!candidateStoryValidator(f.genome,training.model.corpusPacks,languagePolicy)(out.value)||c.run('decode',[out.value]).value.value!==exampleInput)throw Error('Extra validation failed');
   return {id:f.report.id,family:f.family,words:f.holdout.bySize[32].maxWords,objectives:f.heldOutQuality.objectiveValues,lexical:f.heldOutQuality.lexical,example:out.value};
  });
  output.push({name:arm.name,config,report,finalists});
 }
}finally{await pool.close();}
atomicWriteJSON(outPath,{schema:'BFL-corpus-objective-pilot/0',sensory,arms:output,warning:'Engineering pilot; no human recall outcomes. The new objectives are independently selectable, not calibrated probabilities.'});
console.log(JSON.stringify({schema:'BFL-corpus-objective-pilot/0',sensory,arms:output.map(a=>({name:a.name,attempts:a.report.attempts,rejections:a.report.rejections,founders:a.report.founders.filter(f=>f.family==='corpus-source').map(f=>({id:f.id,status:f.status})),
 finalists:a.finalists.map(f=>({id:f.id,family:f.family,words:f.words,objectives:f.objectives,lexical:f.lexical,example:f.example}))}))},null,2));
