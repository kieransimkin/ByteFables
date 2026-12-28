// Read-only deterministic selection replay; no new fixtures or candidate selection.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome} from './functional-genome.mjs';
import {loadCodecs} from './compact23-recall.mjs';
import {rotateWordRanks} from './constructive-search.mjs';
import {randomSource} from './evolve-functional.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';
import {compareStories} from './cross-story-interference.mjs';
import {makePublicFixtures,ALL_GOALS,selectFront} from './matched-fitness-search.mjs';
import {widthSelection,widthDeltas,semanticFloor} from './width-balanced-fitness.mjs';
import {proposeGlobalPrune,describeGlobalPrune} from './directed-vocabulary-pruning.mjs';
import {createLocalPruner} from './local-semantic-pruning.mjs';
import {summarize} from './summarize-directed-pruning.mjs';
const [frozen,input,out,expectedReportSha]=process.argv.slice(2);
assert.ok(frozen&&input&&out&&/^[0-9a-f]{64}$/.test(expectedReportSha??''),'Usage: audit-matched-selection.mjs FROZEN ARTIFACT OUT REPORT_SHA256');
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(path,digest)=>{const b=readFileSync(path);assert.equal(hash(b),digest,'Pinned file mismatch: '+path);return b;};
const root=join(input,'fitness-results'),raw=checked(join(root,'report.json'),expectedReportSha),report=JSON.parse(raw),src=report.source;
assert.ok(['weighted-pruning','semantic-floor','local-semantic-pruning'].includes(report.profile),'unsupported audit profile');
const summary=summarize(report,seed=>readFileSync(join(root,'selection-'+seed+'.json')),id=>readFileSync(join(root,id+'.genome.json')));
if(report.profile==='semantic-floor'){
 const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/semantic-floor-results-v1.json',import.meta.url)));
 // The historical result ledger is immutable; later manually requested runs may
 // be audited without comparing their data to this different experiment.
 if(ledger.source.reportSha256===expectedReportSha){
  assert.deepEqual(summary.genomeSha256,ledger.source.genomeSha256);
  for(const [i,r] of summary.runs.entries()){
   const l=ledger.runs[i];assert.equal(r.seed,l.seed);assert.equal(summary.lockSha256[r.seed],l.lockSha256);
   assert.equal(r.selectionFixtureSha256,l.selectionFixtureSha256);assert.equal(r.holdoutFixtureSha256,l.holdoutFixtureSha256);
   for(const [j,a] of r.arms.entries()){
    const b=l.arms[j];assert.equal(a.policy,b.policy);assert.equal(a.diagnostics.allOutcomes.qualified,b.qualified);assert.equal(a.floorDiagnostics.floorRejected,b.floorRejected);
    assert.deepEqual(a.finalists.map(f=>f.id),b.finalists.map(f=>f.id));
    for(const [k,f] of a.finalists.entries())for(const [wi,w] of [32,33].entries()){
     for(const [mi,m] of ledger.columns.entries())assert.ok(Math.abs(f.delta[w][m]-b.finalists[k].holdout[wi][mi])<1e-12);
     for(const [mi,m] of ledger.columns.slice(0,3).entries())assert.ok(Math.abs(f.selectionDeltaByWidth[w][m]-b.finalists[k].selection[wi][mi])<1e-12);
    }
   }
  }
 }
}
if(report.profile==='local-semantic-pruning'){
 const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/local-semantic-results-v1.json',import.meta.url)));
 if(ledger.source.reportSha256===expectedReportSha){
  assert.deepEqual(summary.genomeSha256,ledger.source.genomeSha256);
  assert.equal(summary.selectedSlots,ledger.config.selectedSlots);
  assert.deepEqual(summary.attemptCounts,{qualified:72,duplicate:0,rejected:0});
  for(const [i,r] of summary.runs.entries()){
   const l=ledger.runs[i];assert.equal(r.seed,l.seed);assert.equal(summary.lockSha256[r.seed],l.lockSha256);
   assert.equal(r.selectionFixtureSha256,l.selectionFixtureSha256);assert.equal(r.holdoutFixtureSha256,l.holdoutFixtureSha256);
   for(const [j,a] of r.arms.entries()){
    const b=l.arms[j];assert.equal(a.policy,b.policy);
    assert.deepEqual(a.attempts.filter(x=>x.operator==='pruning').map(({proposal:q})=>({word:q.word,edgeCount:q.edgeCount,selectedCosine:q.selectedCosine??null,knownPairs:q.knownPairs??null,sentence:q.sentence??null,node:q.node??null,index:q.index??null})),b.pruning);
    assert.deepEqual(a.finalists.map(f=>f.id),b.finalists.map(f=>f.id));
    for(const [k,f] of a.finalists.entries())for(const [wi,w] of [32,33].entries())for(const [mi,m] of ledger.columns.entries())assert.ok(Math.abs(f.delta[w][m]-b.finalists[k].delta[wi][mi])<1e-12);
   }
  }
 }
}
for(const [name,digest] of Object.entries(src.frozenFileSha256))checked(join(frozen,name),digest);
loadCodecs(frozen);
const compact=JSON.parse(readFileSync(join(frozen,'minimized-mixed.genome.json')));assert.equal(compileGenome(compact).id,src.compactId);
const lexical=validateLexicalEvidence(JSON.parse(checked(join(input,'fitness-evidence','pronunciation.json'),src.evidenceSha256.pronunciation)));
const semantic=validateSemanticEmbeddings(JSON.parse(checked(join(input,'fitness-evidence','semantic-embeddings.json'),src.evidenceSha256.embeddings)));
checked(join(input,'fitness-evidence','vocabulary.txt'),src.evidenceSha256.vocabulary);
const localPruner=report.profile==='local-semantic-pruning'?createLocalPruner(semantic):null;
const {model}=trainQuality(JSON.parse(checked(new URL('./quality-labels-v0.json',import.meta.url),src.labelsSha256)));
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

const rows=[];
for(const run of report.runs){
 const fixtures=makePublicFixtures(run.seed,'selection',report.config.selectionPerSize,hash);
 assert.equal(hash(JSON.stringify(fixtures)),run.selectionFixtureSha256);
 const baseline=score(compact,fixtures),cache=new Map([[src.compactId,baseline]]);
 if(localPruner)assert.deepEqual(baseline,run.baselineRawSelection,'raw frozen baseline mismatch');
 const arms=[];
 for(const a of run.arms){
  const rng=randomSource(run.seed),genomes=new Map([[src.compactId,compact]]),seen=new Set([src.compactId]);
  const baseRow={id:src.compactId,selection:widthSelection(baseline,baseline,'worst-width')};
  let front=[baseRow];const attempts=[];
  for(let generation=1;generation<=report.config.generations;generation++){
   const pool=[...front,baseRow];
   for(const operator of ['rotation','pruning']){
    const attempt=a.attempts[(generation-1)*2+(operator==='pruning'?1:0)];
    const parent=front[rng(front.length)];assert.equal(parent.id,attempt.parent,'parent mismatch');
    const before=genomes.get(parent.id);assert.ok(before);
    const described=operator==='pruning'&&localPruner&&a.mutationPolicy.startsWith('local-')?localPruner.propose(before,rng,a.mutationPolicy):null;
    const after=described?described.genome:operator==='rotation'?rotateWordRanks(before,rng):proposeGlobalPrune(before,lexical,rng,a.mutationPolicy);
    const id=hash(canonicalJSON(after));assert.equal(id,attempt.id,'proposal identity mismatch');
    assert.deepEqual(attempt.proposal,described?described.proposal:operator==='rotation'?{status:'rank-rotation'}:describeGlobalPrune(before,after,lexical));
    genomes.set(id,after);
    const floorRejected=attempt.reason==='selection semantic floor';
    // Construction/validation failures were not scored by the original search.
    // Do not pretend their gate outcomes have independently been proved here.
    if(attempt.status==='rejected'&&!floorRejected){attempts.push({id,operator,status:attempt.status,reason:attempt.reason,selectionReplayed:false});continue;}
    if(!cache.has(id))cache.set(id,score(after,fixtures));
    const selection=cache.get(id),delta=widthDeltas(selection,baseline),passes=semanticFloor(selection,baseline);
    if(floorRejected){assert.ok(a.semanticFloor&&!passes);assert.deepEqual(delta,attempt.selectionDeltaByWidth);}
    else{
     if(a.semanticFloor)assert.ok(passes,'admitted proposal violated floor');
     const expected=seen.has(id)?'duplicate':'qualified';assert.equal(attempt.status,expected,'proposal status mismatch');
     if(expected==='qualified'){seen.add(id);pool.push({id,selection:widthSelection(selection,baseline,'worst-width')});}
    }
    attempts.push({id,operator,status:attempt.status,reason:attempt.reason,selectionReplayed:true,rawSelection:selection,deltaByWidth:delta,passesSemanticFloor:passes});
   }
   front=selectFront(pool,ALL_GOALS);assert.deepEqual(front.map(x=>x.id),a.history[generation-1].ids,'selection front mismatch');
  }
  assert.deepEqual(front.map(x=>x.id),a.finalists.map(x=>x.id));
  for(const f of a.finalists){
   const actual=cache.get(f.id);assert.ok(actual);assert.deepEqual(actual,f.rawSelection,'finalist raw selection mismatch');
   assert.deepEqual(widthDeltas(actual,baseline),f.selectionDeltaByWidth);
   assert.deepEqual(widthSelection(actual,baseline,'worst-width'),f.selection);
  }
  arms.push({policy:a.arm,attempts,lockedIds:front.map(x=>x.id)});
 }
 rows.push({seed:run.seed,selectionFixtureSha256:run.selectionFixtureSha256,baselineRawSelection:baseline,uniqueScoredGenomes:cache.size,arms});
}
const result={schema:'BFL-matched-selection-audit/1',profile:report.profile,reportSha256:hash(raw),source:src,lockSha256:summary.lockSha256,genomeSha256:summary.genomeSha256,runs:rows,limitations:'Exact seeded proposal and selection replay on original public selection fixtures, not a new experiment. Non-floor construction/validation failures are logged but not independently re-proved; holdout scores are not rerun or used to change selections.'};
mkdirSync(out,{recursive:true});writeFileSync(join(out,'selection-audit.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({profile:result.profile,seeds:rows.length,attempts:rows.flatMap(r=>r.arms.flatMap(a=>a.attempts)).length,scoredBySeed:rows.map(r=>r.uniqueScoredGenomes),verifiedReport:result.reportSha256},null,2));
