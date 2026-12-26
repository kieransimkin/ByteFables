// Compare independently refined flagship research codecs with frozen controls.
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {corpusFounders,corpusPackReferences} from './corpus-source-packs.mjs';
import {makeBandSeed} from './prefix-bands.mjs';
import {compileGenome,syntheticFixtures,validateCandidate,EXPANDED_SCHEMA} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {qualifyLanguage,candidateStoryValidator} from './grammar-language-policy.mjs';
import {scoreGenomeQuality} from './quality-fitness.mjs';
import {packGenome} from './genome-archive.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {DEFAULT_TRACKS,STYLE_OBJECTIVES,weightedQuality,pruneVocabulary,frameCeilings,compareCandidates,vocabulary} from './style-tailoring.mjs';
import {auditExclusions,removeWords,narrativeGraph,trimFusion} from './style-refinement.mjs';
const [out,ensemblePath,auditPath,priorDir,compoundPath,compoundEv,scenePath,sceneEv]=process.argv.slice(2);
if(!sceneEv)throw Error('Usage: refine-style-codecs.mjs OUT ENSEMBLE AUDIT PRIOR_DIR COMPOUND_PACK EVIDENCE SCENE_PACK EVIDENCE');
const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const ensemble=read(ensemblePath),audit=read(auditPath),previous=read(join(priorDir,'report.json'));
if(ensemble.schema!=='BFL-specialist-ensemble/0'||previous.schema!=='BFL-style-selection/0'||previous.ensembleSha256!==sha(ensemblePath))throw Error('Prior research mismatch');
const inputs=[[compoundPath,compoundEv],[scenePath,sceneEv]].map(([p,e])=>({pack:read(p),evidence:read(e),packSha256:sha(p),evidenceSha256:sha(e)}));
for(const x of inputs)if(JSON.stringify(x.pack.provenance)!==JSON.stringify(x.evidence.provenance))throw Error('Pack/evidence mismatch');
const blocked=auditExclusions(audit,inputs.map(x=>x.evidenceSha256));
const tracks=[DEFAULT_TRACKS[0],{...DEFAULT_TRACKS[1],maxWords32:48}];
const fixed=new Set(syntheticFixtures(0));
const sample=(n,seed)=>syntheticFixtures(n,seed).filter(x=>!fixed.has(x));
const selection=sample(12,0x52454649),holdout=sample(32,0x52484f4c),validation=syntheticFixtures(4,0x5256414c);
mkdirSync(out,{recursive:true});
const reports=[];
for(const track of tracks){
 const compact=track.id==='compact',input=inputs[compact?0:1],{pack,evidence}=input;
 const model={...ensemble.surfaceModel,lexicalEvidence:evidence};
 const prev=previous.reports.find(r=>r.track.id===track.id)?.selected,baseline=read(join(priorDir,track.id+'.genome.json')),baseCompiled=compileGenome(baseline);
 if(!prev||baseCompiled.id!==prev.id||prev.packSha256!==input.packSha256||prev.evidenceSha256!==input.evidenceSha256)throw Error('Previous winner provenance mismatch');
 const baseCert=verifyConstruction(baseline);
 if(baseCert.status!=='construction-verified'||baseCert.checksumBits!==32)throw Error('Previous winner certificate mismatch');
 const baselineScores=scoreGenomeQuality(baseline,model,holdout,STYLE_OBJECTIVES).objectiveValues;
 const baselineBlocked=vocabulary(baseline.resources.sentences[0].graph).filter(w=>blocked.has(w));
 const candidates=[],skipped=[];let winner=null;
 function consider(f,graph,proposal,ref){
  if(!graph){skipped.push({profile:f.id,proposal,reason:'empty language'});return;}
  const bounds=frameCeilings(graph);
  if(bounds.some(b=>b.maxWords===null)||bounds[0].maxWords>track.maxWords32){skipped.push({profile:f.id,proposal,reason:'capacity budget',bounds});return;}
  const words=vocabulary(graph);
  if(words.some(w=>blocked.has(w)))throw Error('Excluded word survived audit');
  const seed=f.build(),genome=makeBandSeed({...seed.resources,sentences:[{id:f.id,graph}]},{checkBytes:4,expandedResources:seed.schema===EXPANDED_SCHEMA});
  const cert=verifyConstruction(genome);
  if(cert.status!=='construction-verified'||cert.checksumBits!==32||cert.sizes.some((b,i)=>b.maxWords!==bounds[i].maxWords))throw Error('Exact ceiling disagreement '+f.id);
  const id=compileGenome(genome).id,scores=scoreGenomeQuality(genome,model,selection,STYLE_OBJECTIVES).objectiveValues;
  const record={id,profile:f.id,proposal,vocabulary:words.length,maxWords32:bounds[0].maxWords,bounds:cert.sizes.map(b=>({size:b.size,maxWords:b.maxWords})),selection:scores,selectionScore:weightedQuality(scores,track)};
  candidates.push(record);
  if(!winner||compareCandidates(record,winner.record,track)<0)winner={record,genome,ref};
 }
 for(const f of corpusFounders(pack)){
  const profile=pack.profiles.find(p=>p.id===f.id),ref={...pack,profiles:[profile]},seed=f.build();
  if(compact){
   if(!profile.extraPairs?.some(g=>g.id==='fusion')||frameCeilings(seed.resources.sentences[0].graph)[0].maxWords>24)continue;
   for(const [role,fraction] of [['first',.5],['first',.75],['first',1],['second',.5],['second',.75]]){
    const trimmed=trimFusion(profile,evidence,blocked,fraction,role);
    const graph=corpusPackReferences({...pack,profiles:[trimmed]})[0].graph;
    const hard=removeWords(graph,blocked).graph;
    for(const lexicalFraction of [0,.05,.1,.15,.2]){
     const g=hard?pruneVocabulary(hard,evidence,track,lexicalFraction).graph:null;
     consider(f,g,{role,fusionFraction:fraction,lexicalFraction},ref);
    }
   }
  }else{
   if(!f.id.includes('-scene-'))continue;
   for(const minWords of [2,3,4]){
    const narrative=narrativeGraph(seed.resources.sentences[0].graph,profile,minWords);
    const hard=narrative?removeWords(narrative,blocked).graph:null;
    for(const lexicalFraction of [0,.1,.2,.35,.45]){
     const g=hard?pruneVocabulary(hard,evidence,track,lexicalFraction).graph:null;
     consider(f,g,{minWords,lexicalFraction,subjectLed:true},ref);
    }
   }
  }
 }
 if(!winner)throw Error('No audited '+track.id+' candidate met the configured word cap; no automatic fallback');
 const {record,genome,ref}=winner,qualification=qualifyLanguage(genome,'valency',ref);
 if(qualification.status!=='reference-qualified')throw Error('Refined language qualification failed '+JSON.stringify(qualification));
 const valid=validateCandidate(genome,{fixtures:validation,validateStory:candidateStoryValidator(genome,ref,'valency')});
 if(valid.status!=='tested')throw Error('Refined recovery failed '+JSON.stringify(valid));
 const c=compileGenome(genome),heldOut=scoreGenomeQuality(genome,model,holdout,STYLE_OBJECTIVES).objectiveValues;
 const examples=holdout.filter(x=>x.length===64).slice(0,3).map(x=>c.run('encode',[x]).value.value);
 const selected={...record,packSha256:input.packSha256,evidenceSha256:input.evidenceSha256,qualification,certificate:verifyConstruction(genome),validation:{status:valid.status,tests:valid.tests,bySize:valid.bySize},heldOut,heldOutScore:weightedQuality(heldOut,track),examples,excludedVocabularyWords:0};
 atomicWriteJSON(join(out,track.id+'.genome.json'),genome);atomicWriteJSON(join(out,track.id+'.archive.json'),packGenome(genome));
 reports.push({track,baseline:{id:prev.id,bounds:prev.bounds,excludedVocabularyWords:baselineBlocked.length,excluded:baselineBlocked,heldOut:baselineScores,heldOutScore:weightedQuality(baselineScores,track)},
  candidates:candidates.sort((a,b)=>compareCandidates(a,b,track)),skipped,selected});
}
const report={schema:'BFL-style-refinement/0',provenance:{ensembleSha256:sha(ensemblePath),auditSha256:sha(auditPath),previousReportSha256:sha(join(priorDir,'report.json')),selectionSeed:0x52454649,heldOutSeed:0x52484f4c,validationSeed:0x5256414c},reports,
 warning:'New lexical exclusions are conservative hypotheses, not a full name/acceptability filter. Quirky budget expanded to 48 words and restricted to subject-led clauses. Held-out scores are proxy estimates. No default promotion, globally minimal word count or human memory claim.'};
atomicWriteJSON(join(out,'report.json'),report);
console.log(JSON.stringify({schema:report.schema,reports:reports.map(r=>({track:r.track,baseline:{...r.baseline,excluded:r.baseline.excluded.slice(0,20)},qualifiedCandidates:r.candidates.length,skipped:r.skipped.length,selected:r.selected})),warning:report.warning},null,2));
