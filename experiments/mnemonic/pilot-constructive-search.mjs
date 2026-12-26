// Matched proposal-budget study. Same pack, cheap reward, objectives, seed
// and hard gates. Constructive mode changes both founders and operators,
// and optimises exact per-size ceilings; this is a combined ablation.
import {readFileSync} from 'node:fs';
import {createEvolutionSession,restoreEvolutionSession} from './evolve-functional.mjs';
import {createCandidatePool} from './candidate-pool.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
const [packPath,evidencePath,ensemblePath,outPath]=process.argv.slice(2);
if(!outPath)throw Error('Usage: pilot-constructive-search.mjs valency-packs.json evidence.json ensemble.json report.json');
const read=p=>JSON.parse(readFileSync(p,'utf8')),ensemble=read(ensemblePath);
const model=ensemble.surfaceModel;model.corpusPacks=read(packPath);model.lexicalEvidence=read(evidencePath);
const qualityTraining={model,datasetSha256:ensemble.provenance.labelsSha256??null,evaluation:{source:'frozen specialist surface component'}};
const pool=createCandidatePool({workers:2}),arms=[],generations=12;
try{
 for(const constructionSearch of [false,true]){
  const config={seed:0x42414e44,population:6,proposalFactor:4,samples:1,mode:'all',
   objectives:['absurd','diligent','coherent','familiarity','phonetic'],languagePolicy:'valency',requireConstruction:true,constructionSearch};
  let s=createEvolutionSession({...config,qualityTraining});
  for(let i=0;i<generations;i++){
   if(!await s.stepParallel(pool.evaluate))break;
   if(i===5)s=restoreEvolutionSession(s.snapshot(),{qualityTraining});
  }
  const report=s.finish();
  const yieldCounts=Object.fromEntries(['proposals','staged','qualified'].map(k=>[k,report.history.reduce((n,h)=>n+h.offspring[k],0)]));
  const retained=[...new Map([...report.finalists,...report.lineageFinalists].map(r=>[r.report.id,r])).values()];
  if(!retained.length)throw Error('No qualified survivors');
  if(constructionSearch&&retained.some(r=>r.construction.checksumBits!==32))throw Error('Weaker checksum admitted');
  arms.push({name:constructionSearch?'constructive':'mixed',config,yieldCounts,report,
   summary:{founders:report.founders.length,qualifiedFounders:report.founders.filter(f=>f.status==='tested').length,
    proposals:yieldCounts.proposals,staged:yieldCounts.staged,qualified:yieldCounts.qualified,qualifiedFraction:yieldCounts.qualified/Math.max(1,yieldCounts.proposals),
    shortest32:Math.min(...retained.map(r=>r.construction.sizes?.find(s=>s.size===32)?.maxWords??r.holdout.bySize[32].maxWords)),
    survivors:retained.map(r=>({id:r.report.id,family:r.family,scheme:r.construction.scheme,checksumBits:r.construction.checksumBits,
     bounds:r.construction.sizes?.map(({size,maxWords})=>({size,maxWords}))??null,quality:r.heldOutQuality.objectiveValues}))}});
 }
}finally{await pool.close();}
const output={schema:'BFL-constructive-search-pilot/0',generations,arms,warning:'Combined single-seed engineering ablation; no human recall measurement. Same mutation attempt budget, different founder counts, proposals and exact-bound fitness.'};
atomicWriteJSON(outPath,output);
console.log(JSON.stringify({schema:output.schema,generations,arms:arms.map(a=>({name:a.name,...a.summary})),warning:output.warning},null,2));
