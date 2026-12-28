// Native 2x2 placement/targeting experiment. No holdout-driven selection.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome,validateCandidate,syntheticFixtures} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {rotateWordRanks} from './constructive-search.mjs';
import {randomSource} from './evolve-functional.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';
import {compareStories} from './cross-story-interference.mjs';
import {ARMS,ALL_GOALS,makePublicFixtures,runMatchedArm} from './matched-fitness-search.mjs';
import {widthSelection,widthDeltas} from './width-balanced-fitness.mjs';
import {createLocalPruner} from './local-semantic-pruning.mjs';
import {makeSuffixCandidate} from './suffix-candidate.mjs';
import {compareEncodings,summarizeMapping} from './encoding-stability.mjs';
const [frozen,local,qualified,out]=process.argv.slice(2);
assert.ok(frozen&&local&&qualified&&out,'Usage: pilot-native-suffix-evolution.mjs FROZEN LOCAL QUALIFIED OUT');
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{const b=readFileSync(p);assert.equal(hash(b),h,'Pinned file mismatch: '+p);return b;};
const readLedger=name=>JSON.parse(readFileSync(new URL('../../docs/research-paper/'+name,import.meta.url)));
const ledger=readLedger('local-semantic-results-v1.json'),q=readLedger('suffix-qualification-results-v1.json');
const source=JSON.parse(checked(join(local,'fitness-results','report.json'),ledger.source.reportSha256)).source;
const prefix=JSON.parse(checked(join(frozen,'minimized-mixed.genome.json'),source.frozenFileSha256['minimized-mixed.genome.json']));
const suffix=JSON.parse(checked(join(qualified,q.candidateId+'.genome.json'),q.source.candidateFileSha256));
checked(join(qualified,'report.json'),q.source.reportSha256);
assert.equal(canonicalJSON(makeSuffixCandidate(prefix)),canonicalJSON(suffix));
const baselines={prefix,suffix},baselineIds={prefix:q.referenceId,suffix:q.candidateId};
for(const l of Object.keys(baselines))assert.equal(compileGenome(baselines[l]).id,baselineIds[l]);
const evidence=join(local,'fitness-evidence');
const lexical=validateLexicalEvidence(JSON.parse(checked(join(evidence,'pronunciation.json'),source.evidenceSha256.pronunciation)));
const semantic=validateSemanticEmbeddings(JSON.parse(checked(join(evidence,'semantic-embeddings.json'),source.evidenceSha256.embeddings)));
checked(join(evidence,'vocabulary.txt'),source.evidenceSha256.vocabulary);
const {model}=trainQuality(JSON.parse(checked(new URL('./quality-labels-v0.json',import.meta.url),source.labelsSha256)));
const caps=source.caps,balanced=true,localPruner=createLocalPruner(semantic);
const config={seeds:[0x4d463901,0x4d463902,0x4d463903,0x4d463904],generations:3,selectionPerSize:32,holdoutPerSize:64,placements:['prefix','suffix'],policies:['local-random','local-semantic'],retainIncumbent:true};
const proof=g=>{
 const cert=verifyConstruction(g);
 if(cert.status!=='construction-verified'||cert.checksumBits!==32)return {reason:'construction or checksum'};
 if(!Array.isArray(cert.sizes)||cert.sizes.length!==caps.length||caps.some(x=>!Number.isSafeInteger(cert.sizes.find(y=>y.size===x.size)?.maxWords)||cert.sizes.find(y=>y.size===x.size).maxWords>x.maxWords))return {reason:'certified word ceiling'};
 return {cert};
};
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
 return {...totals,stories:fixtures.length,overlap:{pairs,wordPairs,nearPairs,exactPairs},...(balanced?{bySize}:{})};
}

mkdirSync(out,{recursive:true});
const stored=new Set();
function saveGenome(id,g){
 assert.equal(hash(canonicalJSON(g)),id);
 if(stored.has(id))return;
 stored.add(id);writeFileSync(join(out,id+'.genome.json'),JSON.stringify(g,null,2)+'\n',{flag:'wx'});
}
const runs=[],widths=[32,33],allFixtures=new Set();
for(const seed of config.seeds){
 const selection=makePublicFixtures(seed,'selection',config.selectionPerSize,hash),holdout=makePublicFixtures(seed,'holdout',config.holdoutPerSize,hash);
 for(const p of [...selection,...holdout]){assert.ok(!allFixtures.has(p));allFixtures.add(p);}
 const gateFixtures=[...new Set([...syntheticFixtures(0),...selection])],arms=[],baselineRows={},uniqueEvaluations={};
 for(const placement of config.placements){
  const genome=baselines[placement],cache=new Map();
  function evaluate(g){
   const id=hash(canonicalJSON(g));if(cache.has(id))return cache.get(id);
   let row;
   try{
    assert.ok(isSubset(g,genome),'Not a layout-specific reference language subset');
    const p=proof(g);
    if(p.reason)row={id,status:'rejected',reason:p.reason};
    else{
     const v=validateCandidate(g,{fixtures:gateFixtures});
     if(v.status!=='tested'||v.mutationAccepts!==0)row={id,status:'rejected',reason:'validation: '+(v.reason??v.code??v.status)};
     else row={id,status:'qualified',genome:g,certificate:p.cert,selection:score(g,selection),validation:{tests:v.tests,mutations:v.mutations,mutationAccepts:v.mutationAccepts}};
    }
   }catch(e){row={id,status:'rejected',reason:String(e.message).slice(0,240)};}
   cache.set(id,row);return row;
  }
  const base=evaluate(genome);assert.equal(base.status,'qualified',base.reason);baselineRows[placement]=base;
  const wrap=row=>row.status==='qualified'?{...row,rawSelection:row.selection,selection:widthSelection(row.selection,base.selection,'worst-width')}:row;
  for(const policy of config.policies){
   const a=runMatchedArm({arm:ARMS[3],seed,generations:config.generations,baseline:wrap(base),random:randomSource,propose:()=>{throw Error('described proposal required');},proposeDescribed:(g,rng,op)=>op==='rotation'?{genome:rotateWordRanks(g,rng),proposal:{status:'rank-rotation'}}:localPruner.propose(g,rng,policy),evaluate:g=>wrap(evaluate(g)),retainIncumbent:true});
   arms.push({...a,arm:placement+'-'+policy,placement,policy,selectionPolicy:'worst-width'});
  }
  uniqueEvaluations[placement]=cache.size;
 }
 // All four fronts must be locked before any held-out score is computed.
 const locked=arms.map(a=>({arm:a.arm,seed,ids:a.finalists.map(x=>x.id)}));
 writeFileSync(join(out,'selection-'+seed+'.json'),JSON.stringify(locked,null,2)+'\n',{flag:'wx'});
 const refs={},holdCache=new Map(),textCache=new Map();
 const texts=(id,g)=>{if(!textCache.has(id)){const c=compileGenome(g);textCache.set(id,holdout.map(p=>{const e=c.run('encode',[p]).value;assert.equal(e.tag,'some');assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:p});return e.value;}));}return textCache.get(id);};
 for(const l of config.placements){
  const b=baselineRows[l];saveGenome(b.id,b.genome);const h=score(b.genome,holdout);holdCache.set(b.id,h);
  refs[l]={id:b.id,rawSelection:b.selection,holdout:h};texts(b.id,b.genome);
 }
 const held=arms.map(a=>({...a,finalists:a.finalists.map(f=>{
  saveGenome(f.id,f.genome);
  if(!holdCache.has(f.id))holdCache.set(f.id,score(f.genome,holdout));
  const h=holdCache.get(f.id),b=refs[a.placement],reference=texts(b.id,baselines[a.placement]),candidate=texts(f.id,f.genome);
  const mapping=holdout.map((p,i)=>({bytes:p.length/2,index:i%config.holdoutPerSize,...compareEncodings(reference[i],candidate[i])}));
  return {id:f.id,bounds:f.certificate.sizes.map(({size,maxWords})=>({size,maxWords})),checksumBits:f.certificate.checksumBits,validation:f.validation,selection:f.selection,rawSelection:f.rawSelection,holdout:h,selectionDeltaByWidth:widthDeltas(f.rawSelection,b.rawSelection),holdoutDeltaByWidth:widthDeltas(h,b.holdout),mapping:{observations:mapping,byWidth:Object.fromEntries(widths.map(w=>[w,summarizeMapping(mapping.filter(x=>x.bytes===w))]))}};
 })}));
 runs.push({seed,selectionFixtureSha256:hash(JSON.stringify(selection)),holdoutFixtureSha256:hash(JSON.stringify(holdout)),locked,baselines:refs,arms:held,uniqueEvaluations});
}
const report={schema:'BFL-native-suffix-evolution/1',config,source:{localReportSha256:ledger.source.reportSha256,qualificationReportSha256:q.source.reportSha256,baselineIds,caps,evidenceSha256:source.evidenceSha256,labelsSha256:source.labelsSha256},runs,limitations:'Matched native placement by local targeting experiment on fresh public fixtures. Same three worst-width proxy objectives and matched opportunity budgets. Absolute native holdout scores and own-baseline deltas retained; mapping is descriptive only. No human recall inference or promotion.'};
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({config,runs:runs.map(r=>({seed:r.seed,uniqueEvaluations:r.uniqueEvaluations,arms:r.arms.map(a=>({arm:a.arm,attempts:a.attempts.length,finalists:a.finalists.map(f=>f.id)}))}))},null,2));
