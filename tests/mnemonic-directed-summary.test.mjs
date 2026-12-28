import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {makePublicFixtures} from '../experiments/mnemonic/matched-fitness-search.mjs';
import {summarize,renderChart,renderProposalChart,proposalDiagnostics,metrics,passesSemanticFloor,floorDiagnostics,renderFloorChart,validateLocalDescriptor,localProposalDiagnostics} from '../experiments/mnemonic/summarize-directed-pruning.mjs';
const dir='pilot-artifact/fitness-results';
const available=existsSync(join(dir,'report.json'));
const load=()=>JSON.parse(readFileSync(join(dir,'report.json')));
const lock=seed=>readFileSync(join(dir,'selection-'+seed+'.json'));
const genome=id=>readFileSync(join(dir,id+'.genome.json'));
test('pilot replay matches every committed rounded finalist delta and preserves every slot',{skip:!available},()=>{
 const s=summarize(load(),lock,genome);
 const ledger=JSON.parse(readFileSync('docs/research-paper/directed-pruning-results-v1.json'));
 assert.equal(s.selectedSlots,8);assert.deepEqual(s.attemptCounts,{qualified:24,duplicate:0,rejected:0});
 assert.deepEqual(s.lockSha256,ledger.source.selectionSha256);assert.deepEqual(s.genomeSha256,ledger.genomeSha256);
 for(const [i,r] of s.runs.entries())for(const [j,a] of r.arms.entries())for(const [k,f] of a.finalists.entries()){
  const expected=ledger.runs[i].arms[j].finalists[k];assert.equal(f.id,expected.id);
  for(const [wi,w] of [32,33].entries())for(const [mi,m] of metrics.slice(0,4).entries())assert.ok(Math.abs(f.delta[w][m]*100-expected.delta[wi][mi])<1e-7);
 }
 for(const w of [32,33])for(const k of metrics)assert.equal(s.meanDirectedMinusRandom[w][k],s.runs.reduce((v,r)=>v+r.directedMinusRandom[w][k],0)/s.runs.length);
 assert.ok(renderChart(s).includes('Seed mean'));assert.ok(renderChart(s).includes('264 bits'));
});
test('corrupt locks, genome, fixture hash and invalid scores fail closed',{skip:!available},()=>{
 assert.throws(()=>summarize(load(),()=>Buffer.from('[]'),genome));
 assert.throws(()=>summarize(load(),lock,()=>Buffer.from('{}')));
 const r=load();r.runs[0].holdoutFixtureSha256='0'.repeat(64);assert.throws(()=>summarize(r,lock,genome));
 const t=load();t.runs[0].arms[0].finalists[0].holdout.bySize[32].coherent=1.1;assert.throws(()=>summarize(t,lock,genome));
});
test('one retained finalist is averaged as one, never padded',{skip:!available},()=>{
 const r=load(),a=r.runs[0].arms[0];a.finalists=a.finalists.slice(0,1);const ids=a.finalists.map(f=>f.id);a.history.at(-1).ids=ids;r.runs[0].locked[0].ids=ids;
 const s=summarize(r,seed=>seed===r.runs[0].seed?Buffer.from(JSON.stringify(r.runs[0].locked)):lock(seed),genome);
 assert.equal(s.selectedSlots,7);assert.deepEqual(s.runs[0].arms[0].meanDelta,s.runs[0].arms[0].finalists[0].delta);
});
test('rejects unsupported reports without any artifact',()=>assert.throws(()=>summarize({schema:'BFL-matched-fitness-ablation/1',profile:'smoke'},lock,genome)));

test('proposal diagnostics retain duplicates, rejects and no-target cases separately',()=>{
 const p=(status,word)=>({operator:'pruning',status,proposal:word?{status:'proposed',word,edgeCount:2,homophonePartners:1}:{status:'no-eligible-type'}});
 const d=proposalDiagnostics([p('qualified','pear'),p('duplicate','pear'),p('rejected','pair'),p('duplicate',null),{operator:'rotation',status:'qualified'}]);
 assert.deepEqual(d.pruningOutcomes,{qualified:1,duplicate:2,rejected:1});
 assert.equal(d.distinctTargets,2);assert.equal(d.noTarget,1);assert.equal(d.attempts,5);
 assert.deepEqual(d.targetCounts,[{word:'pair',count:1},{word:'pear',count:2}]);
 assert.throws(()=>proposalDiagnostics([{operator:'pruning',status:'qualified',proposal:{status:'proposed',word:'x'}}]));
});
test('six-seed historical replay matches committed full finalist and proposal ledger',{skip:!existsSync('replication-artifact/fitness-results/report.json')},()=>{
 const root='replication-artifact/fitness-results',r=JSON.parse(readFileSync(join(root,'report.json')));
 const s=summarize(r,seed=>readFileSync(join(root,'selection-'+seed+'.json')),id=>readFileSync(join(root,id+'.genome.json')));
 const d=JSON.parse(readFileSync('docs/research-paper/directed-replication-results-v1.json'));
 assert.equal(s.selectedSlots,21);assert.deepEqual(s.attemptCounts,{qualified:61,duplicate:11,rejected:0});
 assert.deepEqual(s.genomeSha256,d.source.genomeSha256);
 assert.equal(s.byPolicy['homophone-directed'].distinctTargets,1);
 assert.deepEqual(s.byPolicy['homophone-directed'].targetCounts,[{word:'or',count:18}]);
 assert.deepEqual(s.byPolicy['homophone-directed'].pruningOutcomes,{qualified:7,duplicate:11,rejected:0});
 assert.equal(s.byPolicy['random-type'].distinctTargets,18);
 for(const [i,r] of s.runs.entries()){
  assert.equal(s.lockSha256[r.seed],d.runs[i].lockSha256);
  for(const [j,a] of r.arms.entries())for(const [k,f] of a.finalists.entries()){
   const expected=d.runs[i].arms[j].finalists[k];assert.equal(f.id,expected.id);
   for(const [wi,width] of [32,33].entries())for(const [mi,m] of metrics.slice(0,4).entries())assert.ok(Math.abs(f.delta[width][m]*100-expected.delta[wi][mi])<1e-7);
  }
 }
 assert.ok(renderProposalChart(s).includes('18 distinct word types'));
});
test('synthetic three-arm shape preserves pairwise arithmetic and rejects missing arm',{skip:!available},()=>{
 // This fixture clones a historical arm solely to test report structure, never as research evidence.
 const r=load(),seedList=Array.from({length:4},(_,i)=>0x4d463601+i);
 r.profile='weighted-pruning';r.config.seeds=seedList;r.config.policies.push('homophone-weighted');
 const hash=x=>createHash('sha256').update(x).digest('hex');
 const original=structuredClone(r.runs[0]);
 r.runs=seedList.map(seed=>{
  const run=structuredClone(original);run.seed=seed;
  for(const [split,n] of [['selection',16],['holdout',32]])run[split+'FixtureSha256']=hash(JSON.stringify(makePublicFixtures(seed,split,n,hash)));
  const weighted=structuredClone(run.arms[1]);weighted.arm=weighted.mutationPolicy='homophone-weighted';run.arms.push(weighted);
  run.arms.forEach(a=>{a.seed=seed;});run.locked=run.arms.map(a=>({arm:a.arm,seed,ids:a.finalists.map(f=>f.id)}));return run;
 });
 const locks=seed=>Buffer.from(JSON.stringify(r.runs.find(x=>x.seed===seed).locked));
 const s=summarize(r,locks,genome);
 assert.equal(Object.keys(s.meanContrasts).length,3);
 for(const w of [32,33])for(const k of metrics){
  assert.equal(s.meanContrasts.weightedMinusDirected[w][k],0);
  assert.equal(s.meanContrasts.weightedMinusRandom[w][k],s.meanDirectedMinusRandom[w][k]);
 }
 assert.ok(renderChart(s,'weightedMinusDirected').includes('Weighted minus directed pruning'));
 assert.ok(renderProposalChart(s).includes('homophone-weighted'));
 r.runs[0].arms.pop();assert.throws(()=>summarize(r,locks,genome));
});

test('floor requires both widths and reports undefined rates for incumbent-only fronts',()=>{
 const d=(a,b)=>({32:{semanticDistinctiveness:a},33:{semanticDistinctiveness:b}});
 const base='b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117';
 assert.equal(passesSemanticFloor(d(0,0)),true);
 assert.equal(passesSemanticFloor(d(.3,-.01)),false);
 assert.equal(passesSemanticFloor(d(-1e-12,0)),true);
 assert.throws(()=>passesSemanticFloor(d(-2,0)));
 assert.throws(()=>passesSemanticFloor(d(-.1,NaN)));
 const incumbent={id:base,delta:d(0,0),selectionDeltaByWidth:d(0,0)};
 const a={id:'a',delta:d(.01,-.01),selectionDeltaByWidth:d(0,.02)};
 const b={id:'b',delta:d(.01,.02),selectionDeltaByWidth:d(-.01,.02)};
 const c={id:'c',delta:d(.01,.02),selectionDeltaByWidth:d(.01,.02)};
 const empty=floorDiagnostics([], [incumbent]);
 assert.equal(empty.holdoutPassFraction,null);assert.equal(empty.nonIncumbentSlots,0);
 const x=floorDiagnostics([{status:'rejected',reason:'selection semantic floor'},{status:'rejected',reason:'construction'}],[incumbent,a,b,c]);
 assert.deepEqual(x,{floorRejected:1,otherRejected:1,selectedSlots:4,incumbentSlots:1,nonIncumbentSlots:3,selectionPassSlots:2,holdoutPassSlots:2,selectionToHoldoutPassSlots:1,holdoutPassFraction:2/3});
 assert.ok(renderFloorChart({profile:'semantic-floor',byPolicy:{'weighted-unconstrained':{attempts:32,floorDiagnostics:x},'weighted-semantic-floor':{attempts:32,floorDiagnostics:empty}}}).includes('N/A: no non-incumbents'));
});
test('semantic-floor report shape, selection rejection and lock checks',{skip:!available},()=>{
 // Synthetic software test only: clone the frozen incumbent, never assert measured efficacy.
 const r=load(),original=structuredClone(r.runs[0]),seeds=Array.from({length:4},(_,i)=>0x4d463701+i);
 const policies=['weighted-unconstrained','weighted-semantic-floor'],hash=x=>createHash('sha256').update(x).digest('hex');
 const base=r.source.compactId,zero=Object.fromEntries([32,33].map(w=>[w,Object.fromEntries(metrics.slice(0,3).map(k=>[k,0]))]));
 const frozen=original.frozen.compact23,fit=structuredClone(frozen);
 for(const w of [32,33])fit.bySize[w].stories=64;
 const selection=structuredClone(frozen);for(const w of [32,33])selection.bySize[w].stories=32;
 const template=structuredClone(original.arms[0].finalists[0]);
 const incumbent={...template,id:base,holdout:fit,rawSelection:selection,selectionDeltaByWidth:zero,holdoutDeltaByWidth:zero,selection:Object.fromEntries(metrics.slice(0,3).map(k=>[k,.5]))};
 r.profile='semantic-floor';r.config={seeds,generations:4,selectionPerSize:32,holdoutPerSize:64,policies,retainIncumbent:true};
 r.runs=seeds.map(seed=>{
  const run=structuredClone(original);run.seed=seed;run.frozen.compact23=fit;
  for(const [split,n] of [['selection',32],['holdout',64]])run[split+'FixtureSha256']=hash(JSON.stringify(makePublicFixtures(seed,split,n,hash)));
  run.arms=policies.map((arm,i)=>{
   const a=structuredClone(original.arms[0]);Object.assign(a,{arm,seed,mutationPolicy:'homophone-weighted',semanticFloor:!!i,finalists:[structuredClone(incumbent)]});
   a.attempts=Array.from({length:8},(_,j)=>({...structuredClone(original.arms[0].attempts[j%2]),generation:Math.floor(j/2)+1,status:'duplicate',reason:null}));
   for(const x of a.attempts.filter(x=>x.operator==='pruning'))x.proposal={status:'proposed',word:'pear',edgeCount:1,homophonePartners:1};
   if(i){a.attempts[0].status='rejected';a.attempts[0].reason='selection semantic floor';a.attempts[0].selectionDeltaByWidth=structuredClone(zero);a.attempts[0].selectionDeltaByWidth[32].semanticDistinctiveness=-.01;}
   a.history=Array.from({length:4},(_,j)=>({generation:j+1,ids:[base]}));return a;
  });run.locked=run.arms.map(a=>({arm:a.arm,seed,ids:[base]}));return run;
 });
 const locks=seed=>Buffer.from(JSON.stringify(r.runs.find(x=>x.seed===seed).locked));
 const s=summarize(r,locks,genome);
 assert.equal(s.byPolicy[policies[1]].floorDiagnostics.floorRejected,4);
 assert.equal(s.byPolicy[policies[1]].floorDiagnostics.holdoutPassFraction,null);
 assert.equal(s.selectedSlots,8);assert.deepEqual(Object.keys(s.meanContrasts),['floorMinusUnconstrained']);
 assert.ok(renderChart(s).includes('Semantic floor minus unconstrained'));
 r.runs[0].arms[1].attempts[0].selectionDeltaByWidth=zero;assert.throws(()=>summarize(r,locks,genome));
});

test('local proposal diagnostics preserve the edge, missing evidence and policy weight',()=>{
 const p={status:'proposed',scope:'local-edge',sentence:1,node:'a',index:2,word:'cat',partner:'kitten',edgeCount:1,wordsBefore:10,wordsAfter:9,sampledPairs:16,knownPairs:12,selectedCosine:.5,selectedWeight:26};
 validateLocalDescriptor(p,'local-semantic');assert.throws(()=>validateLocalDescriptor(p,'local-random'));
 const d=localProposalDiagnostics([{operator:'pruning',proposal:p},{operator:'pruning',proposal:{...p,node:'b',selectedCosine:null,selectedWeight:1}},{operator:'pruning',proposal:{status:'no-eligible-type',scope:'local-edge'}}],'local-semantic');
 assert.deepEqual(d,{proposed:2,distinctEdges:2,distinctEdgeWords:2,knownSelectedPairs:1,unknownSelectedPairs:1,meanSelectedCosine:.5,totalSampledPairs:32,totalKnownPairs:24});
 assert.throws(()=>validateLocalDescriptor({...p,wordsAfter:8},'local-semantic'));
 assert.throws(()=>validateLocalDescriptor({...p,knownPairs:0},'local-semantic'));
 assert.equal(localProposalDiagnostics([],'local-random').meanSelectedCosine,null);
});
test('local profile checks baseline-relative selection and all three contrasts',{skip:!available},()=>{
 // Historical incumbent cloned solely to exercise the new report schema.
 const r=load(),original=structuredClone(r.runs[0]),seeds=Array.from({length:4},(_,i)=>0x4d463801+i);
 const policies=['homophone-weighted','local-random','local-semantic'],hash=x=>createHash('sha256').update(x).digest('hex');
 const base=r.source.compactId,zero=Object.fromEntries([32,33].map(w=>[w,Object.fromEntries(metrics.slice(0,3).map(k=>[k,0]))]));
 const fit=structuredClone(original.frozen.compact23),selection=structuredClone(fit);
 for(const w of [32,33]){fit.bySize[w].stories=64;selection.bySize[w].stories=32;}
 const incumbent={...structuredClone(original.arms[0].finalists[0]),id:base,holdout:fit,rawSelection:selection,selectionDeltaByWidth:zero,holdoutDeltaByWidth:zero,selection:Object.fromEntries(metrics.slice(0,3).map(k=>[k,.5]))};
 r.profile='local-semantic-pruning';r.config={seeds,generations:3,selectionPerSize:32,holdoutPerSize:64,policies,retainIncumbent:true};
 r.runs=seeds.map(seed=>{
  const run=structuredClone(original);run.seed=seed;run.frozen.compact23=fit;run.baselineRawSelection=structuredClone(selection);
  for(const [split,n] of [['selection',32],['holdout',64]])run[split+'FixtureSha256']=hash(JSON.stringify(makePublicFixtures(seed,split,n,hash)));
  run.arms=policies.map((arm,i)=>{
   const a=structuredClone(original.arms[0]);Object.assign(a,{arm,seed,mutationPolicy:arm,finalists:[structuredClone(incumbent)]});
   for(const x of a.attempts){x.status='duplicate';x.reason=null;
    if(x.operator==='pruning')x.proposal=i?{status:'proposed',scope:'local-edge',sentence:0,node:'a',index:0,word:'cat',partner:'kitten',edgeCount:1,wordsBefore:2,wordsAfter:1,sampledPairs:16,knownPairs:16,selectedCosine:.5,selectedWeight:i===2?26:1}:{status:'proposed',word:'cat',edgeCount:1,homophonePartners:1};
   }
   a.history=Array.from({length:3},(_,j)=>({generation:j+1,ids:[base]}));return a;
  });run.locked=run.arms.map(a=>({arm:a.arm,seed,ids:[base]}));return run;
 });
 const locks=seed=>Buffer.from(JSON.stringify(r.runs.find(x=>x.seed===seed).locked));
 const result=summarize(r,locks,genome);
 assert.deepEqual(Object.keys(result.meanContrasts),['localSemanticMinusLocalRandom','localRandomMinusGlobal','localSemanticMinusGlobal']);
 assert.equal(result.selectedSlots,12);assert.equal(result.byPolicy['local-semantic'].localDiagnostics.knownSelectedPairs,12);
 assert.ok(renderChart(result).includes('Local semantic minus local random'));
 r.runs[0].baselineRawSelection.bySize[32].coherent=.99;
 assert.throws(()=>summarize(r,locks,genome),/baseline-relative selection mismatch/);
});
