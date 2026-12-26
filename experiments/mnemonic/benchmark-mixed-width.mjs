// Frozen flagship comparisons. All fixtures are public synthetic data.
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome,syntheticFixtures,validateCandidate} from './functional-genome.mjs';
import {makeMixedDistinctSeed,makeDistinctSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {checkLanguageInclusion,qualifyLanguage,candidateStoryValidator} from './grammar-language-policy.mjs';
import {scoreGenomeQuality} from './quality-fitness.mjs';
import {packGenome} from './genome-archive.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {STYLE_OBJECTIVES,weightedQuality,validateTrack} from './style-tailoring.mjs';
import {createFixedWordLayout,storyStructure,measureStructure} from './structured-layout.mjs';
import {exactPairGroups,pairGraph,auditPairAmbiguity,minimumDistinctPairs,trimHomophones,compactPairCapacityAudit} from './compact-precision.mjs';
const [out,prior,ensemblePath,compoundPath,compoundEv,scenePath,sceneEv]=process.argv.slice(2);
if(!sceneEv)throw Error('Usage: benchmark-mixed-width.mjs OUT PRIOR ENSEMBLE COMPOUND_PACK EVIDENCE SCENE_PACK EVIDENCE');
const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const old=read(join(prior,'report.json')),ensemble=read(ensemblePath);
if(old.schema!=='BFL-structured-codecs/0'||ensemble.schema!=='BFL-specialist-ensemble/0'||old.provenance.ensembleSha256!==sha(ensemblePath))throw Error('Prior structured model mismatch');
const inputs=[[compoundPath,compoundEv],[scenePath,sceneEv]].map(([p,e])=>({pack:read(p),table:read(e),packSha256:sha(p),evidenceSha256:sha(e)}));
for(const x of inputs)if(JSON.stringify(x.pack.provenance)!==JSON.stringify(x.table.provenance))throw Error('Pack/evidence mismatch');
const fixed=new Set(syntheticFixtures(0)),sample=(n,seed)=>syntheticFixtures(n,seed).filter(x=>!fixed.has(x));
const primary=xs=>xs.filter(x=>x.length===64),secondary=xs=>xs.filter(x=>x.length===66);
const selection=sample(24,0x4d495853),holdout=sample(48,0x4d495848),validation=syntheticFixtures(4,0x4d495856);
const reports=[];
mkdirSync(out,{recursive:true});
const summary=a=>{if(!a)return null;const {firstCandidates,secondCandidates,...rest}=a;return {...rest,firstCandidateWords:firstCandidates.length,secondCandidateWords:secondCandidates.length};};
for(const [i,id] of ['compact','quirky'].entries()){
 const compact=id==='compact',previous=old.reports.find(r=>r.track.id===id),track=validateTrack(previous.track);
 const source=read(join(prior,id+'.genome.json')),c=compileGenome(source),input=inputs[i],model={...ensemble.surfaceModel,lexicalEvidence:input.table};
 if(c.id!==previous.selected.id||source.resources.sentences.length!==1||previous.packSha256!==input.packSha256||previous.evidenceSha256!==input.evidenceSha256)throw Error('Prior winner/source mismatch');
 const s=source.resources.sentences[0],ref={...input.pack,profiles:input.pack.profiles.filter(p=>p.id===s.id)};
 if(ref.profiles.length!==1||qualifyLanguage(source,'valency',ref).status!=='reference-qualified')throw Error('Invalid reference');
 const proposals=[],diagnostics={};let baselineAudit=null;
 if(compact){
  const groups=exactPairGroups(s.graph);baselineAudit=auditPairAmbiguity(groups,input.table);
  const minimum=minimumDistinctPairs(),reserve=BigInt(baselineAudit.pairs)-minimum;
  if(reserve<0n)throw Error('Incumbent pair capacity insufficient');
  diagnostics.capacityAudit=compactPairCapacityAudit(groups);
  diagnostics.minimumPairs=minimum.toString();diagnostics.removablePairReserve=reserve.toString();
  proposals.push({name:'baseline',genome:source,audit:baselineAudit,deleted:'0',changes:[]});
  for(const percent of [25,50,100]){
   const trim=trimHomophones(groups,input.table,reserve*BigInt(percent)/100n);
   if(trim.deleted==='0')continue;
   const graph=pairGraph(trim.groups);
   if(!checkLanguageInclusion(graph,[s.graph]).included)throw Error('Trim broadened pair language');
   const seed={...source,resources:{...source.resources,sentences:[{id:s.id,graph}]}};
   proposals.push({name:'homophone-budget-'+percent,genome:makeDistinctSeed({source:seed,blockWords:2,placement:'prefix'}),audit:trim.audit,deleted:trim.deleted,changes:trim.changes});
  }
 }else{
  proposals.push({name:'baseline',genome:source});
  for(const placement of ['prefix','suffix'])for(const multiplier of [1,17])proposals.push({name:'mixed-'+placement+'-'+multiplier,genome:makeMixedDistinctSeed({source,shortWords:4,longWords:5,placement,multiplier})});
 }
 const candidates=[],seen=new Set(),genomes=new Map(),skipped=[];
 for(const p of proposals){
  const g=p.genome,compiled=compileGenome(g);
  if(seen.has(compiled.id)){skipped.push({name:p.name,reason:'Identical genome'});continue;}seen.add(compiled.id);
  const cert=verifyConstruction(g);
  if(cert.status!=='construction-verified'||cert.checksumBits!==32)throw Error('Construction not certified '+JSON.stringify(cert));
  const bounds=cert.sizes.map(r=>({size:r.size,maxWords:r.maxWords})),maxWords32=bounds[0].maxWords;
  if(maxWords32>track.maxWords32){skipped.push({name:p.name,reason:'Word cap',bounds});continue;}
  if(!compact&&canonicalJSON(g.resources.sentences)!==canonicalJSON(source.resources.sentences))throw Error('Quirky lexicon changed');
  const qualification=qualifyLanguage(g,'valency',ref);
  if(qualification.status!=='reference-qualified')throw Error('Language qualification failed '+JSON.stringify(qualification));
  const valid=validateCandidate(g,{fixtures:validation,validateStory:candidateStoryValidator(g,ref,'valency')});
  if(valid.status!=='tested')throw Error('Recovery failed '+JSON.stringify(valid));
  const distinct=cert.scheme==='mixed-width-distinct-permutation+spread'||cert.scheme==='distinct-sentence-partial-permutation+spread';
  let wordOnlyCases=0;const layout=compact?createFixedWordLayout(g):null;
  for(const x of validation){
   const text=compiled.run('encode',[x]).value.value;
   if(distinct&&storyStructure(text).duplicateClauseFraction!==0)throw Error('Distinct invariant failed');
   if(layout){const flat=layout.wordsOnly(text);if(!flat||layout.decode(flat).value!==x)throw Error('Compact transcription failed');wordOnlyCases++;}
  }
  const q=scoreGenomeQuality(g,model,primary(selection),STYLE_OBJECTIVES).objectiveValues;
  candidates.push({name:p.name,id:compiled.id,bounds,maxWords32,certificate:cert,qualification,distinct,
   audit:summary(p.audit),deleted:p.deleted??null,changes:p.changes??[],selection:q,selectionScore:weightedQuality(q,track),
   boundary:measureStructure(compiled,primary([...fixed])),validation:{status:valid.status,tests:valid.tests,mutations:valid.mutations,mutationAccepts:valid.mutationAccepts,wordOnlyCases,fuelUsed:valid.fuelUsed}});
  genomes.set(compiled.id,g);
 }
 const baseline=candidates.find(r=>r.name==='baseline');if(!baseline)throw Error('Baseline did not qualify');
 let chosen;
 if(compact){
  // Keep exact pair layout and full checksum; prefer fewer ambiguous
  // pairs only within a predeclared 0.015 quality tolerance.
  chosen=candidates.filter(r=>r.maxWords32<=baseline.maxWords32&&r.selectionScore>=baseline.selectionScore-.015)
   .sort((a,b)=>a.maxWords32-b.maxWords32||a.audit.ambiguousFraction-b.audit.ambiguousFraction||b.selectionScore-a.selectionScore||a.id.localeCompare(b.id))[0];
 }else{
  // A provable distinct-scene invariant is preferred if its selection
  // quality is within .01 of the best eligible candidate.
  const best=Math.max(...candidates.map(r=>r.selectionScore));
  chosen=candidates.filter(r=>r.selectionScore>=best-.01)
   .sort((a,b)=>Number(b.distinct)-Number(a.distinct)||b.selectionScore-a.selectionScore||a.maxWords32-b.maxWords32||a.id.localeCompare(b.id))[0];
 }
 const measured=candidates.map(r=>{
  const g=genomes.get(r.id),compiled=compileGenome(g),q=scoreGenomeQuality(g,model,primary(holdout),STYLE_OBJECTIVES).objectiveValues;
  return {...r,heldOut32:q,heldOutScore32:weightedQuality(q,track),heldOut33:scoreGenomeQuality(g,model,secondary(holdout),STYLE_OBJECTIVES).objectiveValues,heldOutStructure:measureStructure(compiled,primary(holdout))};
 });
 const selected=measured.find(r=>r.id===chosen.id),g=genomes.get(selected.id),compiled=compileGenome(g);
 selected.examples=primary(holdout).slice(0,3).map(x=>compiled.run('encode',[x]).value.value);
 atomicWriteJSON(join(out,id+'.genome.json'),g);atomicWriteJSON(join(out,id+'.archive.json'),packGenome(g));
 // Retain the best separately qualified mixed-scene alternative even
 // if the selection tolerance favors the frozen incumbent.
 if(!compact){
  const alternative=measured.filter(r=>r.distinct).sort((a,b)=>b.selectionScore-a.selectionScore||a.id.localeCompare(b.id))[0];
  if(alternative){const alt=genomes.get(alternative.id);atomicWriteJSON(join(out,'quirky-distinct.genome.json'),alt);atomicWriteJSON(join(out,'quirky-distinct.archive.json'),packGenome(alt));diagnostics.distinctAlternative=alternative.id;}
 }
 reports.push({track,sourceId:c.id,packSha256:input.packSha256,evidenceSha256:input.evidenceSha256,diagnostics,candidates:measured,skipped,selected});
}
const report={schema:'BFL-mixed-width-flagships/0',provenance:{previousReportSha256:sha(join(prior,'report.json')),ensembleSha256:sha(ensemblePath),selectionSeed:0x4d495853,heldOutSeed:0x4d495848,validationSeed:0x4d495856},reports,
 warning:'Conditional single-token homophone ambiguity is a codebook diagnostic using CMU pronunciation variants, not UK speech accuracy or error correction. Mixed distinct guarantees different complete clauses, not coherent narrative or unique actors. No human memory or security qualification.'};
atomicWriteJSON(join(out,'report.json'),report);
console.log(JSON.stringify({schema:report.schema,reports:reports.map(r=>({track:r.track.id,diagnostics:r.diagnostics,skipped:r.skipped,candidates:r.candidates.map(c=>({name:c.name,id:c.id,bounds:c.bounds,distinct:c.distinct,audit:c.audit,deleted:c.deleted,selectionScore:c.selectionScore,heldOutScore32:c.heldOutScore32,boundary:c.boundary,heldOutStructure:c.heldOutStructure})),selected:{...r.selected,changes:r.selected.changes.length}})),warning:report.warning},null,2));
