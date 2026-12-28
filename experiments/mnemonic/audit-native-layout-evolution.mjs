// Native-layout factorial search, isolated from historical report schemas.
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
import {ARMS,ALL_GOALS,makePublicFixtures,selectFront} from './matched-fitness-search.mjs';
import {widthSelection,widthDeltas} from './width-balanced-fitness.mjs';
import {createLocalPruner} from './local-semantic-pruning.mjs';
import {compareEncodings,summarizeMapping} from './encoding-stability.mjs';
const [input,local,qualified,out,artifact]=process.argv.slice(2);
assert.ok(input&&local&&qualified&&out&&artifact,'Usage: audit-native-layout-evolution.mjs FROZEN LOCAL QUALIFIED OUT ARTIFACT');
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
const config={seeds:[0x4d463901,0x4d463902,0x4d463903,0x4d463904],generations:3,selectionPerSize:32,holdoutPerSize:64,layouts:['prefix','suffix'],policies:['local-random','local-semantic'],retainIncumbent:true};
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


const measured=JSON.parse(readFileSync(new URL('../../docs/research-paper/native-layout-evolution-results-v1.json',import.meta.url)));
const raw=checked(join(artifact,'report.json'),measured.source.reportSha256),report=JSON.parse(raw);
assert.equal(report.schema,'BFL-native-layout-evolution/1');assert.deepEqual(report.config,config);
assert.equal(report.source.prefixId,ledger.referenceId);assert.equal(report.source.suffixId,ledger.candidateId);assert.deepEqual(report.source.caps,caps);
assert.deepEqual(report.source.evidenceSha256,old.source.evidenceSha256);assert.equal(report.source.labelsSha256,old.source.labelsSha256);assert.equal(report.source.qualificationReportSha256,ledger.source.reportSha256);
assert.deepEqual(report.runs.map(r=>r.seed),config.seeds);
const output=[],mean=x=>x.reduce((s,v)=>s+v,0)/x.length;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
const texts=(g,fixtures)=>{const c=compileGenome(g);return fixtures.map(x=>{const r=c.run('encode',[x]).value;assert.equal(r.tag,'some');assert.deepEqual(c.run('decode',[r.value]).value,{tag:'some',value:x});return r.value;});};
let attempts=0,slots=0;const unique=new Set(),seenFixtures=new Set(),novelObservations=new Set(),allObservations=new Set();
for(const [i,run] of report.runs.entries()){
 const lockRaw=checked(join(artifact,'selection-'+run.seed+'.json'),measured.locks[i]);
 assert.deepEqual(JSON.parse(lockRaw),run.locked);
 const selection=makePublicFixtures(run.seed,'selection',config.selectionPerSize,hash),holdout=makePublicFixtures(run.seed,'holdout',config.holdoutPerSize,hash);
 assert.equal(hash(JSON.stringify(selection)),run.selectionFixtureSha256);assert.equal(hash(JSON.stringify(holdout)),run.holdoutFixtureSha256);
 for(const x of [...selection,...holdout]){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
 const arms=[];
 assert.deepEqual(run.arms.map(a=>a.arm),config.layouts.flatMap(l=>config.policies.map(p=>l+'-'+p)));
 for(const layout of config.layouts){
  const compact=baselines[layout],baseId=hash(canonicalJSON(compact)),baseline=score(compact,selection),baseHoldout=score(compact,holdout),reference=texts(compact,holdout);
  assert.deepEqual(baseline,run.baselineRawSelection[layout]);assert.deepEqual(baseHoldout,run.baselineHoldout[layout]);
  const cache=new Map([[baseId,baseline]]),held=new Map();
  for(const policy of config.policies){
   const a=run.arms.find(x=>x.arm===layout+'-'+policy);assert.equal(a.layout,layout);assert.equal(a.policy,policy);assert.equal(a.seed,run.seed);assert.deepEqual(a.goals,ALL_GOALS);
   const rng=randomSource(run.seed),genomes=new Map([[baseId,compact]]),seen=new Set([baseId]);
   const baseRow={id:baseId,selection:widthSelection(baseline,baseline,'worst-width')};let front=[baseRow];const replay=[];
   assert.equal(a.attempts.length,config.generations*2);
   for(let gen=1;gen<=config.generations;gen++){
    const pool=[...front,baseRow];
    for(const operator of ['rotation','pruning']){
     const attempt=a.attempts[(gen-1)*2+Number(operator==='pruning')],parent=front[rng(front.length)],before=genomes.get(parent.id);
     assert.equal(attempt.generation,gen);assert.equal(attempt.operator,operator);assert.equal(attempt.parent,parent.id);
     const proposed=operator==='rotation'?{genome:rotateWordRanks(before,rng),proposal:{status:'rank-rotation'}}:localPruner.propose(before,rng,policy);
     const id=hash(canonicalJSON(proposed.genome));assert.equal(id,attempt.id);assert.deepEqual(proposed.proposal,attempt.proposal);assert.ok(isSubset(proposed.genome,compact));
     // Exact completed experiment: all proposals were qualified. Recheck
     // construction on each proposal; finite mutation gate is report evidence.
     assert.equal(attempt.status,'qualified');assert.ok(!seen.has(id));seen.add(id);
     const cert=verifyConstruction(proposed.genome);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);assert.deepEqual(cert.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
     genomes.set(id,proposed.genome);
     if(!cache.has(id))cache.set(id,score(proposed.genome,selection));
     const rawSelection=cache.get(id),s=widthSelection(rawSelection,baseline,'worst-width');
     pool.push({id,selection:s});replay.push({id,operator,parent:parent.id,proposal:proposed.proposal,rawSelection,selection:s});attempts++;
    }
    front=selectFront(pool,ALL_GOALS);assert.deepEqual(front.map(x=>x.id),a.history[gen-1].ids);
   }
   const ids=front.map(x=>x.id);assert.deepEqual(ids,a.finalists.map(f=>f.id));assert.deepEqual(ids,run.locked.find(x=>x.arm===a.arm).ids);
   for(const f of a.finalists){
    const g=genomes.get(f.id),file=JSON.parse(readFileSync(join(artifact,f.id+'.genome.json')));
    assert.equal(canonicalJSON(file),canonicalJSON(g));assert.equal(hash(canonicalJSON(file)),f.id);
    assert.deepEqual(cache.get(f.id),f.rawSelection);assert.deepEqual(widthSelection(f.rawSelection,baseline,'worst-width'),f.selection);assert.deepEqual(widthDeltas(f.rawSelection,baseline),f.selectionDeltaByWidth);
    assert.deepEqual(f.bounds,caps);assert.equal(f.checksumBits,32);assert.equal(f.validation.tests,76);assert.equal(f.validation.mutationAccepts,0);
    if(!held.has(f.id)){
     const q=score(g,holdout),actual=texts(g,holdout),observations=actual.map((t,j)=>({bytes:holdout[j].length/2,index:j%64,...compareEncodings(reference[j],t)}));
     const mapping={observations,byWidth:Object.fromEntries([32,33].map(w=>[w,summarizeMapping(observations.filter(o=>o.bytes===w))]))};
     held.set(f.id,{q,mapping});
    }
    const h=held.get(f.id);assert.deepEqual(h.q,f.holdout);assert.deepEqual(h.mapping,f.mapping);assert.deepEqual(widthDeltas(h.q,baseHoldout),f.holdoutDeltaByWidth);
    unique.add(f.id);slots++;for(const o of h.mapping.observations){const key=run.seed+':'+f.id+':'+o.bytes+':'+o.index;allObservations.add(key);if(f.id!==baseId){assert.equal(o.exact,false);novelObservations.add(key);}}
   }
   const expected=measured.rows.find(x=>x.seed===run.seed&&x.arm===a.arm),novel=a.finalists.filter(f=>f.id!==baseId);
   assert.equal(expected.slots,a.finalists.length);assert.equal(expected.novel,novel.length);
   for(const [wi,w] of [32,33].entries()){
    for(const [ki,k] of ALL_GOALS.entries())close(expected.delta[wi][ki],mean(a.finalists.map(f=>f.holdoutDeltaByWidth[w][k])));
    close(expected.mapping[wi],mean(novel.map(f=>f.mapping.byWidth[w].meanNormalizedDistance)));
   }
   arms.push({arm:a.arm,attempts:replay,ids,baselineRawSelection:baseline,baselineHoldout:baseHoldout});
  }
 }
 output.push({seed:run.seed,arms});
}
assert.deepEqual({attempts,slots,unique:unique.size,observations:allObservations.size,novelObservations:novelObservations.size},measured.counts);
mkdirSync(out,{recursive:true});writeFileSync(join(out,'audit.json'),JSON.stringify({schema:'BFL-native-layout-evolution-audit/1',reportSha256:hash(raw),counts:measured.counts,runs:output,limitations:'Independent deterministic proposal, selection and held-out score/mapping replay. Structural construction checks repeated; original finite mutation trials not repeated. No new selection, private test set or human-memory inference.'},null,2)+'\n',{flag:'wx'});
console.log('Replayed '+attempts+' proposals, '+slots+' finalist slots and '+allObservations.size+' distinct held-out observations.');
