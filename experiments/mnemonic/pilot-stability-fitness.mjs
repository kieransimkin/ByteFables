// Native suffix stability-objective ablation; historical search remains unchanged.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome,validateCandidate,syntheticFixtures} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {makeSuffixCandidate} from './suffix-candidate.mjs';
import {rotateWordRanks} from './constructive-search.mjs';
import {randomSource} from './evolve-functional.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';
import {compareStories} from './cross-story-interference.mjs';
import {ARMS,ALL_GOALS,STABILITY_ARM,makePublicFixtures,runMatchedArm} from './matched-fitness-search.mjs';
import {widthSelection,widthDeltas} from './width-balanced-fitness.mjs';
import {createLocalPruner} from './local-semantic-pruning.mjs';
import {decomposeMapping,aggregateMapping} from './encoding-stability.mjs';
import {mappingObservations,mappingFitness} from './mapping-fitness.mjs';
import {stabilityContrasts} from './stability-contrasts.mjs';
const [input,local,qualified,out]=process.argv.slice(2);
assert.ok(input&&local&&qualified&&out,'Usage: pilot-stability-fitness.mjs FROZEN LOCAL QUALIFIED OUT');
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{const b=readFileSync(p);assert.equal(hash(b),h,'Pinned input mismatch: '+p);return b;};
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/suffix-qualification-results-v1.json',import.meta.url)));
const old=JSON.parse(checked(join(local,'fitness-results','report.json'),'ff5adeeb462be376c2377b5f572c6728b9df9519b324c0ef3963d1975b892e07'));
const prefix=JSON.parse(checked(join(input,'minimized-mixed.genome.json'),old.source.frozenFileSha256['minimized-mixed.genome.json']));
const suffix=makeSuffixCandidate(prefix),baselines={prefix,suffix};
assert.equal(compileGenome(prefix).id,ledger.referenceId);assert.equal(compileGenome(suffix).id,ledger.candidateId);
const qualifiedGenome=JSON.parse(checked(join(qualified,ledger.candidateId+'.genome.json'),ledger.source.candidateFileSha256));
assert.equal(canonicalJSON(qualifiedGenome),canonicalJSON(suffix));
checked(join(qualified,'report.json'),ledger.source.reportSha256);
const paths={pronunciation:join(local,'fitness-evidence','pronunciation.json'),embeddings:join(local,'fitness-evidence','semantic-embeddings.json'),vocabulary:join(local,'fitness-evidence','vocabulary.txt')};
const lexical=validateLexicalEvidence(JSON.parse(checked(paths.pronunciation,old.source.evidenceSha256.pronunciation)));
const semantic=validateSemanticEmbeddings(JSON.parse(checked(paths.embeddings,old.source.evidenceSha256.embeddings)));
checked(paths.vocabulary,old.source.evidenceSha256.vocabulary);
const {model}=trainQuality(JSON.parse(checked(new URL('./quality-labels-v0.json',import.meta.url),old.source.labelsSha256)));
const localPruner=createLocalPruner(semantic),caps=old.source.caps;
const config={seeds:[0x4d463a01,0x4d463a02,0x4d463a03,0x4d463a04],generations:3,selectionPerSize:32,holdoutPerSize:64,layouts:['suffix'],policies:['local-random','local-semantic'],objectives:['quality','quality-stability'],retainIncumbent:true};
const fixtureSet=new Set();
for(const seed of config.seeds)for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?config.selectionPerSize:config.holdoutPerSize,hash)){assert.ok(!fixtureSet.has(x));fixtureSet.add(x);}
function isSubset(g,compact){
 // Preserve the entire executable program and resource topology. Only word
 // lists may rotate or shrink, and every retained word must be from its
 // original edge. This preserves the original clause language inclusion.
 const copy=structuredClone(g);
 if(copy.resources.sentences.length!==compact.resources.sentences.length)return false;
 for(let i=0;i<copy.resources.sentences.length;i++){
  const a=copy.resources.sentences[i].graph.nodes,b=compact.resources.sentences[i].graph.nodes;
  if(Object.keys(a).length!==Object.keys(b).length)return false;
  for(const [id,node] of Object.entries(a)){
   const source=b[id];if(!source||node.edges.length!==source.edges.length)return false;
   for(let j=0;j<node.edges.length;j++){
    const edge=node.edges[j],old=source.edges[j],allowed=new Set(old.words);
    if(!edge.words.length||new Set(edge.words).size!==edge.words.length||edge.words.some(w=>!allowed.has(w)))return false;
    edge.words=[...old.words];
   }
  }
 }
 return canonicalJSON(copy)===canonicalJSON(compact);
}

function score(genome,fixtures){
 const c=compileGenome(genome),risk=createSemanticDistinctivenessScorer(genome,semantic),confusions=lexicalConfusions(lexical,genome);
 const totals={coherent:0,recallDistinctiveness:0,semanticDistinctiveness:0,pronunciationCoverage:0,withinStoryNearPhoneFraction:0,crossClauseRepeatFraction:0,vocabularyHomophoneFraction:0,semanticTokenCoverage:0,alternativeCoverage:0,completeSlotCoverage:0,fixedSlotFraction:0,unparsedFraction:0};
 const texts=[],bySize=Object.fromEntries([32,33].map(n=>[n,{stories:0,...Object.fromEntries(Object.keys(totals).map(k=>[k,0]))}]));
 for(const x of fixtures){
  const res=c.run('encode',[x]).value;assert.equal(res.tag,'some');
  const back=c.run('decode',[res.value]).value;assert.equal(back.tag,'some');assert.equal(back.value,x);
  const q=scoreStory(model,res.value),p=scoreRecallDistinctiveness(lexical,res.value,confusions.confusable),s=risk.score(res.value);
  const row={coherent:q.coherent,...p,...s};
  const stratum=bySize[x.length/2];assert.ok(stratum);stratum.stories++;
  for(const k of Object.keys(totals)){assert.ok(Number.isFinite(row[k])&&row[k]>=0&&row[k]<=1);totals[k]+=row[k]/fixtures.length;stratum[k]+=row[k];}
  if(x.length===64)texts.push(res.value);
 }
 // Purely descriptive cross-story diagnostic; never used for selection.
 let pairs=0,wordPairs=0,nearPairs=0,exactPairs=0;
 for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++){
  const r=compareStories(texts[i],texts[j]);pairs++;
  wordPairs+=Number(r.sharedWordTypes>0);nearPairs+=Number(r.oneWordClausePairs>0);exactPairs+=Number(r.sharedClauseTypes>0);
 }
 for(const s of Object.values(bySize)){assert.ok(s.stories);for(const k of Object.keys(totals))s[k]/=s.stories;}
 return {...totals,stories:fixtures.length,overlap:{pairs,wordPairs,nearPairs,exactPairs},bySize};
}

mkdirSync(out,{recursive:true});const runs=[],stored=new Set();
function store(row){if(stored.has(row.id))return;stored.add(row.id);writeFileSync(join(out,row.id+'.genome.json'),JSON.stringify(row.genome,null,2)+'\n',{flag:'wx'});}
function nativeTexts(g,fixtures){const c=compileGenome(g);return fixtures.map(x=>{const r=c.run('encode',[x]).value;assert.equal(r.tag,'some');assert.deepEqual(c.run('decode',[r.value]).value,{tag:'some',value:x});return r.value;});}
for(const seed of config.seeds){
 const selection=makePublicFixtures(seed,'selection',config.selectionPerSize,hash),holdout=makePublicFixtures(seed,'holdout',config.holdoutPerSize,hash);
 assert.equal(new Set([...selection,...holdout]).size,selection.length+holdout.length);
 const gateFixtures=[...new Set([...syntheticFixtures(0),...selection])],arms=[],baselineRawSelection={},holdoutContext={};
 // Every arm is selected before evaluating any holdout.
 for(const layout of config.layouts){
  const compact=baselines[layout],cache=new Map(),selectionReference=nativeTexts(compact,selection);
  function evaluate(genome){
   const id=hash(canonicalJSON(genome));if(cache.has(id))return cache.get(id);
   let result;
   try{
    assert.ok(isSubset(genome,compact),'Not a placement-specific frozen-language subset');
    const cert=verifyConstruction(genome);
    assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);
    assert.deepEqual(cert.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
    const v=validateCandidate(genome,{fixtures:gateFixtures});
    assert.equal(v.status,'tested',v.reason);assert.equal(v.mutationAccepts,0);
    const selectionMapping=mappingObservations(selection,selectionReference,nativeTexts(genome,selection));
    result={id,status:'qualified',genome,certificate:cert,selection:score(genome,selection),selectionMapping,validation:{tests:v.tests,mutations:v.mutations,mutationAccepts:v.mutationAccepts}};
   }catch(e){result={id,status:'rejected',reason:String(e.message).slice(0,240)};}
   cache.set(id,result);return result;
  }
  const base=evaluate(compact);assert.equal(base.status,'qualified',base.reason);baselineRawSelection[layout]=base.selection;
  assert.equal(mappingFitness(base.selectionMapping).worstWidth,1);
  for(const policy of config.policies)for(const objective of config.objectives){
   const arm=objective==='quality'?ARMS[3]:STABILITY_ARM;
   const wrap=row=>row.status==='qualified'?{...row,rawSelection:row.selection,selection:{...widthSelection(row.selection,base.selection,'worst-width'),...(objective==='quality-stability'?{mappingStability:mappingFitness(row.selectionMapping).worstWidth}:{})}}:row;
   const a=runMatchedArm({arm,seed,generations:config.generations,baseline:wrap(base),random:randomSource,propose:()=>{throw Error('described proposals required')},proposeDescribed:(g,rng,op)=>op==='rotation'?{genome:rotateWordRanks(g,rng),proposal:{status:'rank-rotation'}}:localPruner.propose(g,rng,policy),evaluate:g=>wrap(evaluate(g)),retainIncumbent:true});
   arms.push({...a,arm:policy+'-'+objective,layout,policy,objective});
  }
  holdoutContext[layout]={base,cache};
 }
 const locked=arms.map(a=>({arm:a.arm,seed,ids:a.finalists.map(x=>x.id)}));
 writeFileSync(join(out,'selection-'+seed+'.json'),JSON.stringify(locked,null,2)+'\n',{flag:'wx'});
 const baselineHoldout={},heldCache=new Map();
 for(const layout of config.layouts){
  baselineHoldout[layout]=score(baselines[layout],holdout);
  holdoutContext[layout].texts=nativeTexts(baselines[layout],holdout);
 }
 function held(a,row){
  store(row);
  if(!heldCache.has(row.id)){
   const q=score(row.genome,holdout),texts=nativeTexts(row.genome,holdout),ref=holdoutContext[a.layout].texts;
   heldCache.set(row.id,{holdout:q,mapping:mappingObservations(holdout,ref,texts)});
  }
  const h=heldCache.get(row.id);
  return {id:row.id,checksumBits:row.certificate.checksumBits,bounds:row.certificate.sizes.map(({size,maxWords})=>({size,maxWords})),validation:row.validation,rawSelection:row.rawSelection,selection:row.selection,selectionMapping:row.selectionMapping,selectionMappingFitness:mappingFitness(row.selectionMapping),holdoutMappingFitness:mappingFitness(h.mapping),selectionDeltaByWidth:widthDeltas(row.rawSelection,baselineRawSelection[a.layout]),...h,holdoutDeltaByWidth:widthDeltas(h.holdout,baselineHoldout[a.layout])};
 }
 runs.push({seed,selectionFixtureSha256:hash(JSON.stringify(selection)),holdoutFixtureSha256:hash(JSON.stringify(holdout)),locked,baselineRawSelection,baselineHoldout,selectionEvaluations:[...holdoutContext.suffix.cache.values()].map(row=>row.status==='qualified'?{id:row.id,status:row.status,rawSelection:row.selection,selectionMapping:row.selectionMapping,selectionMappingFitness:mappingFitness(row.selectionMapping),validation:row.validation}:{id:row.id,status:row.status,reason:row.reason}),arms:arms.map(a=>({...a,finalists:a.finalists.map(row=>held(a,row))}))});
}
const byArm=Object.fromEntries(config.policies.flatMap(policy=>config.objectives.map(objective=>{
 const id=policy+'-'+objective;
 return [id,Object.fromEntries([32,33].map(w=>[w,aggregateMapping(runs.map(r=>decomposeMapping(r.arms.find(a=>a.arm===id).finalists.map(f=>({id:f.id,...f.mapping})),ledger.candidateId,w)))]))];
})));
const report={schema:'BFL-stability-fitness/1',config,source:{prefixId:ledger.referenceId,suffixId:ledger.candidateId,localReportSha256:'ff5adeeb462be376c2377b5f572c6728b9df9519b324c0ef3963d1975b892e07',qualificationReportSha256:ledger.source.reportSha256,evidenceSha256:old.source.evidenceSha256,labelsSha256:old.source.labelsSha256,caps},runs,byArm,contrasts:stabilityContrasts(runs,config.policies,ledger.candidateId),limitations:'Native suffix only. Matched quality-only versus quality-plus-stability selection crossed with local random/semantic targeting. All arms measure mapping on selection and holdout; only the four-objective arm uses it for ranking. Incumbents may dominate stability; conditional summaries report explicit denominators. No holdout selection, human recall claim, compatibility or promotion.'};
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({schema:report.schema,attempts:runs.flatMap(r=>r.arms.flatMap(a=>a.attempts)).length,locks:runs.map(r=>r.locked)},null,2));
