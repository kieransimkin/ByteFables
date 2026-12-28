import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {makePublicFixtures} from '../experiments/mnemonic/matched-fitness-search.mjs';
import {summarize,renderChart,renderProposalChart,proposalDiagnostics,metrics} from '../experiments/mnemonic/summarize-directed-pruning.mjs';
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
