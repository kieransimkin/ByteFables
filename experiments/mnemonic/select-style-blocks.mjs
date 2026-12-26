// Context-conditioned block removal under exact capacity constraints.
// All inputs and emitted examples are public research fixtures.
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome,syntheticFixtures,validateCandidate,EXPANDED_SCHEMA} from './functional-genome.mjs';
import {makeBandSeed} from './prefix-bands.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {checkLanguageInclusion,qualifyLanguage,candidateStoryValidator} from './grammar-language-policy.mjs';
import {scoreGenomeQuality} from './quality-fitness.mjs';
import {packGenome} from './genome-archive.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {STYLE_OBJECTIVES,weightedQuality,validateTrack} from './style-tailoring.mjs';
import {pathBlocks,pruneBlocks,lengthCounts,remainingCounts,boundsFromCounts,maxFeasiblePrefix,orderBlocks,sampleBlock} from './style-blocks.mjs';
const [out,prior,ensemblePath,blocksPath,scoresPath,compoundPath,compoundEv,scenePath,sceneEv]=process.argv.slice(2);
if(!sceneEv)throw Error('Usage: select-style-blocks.mjs OUT PRIOR ENSEMBLE BLOCKS SCORES COMPOUND_PACK EVIDENCE SCENE_PACK EVIDENCE');
const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex'),hash=s=>createHash('sha256').update(s).digest('hex');
const prev=read(join(prior,'report.json')),ensemble=read(ensemblePath),data=read(blocksPath),evidence=read(scoresPath);
if(prev.schema!=='BFL-style-refinement/0'||ensemble.schema!=='BFL-specialist-ensemble/0'||data.schema!=='BFL-style-blocks/0'||evidence.schema!=='BFL-style-block-scores/0'||
 data.provenance.previousReportSha256!==sha(join(prior,'report.json'))||data.provenance.ensembleSha256!==sha(ensemblePath)||evidence.provenance.blocksSha256!==sha(blocksPath))throw Error('Block selection provenance mismatch');
const inputs=[[compoundPath,compoundEv],[scenePath,sceneEv]].map(([p,e])=>({pack:read(p),table:read(e),packSha256:sha(p),evidenceSha256:sha(e)}));
const boundaries=new Set(syntheticFixtures(0));
const sample=(n,seed)=>syntheticFixtures(n,seed).filter(x=>!boundaries.has(x));
const selection=sample(12,0x424c4f43),holdout=sample(32,0x42484f4c),validation=syntheticFixtures(4,0x4256414c),review=sample(12,0x42524556).filter(x=>x.length===64);
const reports=[],blind=[],key=[],diagnostics=[];
mkdirSync(out,{recursive:true});
for(const [i,id] of ['compact','quirky'].entries()){
 const compact=id==='compact',old=prev.reports.find(r=>r.track.id===id),track=validateTrack(old.track),source=read(join(prior,id+'.genome.json')),compiled=compileGenome(source);
 const input=inputs[i],model={...ensemble.surfaceModel,lexicalEvidence:input.table},exported=data.tracks.find(t=>t.track.id===id),scored=evidence.tracks.find(t=>t.id===id);
 if(compiled.id!==old.selected.id||exported.genomeSha256!==compiled.id||scored.genomeSha256!==compiled.id||exported.evidenceSha256!==input.evidenceSha256||old.selected.packSha256!==input.packSha256||old.selected.evidenceSha256!==input.evidenceSha256||JSON.stringify(exported.track)!==JSON.stringify(track))throw Error('Flagship source mismatch');
 const s=source.resources.sentences[0],ref={...input.pack,profiles:input.pack.profiles.filter(p=>p.id===s.id)};
 if(ref.profiles.length!==1)throw Error('Missing exact source profile');
 const graph=s.graph,counts=lengthCounts(graph),blocks=pathBlocks(graph,{lengths:compact?[2]:null});
 if(canonicalJSON(blocks)!==canonicalJSON(exported.blocks.map(({samples,surface,...b})=>b)))throw Error('Block manifest does not reproduce');
 if(exported.blocks.some((b,j)=>canonicalJSON(b.samples)!==canonicalJSON(sampleBlock(graph,blocks[j],id+':'+compiled.id,6))))throw Error('Block samples changed');
 const by=new Map(scored.scores.map(r=>[r.id,r]));
 if(scored.scores.length!==blocks.length||by.size!==blocks.length||exported.blocks.some(b=>by.get(b.id)?.surface!==b.surface||compact&&!Number.isFinite(by.get(b.id)?.context)))throw Error('Scored block mismatch');
 // Capacity-weighted mean of a bounded context-lift heuristic among
 // retained two-word blocks. This is estimated on selection samples,
 // not a probability, not measured on held-out stories.
 function retainedContext(removed){
  if(!compact)return null;
  const bad=new Set(removed.map(b=>b.id));let n=0,score=0;
  for(const b of blocks)if(!bad.has(b.id)){
   const weight=Number(BigInt(b.capacity)),z=by.get(b.id).context;
   n+=weight;score+=weight/(1+Math.exp(-Math.max(-40,Math.min(40,z/3))));
  }
  return n?score/n:0;
 }
 const candidates=[],skipped=[],live=new Map(),proposals=[],orders=[];
 function consider(mode,fraction,removed){
  const expected=remainingCounts(counts,removed),bounds=boundsFromCounts(expected);
  if(bounds.some(b=>b.maxWords===null)||bounds[0].maxWords>track.maxWords32)throw Error('Proposal exceeded exact cap');
  let genome=source,pruned=graph,c=compiled,cert;
  try{
   if(removed.length){
    pruned=pruneBlocks(graph,removed);
    if(!pruned)throw Error('Unexpected empty language');
    genome=makeBandSeed({...source.resources,sentences:[{id:s.id,graph:pruned}]},{checkBytes:4,expandedResources:source.schema===EXPANDED_SCHEMA});
    c=compileGenome(genome);
   }
   cert=verifyConstruction(genome);
   if(cert.status!=='construction-verified'||cert.checksumBits!==32||cert.sizes.some((b,i)=>b.maxWords!==bounds[i].maxWords))throw Error('Certified bounds differ from exact deletion counts');
  }catch(e){
   if(!/budget exceeded|exceeds .*MB|token occurrence budget|Invalid node set|Invalid node |exceeds node budget/i.test(e.message))throw e;
   skipped.push({mode,fraction,removedBlocks:removed.length,reason:e.message});return;
  }
  const actual=lengthCounts(pruned);
  if([...expected].some(([l,n])=>(actual.get(l)??0n)!==n)||[...actual].some(([l])=>!expected.has(l)))throw Error('Constructed length counts disagree');
  if(!checkLanguageInclusion(pruned,[graph]).included)throw Error('Deletion candidate broadened the previous winner');
  const surface=scoreGenomeQuality(genome,model,selection,STYLE_OBJECTIVES).objectiveValues;
  const context=retainedContext(removed),surfaceScore=weightedQuality(surface,track);
  // The compact selection explicitly incorporates the new context signal.
  // Quirky intentionally has no masked-fluency objective.
  const selectionScore=surfaceScore+(compact ? .1*context : 0);
  const removedCounts=Object.fromEntries([...counts].map(([l,n])=>[l,(n-expected.get(l)).toString()]));
  const record={id:c.id,mode,fraction,removedBlocks:removed.length,removedCounts,bounds:cert.sizes.map(b=>({size:b.size,maxWords:b.maxWords})),maxWords32:bounds[0].maxWords,
    selection:surface,surfaceScore,retainedContext:context,selectionScore};
  candidates.push(record);live.set(c.id,{genome,record});proposals.push({id:c.id,mode,fraction,removed:removed.map(b=>b.id)});
 }
 consider('baseline',0,[]);
 for(const mode of compact?['surface','context','random']:['surface','random']){
  const order=orderBlocks(blocks,scored.scores,mode,'BFL-block-random-v0:'+id),max=maxFeasiblePrefix(counts,order,track.maxWords32);
  orders.push({mode,maxFeasibleBlocks:max});
  for(const n of [...new Set([Math.floor(max/2),max])].filter(n=>n>0))consider(mode,n/max,order.slice(0,n));
 }
 // Random deletion is a control, not an eligible promotion path.
 const eligible=candidates.filter(r=>r.mode!=='random');
 eligible.sort((a,b)=>(compact?a.maxWords32-b.maxWords32:0)||b.selectionScore-a.selectionScore||a.maxWords32-b.maxWords32||a.id.localeCompare(b.id));
 const chosen=eligible[0],winner=live.get(chosen.id).genome;
 const qualification=qualifyLanguage(winner,'valency',ref),certificate=verifyConstruction(winner);
 if(qualification.status!=='reference-qualified'||certificate.status!=='construction-verified'||certificate.checksumBits!==32)throw Error('Selected language/certificate rejected');
 const valid=validateCandidate(winner,{fixtures:validation,validateStory:candidateStoryValidator(winner,ref,'valency')});
 if(valid.status!=='tested')throw Error('Selected recovery failed '+JSON.stringify(valid));
 // Freeze choice BEFORE held-out scoring; compare all arms, no re-selection.
 const measured=candidates.map(r=>({...r,heldOut:scoreGenomeQuality(live.get(r.id).genome,model,holdout,STYLE_OBJECTIVES).objectiveValues}));
 const w=compileGenome(winner);
 for(const payload of review){
  const a=compiled.run('encode',[payload]).value.value,b=w.run('encode',[payload]).value.value;
  if(a===b)continue;
  const rid=hash('BFL-style-review-v0:'+id+':'+payload).slice(0,24),swap=parseInt(rid[0],16)%2;
  blind.push({id:rid,task:compact?'precise and easy to transcribe':'distinctive and easy to visualise',left:swap?b:a,right:swap?a:b,choice:null,comment:''});
  key.push({id:rid,track:id,left:swap?'selected':'baseline',right:swap?'baseline':'selected',baselineId:compiled.id,selectedId:w.id});
 }
 if(compact)for(const [arm,c] of [['baseline',compiled],['selected',w]]){
  const stories=holdout.filter(x=>[64,66].includes(x.length)).map(x=>c.run('encode',[x]).value.value);
  diagnostics.push({arm,id:c.id,stories});
 }
 atomicWriteJSON(join(out,id+'.genome.json'),winner);atomicWriteJSON(join(out,id+'.archive.json'),packGenome(winner));
 reports.push({track,sourceId:compiled.id,blockCount:blocks.length,orders,proposals,skipped,candidates:measured,
  selected:{...chosen,heldOut:measured.find(r=>r.id===chosen.id).heldOut,qualification,certificate,validation:{status:valid.status,tests:valid.tests,bySize:valid.bySize},examples:holdout.filter(x=>x.length===64).slice(0,3).map(x=>w.run('encode',[x]).value.value)}});
}
const report={schema:'BFL-style-block-selection/0',provenance:{blocksSha256:sha(blocksPath),scoresSha256:sha(scoresPath),previousReportSha256:sha(join(prior,'report.json')),ensembleSha256:sha(ensemblePath),selectionSeed:0x424c4f43,heldOutSeed:0x42484f4c,validationSeed:0x4256414c,reviewSeed:0x42524556},reports,
 warning:'Deletion-only research, exact capacities, sampled rectangular group scores. Context lift is uncalibrated and only used for Compact; random control uses its own feasible prefix, not matched deletion mass. No human ratings or automatic registration.'};
atomicWriteJSON(join(out,'report.json'),report);
atomicWriteJSON(join(out,'compact-context-holdout.json'),{schema:'BFL-compact-context-holdout/0',reportSha256:sha(join(out,'report.json')),arms:diagnostics});
blind.sort((a,b)=>hash('BFL-review-order:'+a.id).localeCompare(hash('BFL-review-order:'+b.id)));
atomicWriteJSON(join(out,'blind-style-review.json'),{schema:'BFL-blind-style-review/0',instructions:'Compare the two public synthetic texts for the stated task. Mark left, right, tie, or leave null if unsure. This is a preference judgement, not a memory experiment. Do not inspect the separate key before rating.',rows:blind});
atomicWriteJSON(join(out,'blind-style-review-key.json'),{schema:'BFL-blind-style-review-key/0',tasksSha256:sha(join(out,'blind-style-review.json')),rows:key});
console.log(JSON.stringify({schema:report.schema,reports:reports.map(r=>({track:r.track,blockCount:r.blockCount,orders:r.orders,candidates:r.candidates,skipped:r.skipped,selected:r.selected})),reviewPairs:blind.length,warning:report.warning},null,2));
