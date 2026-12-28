import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {pairedSummary} from './fixed-fitness-panel.mjs';
import {summarizeMapping,decomposeMapping,aggregateMapping} from './encoding-stability.mjs';
const [dir,ledger]=process.argv.slice(2),d=JSON.parse(readFileSync(ledger)),hash=x=>createHash('sha256').update(x).digest('hex');
const read=(name,sha)=>{const b=readFileSync(join(dir,name));assert.equal(hash(b),sha);return JSON.parse(b);};
const r=read('report.json',d.source.reportSha256),lock=read('panel-lock.json',d.source.lockSha256);assert.deepEqual(r.lock,lock);
const fixtures=[32,33].flatMap(bytes=>Array.from({length:64},(_,index)=>{const key='BFL-native-suffix-panel/1:'+bytes+':'+index;return {bytes,index,payload:(hash(key)+hash(key+':extra')).slice(0,bytes*2)};}));
assert.equal(hash(JSON.stringify(fixtures)),d.source.fixtureSha256);assert.equal(lock.fixtureSha256,d.source.fixtureSha256);assert.equal(r.results.length,18);
let n=0,mutations=0;const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
for(const [i,p] of r.results.entries()){
 assert.equal(p.sourceId,d.pairs[i].prefixId);assert.equal(p.sourceId,lock.pairs[i].prefixId);
 for(const l of ['prefix','suffix']){
  const m=p.metadata[l];assert.equal(m.id,lock.pairs[i][l+'Id']);assert.equal(m.checksumBits,32);assert.deepEqual(m.bounds,[{size:32,maxWords:23},{size:33,maxWords:24},{size:256,maxWords:163},{size:264,maxWords:168}]);assert.equal(m.validation.tests,12);assert.equal(m.validation.mutationAccepts,0);mutations+=m.validation.mutations;
  assert.equal(p.scores[l].length,128);const obs=p.mapping[l].observations;assert.equal(obs.length,128);
  for(const [j,o] of obs.entries()){const f=fixtures[j],s=p.scores[l][j];assert.equal(s.fixture,f.bytes+':'+f.index);assert.equal(s.bytes,f.bytes);assert.equal(o.bytes,f.bytes);assert.equal(o.index,f.index);assert.equal(o.normalizedDistance,o.tokenDistance/Math.max(o.referenceTokens,o.candidateTokens));n++;}
  for(const w of [32,33])assert.deepEqual(summarizeMapping(obs.filter(o=>o.bytes===w)),p.mapping[l].byWidth[w]);
 }
 const paired=pairedSummary(p.scores.prefix,p.scores.suffix);assert.deepEqual(paired,p.suffixMinusPrefix);
 for(const [wi,w] of [32,33].entries())for(const [k,key] of d.columns.entries())close(paired[w][key].meanDelta,d.pairs[i].delta[wi][k]);
}
assert.equal(n,d.config.evaluations);assert.equal(mutations,d.config.mutations);
for(const p of d.mapping)for(const [wi,w] of [32,33].entries())for(const [li,l] of ['prefix','suffix'].entries()){
 const parts=r.runs.map(run=>decomposeMapping(run.arms.find(a=>a.policy===p.policy).ids.map(id=>r.results.find(x=>x.sourceId===id).mapping[l]),lock.pairs[0][l+'Id'],w)),a=aggregateMapping(parts);
 assert.deepEqual(a,r.byPolicy[p.policy][w][l]);assert.equal(a.nonIncumbentSlots,p.slots);assert.equal(a.nonIncumbent.changedFraction,1);close(a.nonIncumbent.meanNormalizedDistance,p.distances[wi][li]);
}
console.log('Verified native panel ledger and all '+n+' observations.');
