// Public synthetic matched evolution of Compact23 descendants only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome,validateCandidate,syntheticFixtures} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {loadCodecs} from './compact23-recall.mjs';
import {rotateWordRanks,pruneWordRanks} from './constructive-search.mjs';
import {randomSource} from './evolve-functional.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';
import {compareStories} from './cross-story-interference.mjs';
import {ARMS,ALL_GOALS,makePublicFixtures,runMatchedArm} from './matched-fitness-search.mjs';
import {widthSelection,widthDeltas,semanticFloor} from './width-balanced-fitness.mjs';
import {proposeGlobalPrune,describeGlobalPrune} from './directed-vocabulary-pruning.mjs';
import {createLocalPruner} from './local-semantic-pruning.mjs';
const [input,evidenceDir,out,profile='smoke']=process.argv.slice(2);
assert.ok(input&&evidenceDir&&out&&['smoke','extended','width-balanced','directed-pruning','directed-replication','weighted-pruning','semantic-floor','local-semantic-pruning'].includes(profile),'Usage: pilot-matched-fitness.mjs FROZEN EVIDENCE OUT smoke|extended|width-balanced|directed-pruning|directed-replication|weighted-pruning|semantic-floor|local-semantic-pruning');
const hash=s=>createHash('sha256').update(s).digest('hex'),read=p=>JSON.parse(readFileSync(p,'utf8'));
const compact=read(join(input,'minimized-mixed.genome.json')),control=read(join(input,'baseline.genome.json'));
loadCodecs(input); // Existing source identity and proof gates.
const compactId=compileGenome(compact).id,controlId=compileGenome(control).id;
assert.equal(compactId,'b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117');
assert.equal(controlId,'d8aea10c8e67c51ca2d93856163b9d1270f8feb7618b03d13b8765cd726d8881');
const paths={pronunciation:join(evidenceDir,'pronunciation.json'),embeddings:join(evidenceDir,'semantic-embeddings.json'),vocabulary:join(evidenceDir,'vocabulary.txt')};
const lexical=validateLexicalEvidence(read(paths.pronunciation)),semantic=validateSemanticEmbeddings(read(paths.embeddings));
const vocabularySha256=hash(readFileSync(paths.vocabulary));
assert.equal(lexical.provenance.vocabularySha256,vocabularySha256);assert.equal(semantic.provenance.vocabularySha256,vocabularySha256);
assert.equal(lexical.provenance.sourceSha256,'81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22');
const labelsPath=new URL('./quality-labels-v0.json',import.meta.url),labels=read(labelsPath);
const {model}=trainQuality(labels); // same surface coherence score in every arm
const caps=verifyConstruction(compact).sizes.map(({size,maxWords})=>({size,maxWords}));
assert.equal(caps.find(x=>x.size===32).maxWords,23);
const replication=profile==='directed-replication';
const weighted=profile==='weighted-pruning';
const floor=profile==='semantic-floor';
const local=profile==='local-semantic-pruning',localPruner=local?createLocalPruner(semantic):null;
const directed=profile==='directed-pruning'||replication||weighted||floor||local,balanced=profile==='width-balanced'||directed;
const config=local?{seeds:[0x4d463801,0x4d463802,0x4d463803,0x4d463804],generations:3,selectionPerSize:32,holdoutPerSize:64,policies:['homophone-weighted','local-random','local-semantic'],retainIncumbent:true}:
 floor?{seeds:[0x4d463701,0x4d463702,0x4d463703,0x4d463704],generations:4,selectionPerSize:32,holdoutPerSize:64,policies:['weighted-unconstrained','weighted-semantic-floor'],retainIncumbent:true}:
 weighted?{seeds:[0x4d463601,0x4d463602,0x4d463603,0x4d463604],generations:3,selectionPerSize:16,holdoutPerSize:32,policies:['random-type','homophone-directed','homophone-weighted'],retainIncumbent:true}:
 replication?{seeds:[0x4d463501,0x4d463502,0x4d463503,0x4d463504,0x4d463505,0x4d463506],generations:3,selectionPerSize:16,holdoutPerSize:32,policies:['random-type','homophone-directed'],retainIncumbent:true}:
 directed?{seeds:[0x4d463401,0x4d463402],generations:3,selectionPerSize:16,holdoutPerSize:32,policies:['random-type','homophone-directed'],retainIncumbent:true}:
 balanced?{seeds:[0x4d463301,0x4d463302],generations:3,selectionPerSize:16,holdoutPerSize:32,policies:['pooled','worst-width']}:
 profile==='smoke'?{seeds:[0x4d463101],generations:1,selectionPerSize:2,holdoutPerSize:4}:{seeds:[0x4d463201,0x4d463202],generations:3,selectionPerSize:4,holdoutPerSize:12};
const proof=g=>{
 const cert=verifyConstruction(g);
 if(cert.status!=='construction-verified'||cert.checksumBits!==32)return {reason:'construction or checksum'};
 if(!Array.isArray(cert.sizes)||cert.sizes.length!==caps.length||caps.some(x=>!Number.isSafeInteger(cert.sizes.find(y=>y.size===x.size)?.maxWords)||cert.sizes.find(y=>y.size===x.size).maxWords>x.maxWords))return {reason:'certified word ceiling'};
 return {cert};
};
function isSubset(g){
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
 return {...totals,stories:fixtures.length,overlap:{pairs,wordPairs,nearPairs,exactPairs},...(balanced?{bySize}:{})};
}
mkdirSync(out,{recursive:true});
const stored=new Set();
function saveGenome(row){
 if(stored.has(row.id))return;
 stored.add(row.id);writeFileSync(join(out,row.id+'.genome.json'),JSON.stringify(row.genome,null,2)+'\n',{flag:'wx'});
}
const runs=[];
for(const seed of config.seeds){
 const selection=makePublicFixtures(seed,'selection',config.selectionPerSize,hash),holdout=makePublicFixtures(seed,'holdout',config.holdoutPerSize,hash);
 assert.equal(new Set([...selection,...holdout]).size,selection.length+holdout.length);
 const gateFixtures=[...new Set([...syntheticFixtures(0),...selection])];
 const cache=new Map();
 function evaluate(genome){
  const id=hash(canonicalJSON(genome));if(cache.has(id))return cache.get(id);
  let result;
  try{
   assert.ok(isSubset(genome),'Not a frozen-language subset');
   const p=proof(genome);
   if(p.reason)result={id,status:'rejected',reason:p.reason};
   else{
    const v=validateCandidate(genome,{fixtures:gateFixtures});
    if(v.status!=='tested'||(balanced&&v.mutationAccepts!==0))result={id,status:'rejected',reason:'validation: '+(v.reason??v.code??v.status)};
    else result={id,status:'qualified',genome,certificate:p.cert,selection:score(genome,selection),validation:{tests:v.tests,mutations:v.mutations,mutationAccepts:v.mutationAccepts}};
   }
  }catch(e){result={id,status:'rejected',reason:String(e.message).slice(0,240)};}
  cache.set(id,result);return result;
 }
 const baseline=evaluate(compact);assert.equal(baseline.status,'qualified',baseline.reason);
 const propose=(g,rng,op)=>op==='rotation'?rotateWordRanks(g,rng):pruneWordRanks(g,rng);
 let arms;
 if(balanced){
  // Both arms have the same combined objectives, starting genome, fixtures,
  // RNG seed and proposal budget. Only the aggregation policy changes.
  arms=config.policies.map(policy=>{
   const selectionPolicy=directed?'worst-width':policy;
   const mutationPolicy=floor?'homophone-weighted':policy;
   const localArm=local&&policy.startsWith('local-');
   const enforceFloor=floor&&policy==='weighted-semantic-floor';
   const wrap=row=>{
    if(row.status!=='qualified')return row;
    if(enforceFloor&&!semanticFloor(row.selection,baseline.selection))return {id:row.id,status:'rejected',reason:'selection semantic floor',selectionDeltaByWidth:widthDeltas(row.selection,baseline.selection)};
    return {...row,rawSelection:row.selection,selection:widthSelection(row.selection,baseline.selection,selectionPolicy)};
   };
   const operator=directed?(g,rng,op)=>op==='rotation'?rotateWordRanks(g,rng):proposeGlobalPrune(g,lexical,rng,mutationPolicy):propose;
   const a=runMatchedArm({arm:ARMS[3],seed,generations:config.generations,baseline:wrap(baseline),random:randomSource,propose:operator,evaluate:g=>wrap(evaluate(g)),...(directed?{retainIncumbent:true,...(localArm?{proposeDescribed:(g,rng,op)=>op==='rotation'?{genome:rotateWordRanks(g,rng),proposal:{status:'rank-rotation'}}:localPruner.propose(g,rng,policy)}:{describeProposal:(before,after,op)=>op==='pruning'?describeGlobalPrune(before,after,lexical):{status:'rank-rotation'}})}:{})});
   return {...a,arm:policy,selectionPolicy,...(directed?{mutationPolicy}:{}),...(floor?{semanticFloor:enforceFloor}:{})};
  });
 }else arms=ARMS.map(arm=>runMatchedArm({arm,seed,generations:config.generations,baseline,random:randomSource,propose,evaluate}));
 // Freeze selected identifiers before any holdout scores are calculated.
 const locked=arms.map(a=>({arm:a.arm,seed,ids:a.finalists.map(x=>x.id)}));
 writeFileSync(join(out,'selection-'+seed+'.json'),JSON.stringify(locked,null,2)+'\n',{flag:'wx'});
 const baselineHoldout=score(compact,holdout),controlHoldout=score(control,holdout),holdCache=new Map([[compactId,baselineHoldout]]);
 function held(row){
  saveGenome(row);
  if(!holdCache.has(row.id))holdCache.set(row.id,score(row.genome,holdout));
  const q=holdCache.get(row.id);
  return {id:row.id,bounds:row.certificate.sizes.map(({size,maxWords})=>({size,maxWords})),checksumBits:row.certificate.checksumBits,
   validation:row.validation,selection:row.selection,holdout:q,deltaVsFrozen:Object.fromEntries(ALL_GOALS.map(k=>[k,q[k]-baselineHoldout[k]])),...(balanced?{rawSelection:row.rawSelection,selectionDeltaByWidth:widthDeltas(row.rawSelection,baseline.selection),holdoutDeltaByWidth:widthDeltas(q,baselineHoldout)}:{})};
 }
 runs.push({seed,selectionFixtureSha256:hash(JSON.stringify(selection)),holdoutFixtureSha256:hash(JSON.stringify(holdout)),locked,
  frozen:{compact23:baselineHoldout,control24:controlHoldout},...(local?{baselineRawSelection:baseline.selection}:{}),arms:arms.map(a=>({...a,finalists:a.finalists.map(held)})),
  uniqueEvaluations:cache.size});
}
const report={schema:'BFL-matched-fitness-ablation/1',profile,config,modelFamilies:{frozen:'NubFable',experimentalDescendants:'GlimmerFable'},source:{compactId,controlId,sourceRun:51981473040,caps,
 frozenFileSha256:Object.fromEntries(['minimized-mixed.genome.json','baseline.genome.json','report.json'].map(f=>[f,hash(readFileSync(join(input,f)))])),
 evidenceSha256:Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,hash(readFileSync(p))])),labelsSha256:hash(readFileSync(labelsPath))},runs,
 warning:'Bounded proxy-driven evolutionary ablation, not a human recall result or production promotion. New public fixture splits, not a private holdout; no model-generated judgements. Report all selected candidates, including frozen incumbent or no improvement.'};
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({schema:report.schema,profile,config,runs:runs.map(x=>({seed:x.seed,uniqueEvaluations:x.uniqueEvaluations,arms:x.arms.map(a=>({arm:a.arm,attempts:a.attempts,finalists:a.finalists.map(f=>({id:f.id,deltaVsFrozen:f.deltaVsFrozen}))}))}))},null,2));
