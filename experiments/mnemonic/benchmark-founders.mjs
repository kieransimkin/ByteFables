// A reproducible baseline report, not a production release.
import { founderCatalogue } from './functional-founders.mjs';
import { syntheticFixtures, validateCandidate } from './functional-genome.mjs';
import { verifyConstruction } from './functional-certificate.mjs';
import { trainDefaultQuality, scoreGenomeQuality } from './quality-fitness.mjs';
const training=trainDefaultQuality(),fixtures=syntheticFixtures(2,0x6d656d6f),held=syntheticFixtures(2,0x72656361);
const rows=[];
for(const row of founderCatalogue()){
 try{
  const genome=row.build(),report=validateCandidate(genome,{fixtures}),holdout=report.status==='tested'?validateCandidate(genome,{fixtures:held}):null;
  rows.push({id:row.id,family:row.family,mode:row.mode,report,holdout,construction:verifyConstruction(genome),
   quality:report.status==='tested'?scoreGenomeQuality(genome,training.model,fixtures,['cool','absurd','diligent','vivid','coherent','rhythm']):null,
   heldOutQuality:holdout?.status==='tested'?scoreGenomeQuality(genome,training.model,held,['cool','absurd','diligent','vivid','coherent','rhythm']):null});
 }catch(e){rows.push({id:row.id,family:row.family,mode:row.mode,report:{status:'rejected',code:e.code??'build',reason:String(e.message)}});}
}
console.log(JSON.stringify({schema:'BFL-founder-benchmark/0',qualityTraining:{datasetSha256:training.datasetSha256,evaluation:training.evaluation,training:training.model.training},rows},null,2));
if(rows.some(r=>r.report.status!=='tested'||r.holdout?.status!=='tested'))process.exitCode=1;
