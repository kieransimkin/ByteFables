import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {tokenLocality} from './coherence-feature-decomposition.mjs';
import {validateCorpus,evaluate} from './narrative-contrast-benchmark.mjs';
const [out]=process.argv.slice(2);assert.ok(out,'Usage: node assess-narrative-contrast.mjs OUTPUT');
const sha=x=>createHash('sha256').update(x).digest('hex');
const corpusBytes=readFileSync(new URL('./narrative-contrast-corpus-v1.json',import.meta.url));
const labelsBytes=readFileSync(new URL('./quality-labels-v0.json',import.meta.url));
const corpus=JSON.parse(corpusBytes),labels=JSON.parse(labelsBytes),counts=validateCorpus(corpus);
const known=new Set(labels.rows.map(r=>r.text.toLowerCase().trim()));
for(const f of corpus.families)for(const p of f.pairs)for(const t of [p.positive,p.negative]){
 assert.ok(!known.has(t.toLowerCase().trim()),'Exact historical quality label overlap');
}
const {model}=trainQuality(labels);
const result=evaluate(corpus,{
 constant:()=>0,
 sentenceMean:t=>scoreStory(model,t).rawScores.coherent,
 frozenCoherence:t=>scoreStory(model,t).coherent,
 tokenLocality
});
const report={schema:'BFL-narrative-contrast-baseline/1',corpusSha256:sha(corpusBytes),qualityLabelsSha256:sha(labelsBytes),modelSha256:sha(JSON.stringify(model)),counts,...result,
 limitations:'Author-intended synthetic contrasts, shared templates and small family counts; no human adjudication, new training, generalization or promotion claim.'};
writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({counts,summary:result.summary},null,2));
