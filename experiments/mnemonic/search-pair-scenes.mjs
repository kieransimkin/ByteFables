// Targeted pair pruning (Compact) and scene diversity (Quirky).
// All candidate choice uses a separate synthetic selection schedule.
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {corpusFounders} from './corpus-source-packs.mjs';
import {makeBandSeed} from './prefix-bands.mjs';
import {compileGenome,syntheticFixtures,validateCandidate,EXPANDED_SCHEMA} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {qualifyLanguage,candidateStoryValidator,checkLanguageInclusion} from './grammar-language-policy.mjs';
import {predictQuality} from './quality-model.mjs';
import {scoreGenomeQuality} from './quality-fitness.mjs';
import {validateLexicalEvidence,scoreLexicalStory,lexicalConfusions} from './lexical-fitness.mjs';
import {packGenome} from './genome-archive.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {DEFAULT_TRACKS,STYLE_OBJECTIVES,weightedQuality,pruneVocabulary,frameCeilings,compareCandidates,vocabulary} from './style-tailoring.mjs';
import {auditExclusions,removeWords,narrativeGraph} from './style-refinement.mjs';
import {twoWordReserve,prunePairCells,openingDistribution,throttleOpenings,storyDiversity} from './pair-scene-refinement.mjs';
const [out,ensemblePath,priorDir,compoundPath,compoundEv,scenePath,sceneEv]=process.argv.slice(2);
if(!sceneEv)throw Error('Usage: search-pair-scenes.mjs OUT ENSEMBLE PRIOR_DIR COMPOUND_PACK EVIDENCE SCENE_PACK EVIDENCE');
const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const ensemble=read(ensemblePath),auditPath=join(priorDir,'lexical-audit.json'),audit=read(auditPath),previous=read(join(priorDir,'report.json'));
if(ensemble.schema!=='BFL-specialist-ensemble/0'||previous.schema!=='BFL-style-refinement/0'||previous.provenance.ensembleSha256!==sha(ensemblePath)||previous.provenance.auditSha256!==sha(auditPath))throw Error('Previous research mismatch');
const inputs=[[compoundPath,compoundEv],[scenePath,sceneEv]].map(([p,e])=>({pack:read(p),evidence:validateLexicalEvidence(read(e)),packSha256:sha(p),evidenceSha256:sha(e)}));
for(const x of inputs)if(JSON.stringify(x.pack.provenance)!==JSON.stringify(x.evidence.provenance))throw Error('Pack/evidence mismatch');
const blocked=auditExclusions(audit,inputs.map(x=>x.evidenceSha256));
const tracks=[DEFAULT_TRACKS[0],{...DEFAULT_TRACKS[1],maxWords32:48}];
const fixed=new Set(syntheticFixtures(0));
const sample=(n,seed)=>syntheticFixtures(n,seed).filter(x=>!fixed.has(x));
const selection=sample(16,0x50414952),holdout=sample(32,0x5343454e),validation=syntheticFixtures(5,0x44495645);
if(selection.some(x=>holdout.includes(x)))throw Error('Fixture overlap');
mkdirSync(out,{recursive:true});
const reports=[];
function diversity(compiled,fixtures){
 const totals={uniqueOpeningFraction:0,uniqueWordFraction:0,adjacentOverlap:0};
 const inputs=fixtures.filter(x=>[64,66].includes(x.length));
 for(const x of inputs){
  const value=compiled.run('encode',[x]).value;
  if(value.tag!=='some')throw Error('Diversity encoding failed');
  const d=storyDiversity(value.value);
  for(const k of Object.keys(totals))totals[k]+=d[k]/inputs.length;
 }
 return totals;
}
function objective(track,scores,d){
 const quality=weightedQuality(scores,track);
 return track.id==='compact'?quality:.8*quality+.12*d.uniqueOpeningFraction+.08*d.uniqueWordFraction;
}
for(const track of tracks){
 const compact=track.id==='compact',input=inputs[compact?0:1],{pack,evidence}=input;
 const model={...ensemble.surfaceModel,lexicalEvidence:evidence},prev=previous.reports.find(r=>r.track.id===track.id)?.selected;
 const baseline=read(join(priorDir,track.id+'.genome.json')),baseCompiled=compileGenome(baseline);
 if(!prev||baseCompiled.id!==prev.id||prev.packSha256!==input.packSha256||prev.evidenceSha256!==input.evidenceSha256)throw Error('Previous winner provenance mismatch');
 const baseCert=verifyConstruction(baseline),source=baseline.resources.sentences[0].graph;
 if(baseCert.status!=='construction-verified'||baseCert.checksumBits!==32||baseline.resources.sentences.length!==1||vocabulary(source).some(w=>blocked.has(w)))throw Error('Prior winner not qualified');
 const ref={...pack,profiles:pack.profiles.filter(p=>p.id===prev.profile)};
 if(ref.profiles.length!==1)throw Error('Missing prior source profile');
 const candidates=[],skipped=[],seen=new Set();let winner=null;
 function consider(genome,proposal,details={}){
  const graph=genome.resources.sentences[0].graph;
  if(vocabulary(graph).some(w=>blocked.has(w)))throw Error('Audit exclusion survived');
  const bounds=frameCeilings(graph);
  if(bounds.some(b=>b.maxWords===null)||bounds[0].maxWords>track.maxWords32){skipped.push({proposal,reason:'capacity budget',bounds,...details});return;}
  // Explicit resource checks reject oversized proposals rather than
  // weakening existing compiler limits or silently omitting a winner.
  let c;
  try{c=compileGenome(genome);}catch(error){if(error.code==='resource'){skipped.push({proposal,reason:error.message,...details});return;}throw error;}
  if(seen.has(c.id)){skipped.push({proposal,reason:'duplicate genome',...details});return;}seen.add(c.id);
  const cert=verifyConstruction(genome);
  if(cert.status!=='construction-verified'||cert.checksumBits!==32||cert.sizes.some((b,i)=>b.maxWords!==bounds[i].maxWords))throw Error('Exact ceiling disagreement');
  const scores=scoreGenomeQuality(genome,model,selection,STYLE_OBJECTIVES).objectiveValues,d=diversity(c,selection);
  const record={id:c.id,profile:prev.profile,proposal,bounds:cert.sizes.map(b=>({size:b.size,maxWords:b.maxWords})),maxWords32:bounds[0].maxWords,
    selection:scores,selectionDiversity:d,selectionScore:objective(track,scores,d),...details};
  candidates.push(record);
  if(!winner||compareCandidates(record,winner.record,track)<0)winner={record,genome};
 }
 const make=graph=>makeBandSeed({...baseline.resources,sentences:[{id:prev.profile,graph}]},{checkBytes:4,expandedResources:baseline.schema===EXPANDED_SCHEMA});
 const baseScores=scoreGenomeQuality(baseline,model,holdout,STYLE_OBJECTIVES).objectiveValues,baseD=diversity(baseCompiled,holdout);
 const baselineRecord={id:baseCompiled.id,bounds:prev.bounds,heldOut:baseScores,heldOutDiversity:baseD,heldOutScore:objective(track,baseScores,baseD)};
 let reserve=null;
 if(compact){
  const r=twoWordReserve(source);
  reserve=Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v.toString()]));
  consider(baseline,{kind:'frozen-control'},{pairReserve:reserve});
  const conf=lexicalConfusions(evidence,baseline).confusable;
  const score=(a,b)=>{
   const t=a+' '+b+'.';
   const values={...predictQuality(model,t),...scoreLexicalStory(evidence,t,conf)};
   return weightedQuality(values,track)*(a===b?.5:1);
  };
  for(const percent of [25,50,75,95]){
   if(r.removable===0n)break;
   const p=prunePairCells(source,r.removable*BigInt(percent)/100n,score);
   const remaining=twoWordReserve(p.graph);
   if(remaining.before!==r.before-p.removed)throw Error('Reserve count mismatch');
   consider(make(p.graph),{kind:'pair-cell-prune',percent},{removedPairs:p.removed.toString(),unspent:p.unspent.toString(),scoredCells:p.scoredCells,usedCells:p.usedCells,
    pairReserve:Object.fromEntries(Object.entries(remaining).map(([k,v])=>[k,v.toString()]))});
  }
 }else{
  const opening=openingDistribution(source,4);
  baselineRecord.openingDistribution=opening;
  consider(baseline,{kind:'frozen-control'},{openingDistribution:opening});
  const profile=ref.profiles[0],original=corpusFounders(ref)[0].build().resources.sentences[0].graph;
  const narrative=narrativeGraph(original,profile,4),hard=removeWords(narrative,blocked).graph;
  if(!hard)throw Error('No audited subject-led four-word language');
  const rank=w=>{const s=scoreLexicalStory(evidence,w);return s.familiarity+s.phonetic+2*s.sensory;};
  for(const fraction of [.25,.35,.45]){
   const graph=pruneVocabulary(hard,evidence,track,fraction).graph;
   if(!graph)continue;
   consider(make(graph),{kind:'lexical-control',fraction},{openingDistribution:openingDistribution(graph,4)});
   for(const multiple of [1,2,4]){
    const t=throttleOpenings(graph,4,multiple,rank);
    consider(make(t.graph),{kind:'opening-throttle',fraction,multiple},{openingDistribution:t.after,changedGroups:t.changed,removedChoices:t.removedChoices});
   }
  }
 }
 if(!winner)throw Error('No eligible candidate');
 const {record,genome}=winner,qualification=qualifyLanguage(genome,'valency',ref);
 if(qualification.status!=='reference-qualified')throw Error('Final reference qualification failed '+JSON.stringify(qualification));
 if(compact&&!checkLanguageInclusion(genome.resources.sentences[0].graph,[source]).included)throw Error('Pair refinement expanded source language');
 const valid=validateCandidate(genome,{fixtures:validation,validateStory:candidateStoryValidator(genome,ref,'valency')});
 if(valid.status!=='tested')throw Error('Final recovery failed '+JSON.stringify(valid));
 const c=compileGenome(genome),heldOut=scoreGenomeQuality(genome,model,holdout,STYLE_OBJECTIVES).objectiveValues,d=diversity(c,holdout);
 const examples=holdout.filter(x=>x.length===64).slice(0,3).map(x=>c.run('encode',[x]).value.value);
 const selected={...record,packSha256:input.packSha256,evidenceSha256:input.evidenceSha256,certificate:verifyConstruction(genome),qualification,
  validation:{status:valid.status,tests:valid.tests,bySize:valid.bySize},heldOut,heldOutDiversity:d,heldOutScore:objective(track,heldOut,d),examples};
 atomicWriteJSON(join(out,track.id+'.genome.json'),genome);atomicWriteJSON(join(out,track.id+'.archive.json'),packGenome(genome));
 reports.push({track,baseline:baselineRecord,candidates:candidates.sort((a,b)=>compareCandidates(a,b,track)),skipped,selected});
}
const report={schema:'BFL-pair-scene-refinement/0',provenance:{ensembleSha256:sha(ensemblePath),auditSha256:sha(auditPath),previousReportSha256:sha(join(priorDir,'report.json')),selectionSeed:0x50414952,heldOutSeed:0x5343454e,validationSeed:0x44495645},
 reports,warning:'Pair-cell rewards are sampled surface-model proxies, not verified collocations. Opening concentration is exact for uniform fixed-length sentences, not actual story probabilities. Selection includes frozen audited controls; no automatic default promotion or human recall claim.'};
atomicWriteJSON(join(out,'report.json'),report);
console.log(JSON.stringify({schema:report.schema,reports:reports.map(r=>({track:r.track,baseline:r.baseline,qualifiedCandidates:r.candidates.length,skipped:r.skipped.length,selected:r.selected})),warning:report.warning},null,2));
