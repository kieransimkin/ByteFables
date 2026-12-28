import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {summarize,renderChart,metrics} from '../experiments/mnemonic/summarize-directed-pruning.mjs';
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
