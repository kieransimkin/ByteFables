// Evidence-only comparison of immutable, experimentally qualified candidates.
// Version 2 folds in the 2,048-trial held-out erasure panel. All source archives
// are committed and digest-pinned so this comparison no longer depends on
// expiring GitHub Actions artifacts.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {comparePair} from './glimmerfable-heldout-erasure.mjs';

export const WIDTHS=[8,16,24,32],SIZES=[32,33];
export const ARCHIVES=Object.freeze({
 baseline:{
  path:'data/research/glimmerfable-qualified-frontier-2027-01-01.json',
  sha256:'dac0f4f89deb34b09d2ea4b1b1a7d498a4651de2dfe6b26c74e4ba88a495bb9a',
  workflowRun:53157202576,artifactId:18408398916,
  artifactZipSha256:'b9690d48174e2383f933ec4c584fc82cba32285ad8d8f927c893ac9d603a976c'
 },
 heldout:{
  sourceWorkflowRun:53158347785,sourceHeadSha:'a9cacc158e5c481afc8f5347769a8002bbdd885b',
  independentPullRequestRun:53157815588,
  independentPullRequestHeadSha:'a5331ff42d8b1acb4935abf2052af694699d1893',
  rowOrder:'Per arm: size 32 then 33; witness index 32..63; known-position then unknown-position.',
  widths:{
   8:{path:'data/research/glimmerfable-heldout-erasure-8-2027-01-02.json',sha256:'a73b517d214fbd9f7ffa13218b866b728d2963b1fc0115309fb927b6c6ed23e3'},
   16:{path:'data/research/glimmerfable-heldout-erasure-16-2027-01-02.json',sha256:'9ad61ad1d0e8e44af8ee296d81ab48d9ff1612bb9a9a388f4e4f371774c6d790'},
   24:{path:'data/research/glimmerfable-heldout-erasure-24-2027-01-02.json',sha256:'30c9e0a4b5007a57654b7a806e5ee905ac7ff088cefe2df2a2231f37e1bc866c'},
   32:{path:'data/research/glimmerfable-heldout-erasure-32-2027-01-02.json',sha256:'736b1b6c05c3bb278ec947c5193805db03011ef5bd667456bc5ecd421636d7c9'}
  }
 }
});
const OUTCOME_CODES=Object.freeze({0:'correct-repair',1:'payload-ambiguous',2:'budget'});
const ALL_OUTCOMES=['correct-direct','correct-repair','wrong-direct','wrong-repair','payload-ambiguous','budget','no-valid-payload','invalid'];
const sha=x=>createHash('sha256').update(x).digest('hex');
const objective=(field,direction)=>({field,direction});
export const VIEWS={
 recovery:[
  objective('words',-1),objective('lexicalCorrect',1),
  objective('heldoutKnownCorrect',1),objective('heldoutUnknownCorrect',1),
  objective('heldoutKnownBudget',-1),objective('heldoutUnknownBudget',-1),
  objective('wrong',-1)
 ],
 checksumAware:[
  objective('words',-1),objective('checksumBits',1),objective('lexicalCorrect',1),
  objective('heldoutKnownCorrect',1),objective('heldoutUnknownCorrect',1),
  objective('heldoutKnownBudget',-1),objective('heldoutUnknownBudget',-1),
  objective('wrong',-1)
 ],
 lexicalQuality:[
  objective('words',-1),objective('floor',1),objective('syllableCap',-1),
  objective('guaranteedAnchorFraction',1)
 ]
};
export function tally(rows,expected){
 assert.equal(rows.length,expected);
 const outcomes=Object.fromEntries(ALL_OUTCOMES.map(k=>[k,0]));
 for(const r of rows){assert.ok(Object.hasOwn(outcomes,r.outcome));outcomes[r.outcome]++;}
 return {cases:expected,correct:outcomes['correct-direct']+outcomes['correct-repair'],wrong:outcomes['wrong-direct']+outcomes['wrong-repair'],outcomes};
}
export function pareto(rows,objectives){
 assert.ok(objectives.length&&objectives.every(o=>[1,-1].includes(o.direction)));
 const dominates=(a,b)=>objectives.every(({field,direction})=>direction*a[field]>=direction*b[field])&&objectives.some(({field,direction})=>direction*a[field]>direction*b[field]);
 for(const r of rows)for(const {field} of objectives)assert.ok(Number.isFinite(r[field]),'Missing objective '+field);
 return rows.filter(a=>!rows.some(b=>b!==a&&dominates(b,a))).map(r=>r.key).sort();
}
function readPinnedJson(relativePath,expectedSha256){
 const bytes=readFileSync(fileURLToPath(new URL('../../'+relativePath,import.meta.url)));
 assert.equal(sha(bytes),expectedSha256,'Evidence JSON digest mismatch: '+relativePath);
 return JSON.parse(bytes.toString('utf8'));
}
function median(values){
 const a=[...values].sort((x,y)=>x-y),m=Math.floor(a.length/2);
 return a.length%2?a[m]:(a[m-1]+a[m])/2;
}
function nearestRank(values,p){
 const a=[...values].sort((x,y)=>x-y);return a[Math.max(0,Math.ceil(p*a.length)-1)];
}
function summarizeRows(rows,expected){
 const t=tally(rows,expected),counts=rows.map(r=>r.candidateCount);
 const ambiguous=t.outcomes['payload-ambiguous'],budget=t.outcomes.budget;
 return {
  ...t,ambiguous,budget,
  outcomes:{'correct-repair':t.outcomes['correct-repair'],'payload-ambiguous':ambiguous,budget},
  correctRate:t.correct/expected,
  candidateCountMinimum:Math.min(...counts),
  candidateCountMedian:median(counts),
  candidateCountP95LowerBound:nearestRank(counts,.95),
  candidateCountMaximumLowerBound:Math.max(...counts),
  censored:budget,
  examinedCandidates:rows.reduce((n,r)=>n+(r.censusExact?r.candidateCount:0),0),
  canonicalCandidateComparisons:rows.reduce((n,r)=>n+r.candidateComparisons,0)
 };
}
function baselineGrammarSha(baseline,bits){
 const p=baseline.provenance.find(x=>x.bits===bits);assert.ok(p);
 return p.reports.grammar.sha256;
}
function expandArm(bits,width,arm,baselineRecords,grammarSha){
 const [policy,grammarMode,genomeId,genomeSha256,schedule,encodedRows]=arm;
 assert.match(genomeId,/^[0-9a-f]{64}$/);assert.match(genomeSha256,/^[0-9a-f]{64}$/);
 assert.equal(encodedRows.length,128);
 assert.deepEqual(width.indices,Array.from({length:32},(_,i)=>32+i));
 assert.equal(width.limit,100000);
 assert.equal(width.sourceRun,53150102812);
 assert.equal(width.sourceReportSha256,grammarSha);
 const base=baselineRecords.filter(r=>r.checksumBits===bits&&r.policy===policy&&r.mode===grammarMode);
 assert.equal(base.length,2);
 assert.equal(base.find(r=>r.size===32).genomeId,genomeId);
 assert.equal(base.find(r=>r.size===33).genomeId,genomeId);
 assert.equal(base.find(r=>r.size===32).genomeSha256,genomeSha256);
 assert.equal(base.find(r=>r.size===33).genomeSha256,genomeSha256);
 assert.equal(base.find(r=>r.size===32).words,schedule[0]);
 assert.equal(base.find(r=>r.size===33).words,schedule[1]);
 const rows=[];
 for(let n=0;n<encodedRows.length;n++){
  const [candidateCount,censusExact,outcomeCode,candidateComparisons]=encodedRows[n];
  const size=n<64?32:33,within=n%64,index=32+Math.floor(within/2);
  const positionMode=within%2===0?'known-position':'unknown-position';
  assert.ok(Number.isInteger(candidateCount)&&candidateCount>=1);
  assert.equal(typeof censusExact,'boolean');
  assert.ok(Object.hasOwn(OUTCOME_CODES,outcomeCode));
  if(censusExact)assert.ok(candidateCount<=width.limit);
  else assert.equal(candidateCount,width.limit+1);
  const expectedComparisons=index===32&&positionMode==='unknown-position'&&censusExact?candidateCount:0;
  assert.equal(candidateComparisons,expectedComparisons);
  rows.push({
   bits,policy,grammarMode,genomeId,size,index,positionMode,
   candidateCount,censusExact,outcome:OUTCOME_CODES[outcomeCode],
   candidateComparisons
  });
 }
 for(const size of SIZES){
  const sized=rows.filter(r=>r.size===size);
  assert.equal(sized.length,64);
  const known=sized.filter(r=>r.positionMode==='known-position');
  const unknown=sized.filter(r=>r.positionMode==='unknown-position');
  assert.equal(known.length,32);assert.equal(unknown.length,32);
  assert.deepEqual(known.map(r=>r.index).sort((a,b)=>a-b),width.indices);
  assert.deepEqual(unknown.map(r=>r.index).sort((a,b)=>a-b),width.indices);
  for(const index of width.indices){
   const k=known.find(r=>r.index===index),u=unknown.find(r=>r.index===index);
   comparePair({outcome:k.outcome,census:{count:k.candidateCount}},{outcome:u.outcome,census:{count:u.candidateCount}});
  }
 }
 return rows;
}
export function compareArchived(){
 const baseline=readPinnedJson(ARCHIVES.baseline.path,ARCHIVES.baseline.sha256);
 assert.equal(baseline.schema,'BFL-glimmerfable-qualified-frontier/1');
 assert.equal(baseline.records.length,32);
 assert.equal(ARCHIVES.heldout.sourceWorkflowRun,53158347785);
 assert.equal(ARCHIVES.heldout.independentPullRequestRun,53157815588);
 const allRows=[],records=[];
 const byChecksumWidth={};
 const widthSources={};
 for(const bits of WIDTHS){
  const source=ARCHIVES.heldout.widths[bits];assert.ok(source);
  const width=readPinnedJson(source.path,source.sha256);widthSources[bits]=width;
  assert.equal(width.schema,'BFL-glimmerfable-heldout-erasure-width/1');
  assert.equal(width.bits,bits);
  assert.equal(width.sourceReportSha256,baselineGrammarSha(baseline,bits));
  assert.equal(width.artifactId>0,true);assert.match(width.artifactZipSha256,/^[0-9a-f]{64}$/);
  assert.match(width.reportSha256,/^[0-9a-f]{64}$/);
  assert.equal(width.arms.length,4);
  const widthRows=[];
  for(const arm of width.arms){
   const rows=expandArm(bits,width,arm,baseline.records,baselineGrammarSha(baseline,bits));
   allRows.push(...rows);widthRows.push(...rows);
   const [policy,grammarMode,genomeId]=arm;
   for(const size of SIZES){
    const known=rows.filter(r=>r.size===size&&r.positionMode==='known-position');
    const unknown=rows.filter(r=>r.size===size&&r.positionMode==='unknown-position');
    const base=baseline.records.find(r=>r.checksumBits===bits&&r.policy===policy&&r.mode===grammarMode&&r.size===size);
    assert.ok(base);
    const knownSummary=summarizeRows(known,32),unknownSummary=summarizeRows(unknown,32);
    records.push({
     ...base,priorKnownErasureCorrect:base.knownErasureCorrect,
     priorUnknownErasureCorrect:base.unknownErasureCorrect,
     heldoutKnownCorrect:knownSummary.correct,
     heldoutUnknownCorrect:unknownSummary.correct,
     heldoutKnownAmbiguous:knownSummary.ambiguous,
     heldoutUnknownAmbiguous:unknownSummary.ambiguous,
     heldoutKnownBudget:knownSummary.budget,
     heldoutUnknownBudget:unknownSummary.budget,
     heldoutKnownErasure:knownSummary,heldoutUnknownErasure:unknownSummary,
     heldoutTotalCases:64,
     heldoutCandidateComparisons:knownSummary.canonicalCandidateComparisons+unknownSummary.canonicalCandidateComparisons
    });
   }
  }
  assert.equal(widthRows.length,512);
  byChecksumWidth[String(bits)]=summarizeRows(widthRows,512);
 }
 assert.equal(allRows.length,2048);
 assert.equal(records.length,32);
 assert.equal(new Set(records.map(r=>r.key)).size,32);
 assert.equal(allRows.filter(r=>r.outcome==='wrong-repair'||r.outcome==='wrong-direct').length,0);
 const byPayloadBytes=Object.fromEntries(SIZES.map(size=>[String(size),summarizeRows(allRows.filter(r=>r.size===size),1024)]));
 const byPositionInformation={
  'known-position':summarizeRows(allRows.filter(r=>r.positionMode==='known-position'),1024),
  'unknown-position':summarizeRows(allRows.filter(r=>r.positionMode==='unknown-position'),1024)
 };
 const total=summarizeRows(allRows,2048);
 const frontiers=Object.fromEntries(SIZES.map(size=>[size,Object.fromEntries(Object.entries(VIEWS).map(([name,objectives])=>[name,pareto(records.filter(r=>r.size===size),objectives)]))]));
 return {
  schema:'BFL-glimmerfable-qualified-frontier/2',
  provenance:{
   baseline:{...ARCHIVES.baseline,rawSchema:baseline.schema,sourceRuns:baseline.provenance},
   heldout:{...ARCHIVES.heldout,widths:Object.fromEntries(WIDTHS.map(bits=>[bits,widthSources[bits]]))}
  },
  baselineFrontiers:baseline.frontiers,
  heldoutPanel:{
   trials:2048,checksumWidths:WIDTHS,perChecksumWidth:512,grammarArms:16,
   perArm:128,perArmPayloadSize:64,perArmPayloadSizeAndPosition:32,
   payloadBytes:SIZES,indices:widthSources[8].indices,
   candidateLimit:100000,outcomeTotals:total,
   byChecksumWidth,byPayloadBytes,byPositionInformation,
   canonicalCandidateComparisons:total.canonicalCandidateComparisons,
   examinedCandidates:total.examinedCandidates,
   noWrongRepairs:true,
   interpretation:'A budget result is a censored search at a lower bound of 100,001 candidates, not a wrong repair. Ambiguity and budget are reported separately.'
  },
  records,objectives:VIEWS,frontiers,
  productionChecksumBits:32,
  selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,
  limitations:[
   'The 2,048 trials are deterministic synthetic erasure fixtures, not a population sample or human-recall study.',
   'Each checksum width has 512 trials: four grammar arms, two payload sizes, 32 witness indices and two matched position-information conditions.',
   'A budget outcome means the exact distinct-candidate census exceeded the fixed 100,000-candidate ceiling; the true candidate count is not known from this panel.',
   'The 24-bit 512/512 result is a finite panel result, not a universal recovery guarantee. The 32-bit panel has two censored cases, not two wrong repairs.',
   'Checksum width is not authentication and does not by itself establish intended recovery.',
   'No codec, production checksum choice, grammar, decoder or model qualification status is changed. The previously selected 32-bit production checksum remains unchanged.',
   'No human memorability or recall result has been measured; no final model is selected.'
  ],
  nextResearch:[
   'Run a separately labelled search-ceiling sensitivity on the two censored 32-bit cases; retain the original 100,000-ceiling outcomes unchanged.',
   'Continue the 21-word (256-bit) and 22-word (264-bit) construction work with the same strict lexical-confusability and full-cast coverage gates.'
  ]
 };
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out);
 const report=compareArchived();writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({heldoutPanel:report.heldoutPanel,frontiers:report.frontiers,records:report.records.map(r=>({key:r.key,words:r.words,heldoutKnownCorrect:r.heldoutKnownCorrect,heldoutUnknownCorrect:r.heldoutUnknownCorrect,heldoutKnownBudget:r.heldoutKnownBudget,heldoutUnknownBudget:r.heldoutUnknownBudget}))},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
