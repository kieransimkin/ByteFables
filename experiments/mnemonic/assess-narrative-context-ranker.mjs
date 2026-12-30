import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {tokenLocality} from './coherence-feature-decomposition.mjs';
import {validateCorpus,evaluate} from './narrative-contrast-benchmark.mjs';
import {MODES,fit,score} from './narrative-context-ranker.mjs';
const [baselinePath,out]=process.argv.slice(2);assert.ok(baselinePath&&out,'Usage: assess-narrative-context-ranker.mjs BASELINE OUTPUT');
const sha=x=>createHash('sha256').update(x).digest('hex');
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/narrative-contrast-baseline-results-v1.json',import.meta.url)));
const oldBytes=readFileSync(baselinePath);assert.equal(sha(oldBytes),ledger.source.reportSha256);
const old=JSON.parse(oldBytes);
assert.equal(old.schema,'BFL-narrative-contrast-baseline/1');assert.deepEqual(old.counts,ledger.counts);assert.deepEqual(old.summary,ledger.summary);
const corpusBytes=readFileSync(new URL('./narrative-contrast-corpus-v1.json',import.meta.url)),labelsBytes=readFileSync(new URL('./quality-labels-v0.json',import.meta.url));
assert.equal(sha(corpusBytes),ledger.source.corpusSha256);assert.equal(sha(labelsBytes),ledger.source.qualityLabelsSha256);
const corpus=JSON.parse(corpusBytes),counts=validateCorpus(corpus);
const {model}=trainQuality(JSON.parse(labelsBytes));assert.equal(sha(JSON.stringify(model)),ledger.source.modelSha256);
const models=Object.fromEntries(MODES.map(m=>[m,fit(corpus,m)]));
const result=evaluate(corpus,{constant:()=>0,sentenceMean:t=>scoreStory(model,t).rawScores.coherent,frozenCoherence:t=>scoreStory(model,t).coherent,tokenLocality,
 ...Object.fromEntries(MODES.map(m=>[m+'Ranker',t=>score(models[m],t)]))});
for(const [i,r] of result.rows.entries()){
 const prev=old.rows[i];assert.equal(r.id,prev.id);assert.equal(r.family,prev.family);assert.equal(r.kind,prev.kind);assert.equal(r.split,prev.split);
 for(const k of Object.keys(prev.scores))assert.deepEqual(r.scores[k],prev.scores[k],'Historical baseline replay: '+r.id+':'+k);
}
assert.equal(result.rows.length,old.rows.length);
const report={schema:'BFL-narrative-context-ranking/1',baselineReportSha256:sha(oldBytes),corpusSha256:sha(corpusBytes),counts,models,
 modelSha256:Object.fromEntries(MODES.map(m=>[m,sha(JSON.stringify(models[m]))])),...result,
 limitations:'Fixed small author-intended corpus; shared templates; public diagnostic holdout. Not coreference, event extraction, causal reasoning or human coherence validation. No promotion.'};
writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({counts,models,summary:result.summary},null,2));
