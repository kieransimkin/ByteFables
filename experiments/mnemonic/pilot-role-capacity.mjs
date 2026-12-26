// Same 32-bit constructive search budget, old vs expanded language.
import {readFileSync} from 'node:fs';
import {createEvolutionSession,restoreEvolutionSession} from './evolve-functional.mjs';
import {createCandidatePool} from './candidate-pool.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
const [packPath,evidencePath,ensemblePath,outPath]=process.argv.slice(2);
if(!outPath)throw Error('Usage: pilot-role-capacity.mjs packs.json evidence.json ensemble.json report.json');
const read=p=>JSON.parse(readFileSync(p,'utf8')),base=read(packPath),evidence=read(evidencePath),ensemble=read(ensemblePath);
const pool=createCandidatePool({workers:2}),arms=[];
try{
 for(const seed of [0x524f4c45,0x41475245])for(const expanded of [false,true]){
  const pack={...base,profiles:base.profiles.filter(p=>p.mode==='absurd'&&(expanded||p.id.endsWith('-v4')))};
  const model=JSON.parse(JSON.stringify(ensemble.surfaceModel));model.corpusPacks=pack;model.lexicalEvidence=evidence;
  const qualityTraining={model,datasetSha256:ensemble.provenance.labelsSha256??null,evaluation:{source:'unchanged frozen surface model'}};
  const config={seed,population:4,proposalFactor:4,samples:1,mode:'absurd',objectives:['absurd','coherent','vivid','familiarity','phonetic'],
    languagePolicy:'valency',requireConstruction:true,constructionSearch:true};
  let session=createEvolutionSession({...config,qualityTraining});
  for(let i=0;i<6;i++){
   if(!await session.stepParallel(pool.evaluate))break;
   if(i===2)session=restoreEvolutionSession(session.snapshot(),{qualityTraining});
  }
  const report=session.finish(),retained=[...new Map([...report.finalists,...report.lineageFinalists].map(r=>[r.report.id,r])).values()];
  if(!retained.length||retained.some(f=>f.construction.checksumBits!==32))throw Error('Invalid retained construction');
  arms.push({name:expanded?'expanded':'original',seed,config,report,summary:{
   founders:report.founders.length,qualifiedFounders:report.founders.filter(f=>f.status==='tested').length,
   offspring:report.history.reduce((a,h)=>({proposals:a.proposals+h.offspring.proposals,staged:a.staged+h.offspring.staged,qualified:a.qualified+h.offspring.qualified}),{proposals:0,staged:0,qualified:0}),
   shortest32:Math.min(...retained.map(r=>r.construction.sizes.find(x=>x.size===32).maxWords)),
   shortestBySize:[32,33,256,264].map(size=>({size,maxWords:Math.min(...retained.map(r=>r.construction.sizes.find(x=>x.size===size).maxWords))})),
   finalists:retained.map(f=>({id:f.report.id,grammar:f.genome.resources.sentences.map(s=>s.id),frameBounds:f.frameBounds,quality:f.heldOutQuality.objectiveValues}))
  }});
 }
}finally{await pool.close();}
const result={schema:'BFL-role-capacity-pilot/0',arms,warning:'Two-seed combined source and founder expansion experiment; equal proposal budgets, not equal founder counts. No new human or contextual model validation.'};
atomicWriteJSON(outPath,result);
console.log(JSON.stringify({schema:result.schema,arms:arms.map(a=>({name:a.name,seed:a.seed,...a.summary})),warning:result.warning},null,2));
