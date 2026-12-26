// Compare corpus semantic features against the identical surface baseline.
// No model selection using the held-out split, no automatic promotion.
import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { trainQuality,CRITERIA } from './quality-model.mjs';
import { trainPreferences,preferencePairsFromRatings } from './quality-preferences.mjs';
import { semanticCoverage,validateSemanticEmbeddings } from './semantic-quality-features.mjs';
const path=process.argv[2];if(!path)throw Error('Usage: benchmark-semantic-quality.mjs embeddings.json [model.json]');
const raw=readFileSync(path,'utf8'),semantic=validateSemanticEmbeddings(JSON.parse(raw));
const labelsRaw=readFileSync(new URL('./quality-labels-v0.json',import.meta.url),'utf8'),labels=JSON.parse(labelsRaw);
const pairs=preferencePairsFromRatings(labels);
const baseline=trainQuality(labels),enhanced=trainQuality(labels,{semantic});
const basePref=trainPreferences(labels,pairs),semPref=trainPreferences(labels,pairs,{semantic});
const coverage={};
for(const split of ['train','holdout']){
 const rows=labels.rows.filter(r=>r.split===split);
 const totals=rows.map(r=>semanticCoverage(semantic,r.text)).reduce((a,b)=>({tokens:a.tokens+b.tokens,covered:a.covered+b.covered}),{tokens:0,covered:0});
 coverage[split]={...totals,fraction:totals.covered/totals.tokens};
}
const comparisons=Object.fromEntries(CRITERIA.map(k=>[k,{surfaceOrdinal:baseline.evaluation[k],semanticOrdinal:enhanced.evaluation[k],surfacePreference:basePref.evaluation.pairwise[k].after,semanticPreference:semPref.evaluation.pairwise[k].after}]));
const embeddingsSha256=createHash('sha256').update(raw).digest('hex');
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify({model:semPref.model,evaluation:semPref.evaluation,embeddingsSha256},null,2)+'\n');
console.log(JSON.stringify({schema:'BFL-semantic-quality-benchmark/0',embeddingsSha256,provenance:semantic.provenance,coverage,surfaceFeatures:baseline.model.keys.length,semanticFeatures:enhanced.model.keys.length,comparisons,
 warning:'Group-held-out illustrative labels, not human recall or independent preferences; public vocabulary includes both splits without rating information. No automatic promotion.'},null,2));
