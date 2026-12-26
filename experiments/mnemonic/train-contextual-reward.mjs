// Train and export one frozen contextual host reward model; no secret data.
import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { trainContextual,validateContextualModel,predictCompatibility } from './contextual-reward.mjs';
const [dataPath,vectorPath,outPath]=process.argv.slice(2);
if(!dataPath||!vectorPath||!outPath)throw Error('Usage: train-contextual-reward.mjs data.json vectors.json model.json');
const dr=readFileSync(dataPath,'utf8'),vr=readFileSync(vectorPath,'utf8'),data=JSON.parse(dr),vectors=JSON.parse(vr);
if(data.provenance.packsSha256!==vectors.provenance.packsSha256||data.provenance.contrastsSha256!==vectors.provenance.contrastsSha256)throw Error('Context source provenance mismatch');
const hash=s=>createHash('sha256').update(s).digest('hex'),result=trainContextual(data,vectors);
result.model.provenance.datasetSha256=hash(dr);result.model.provenance.vectorsSha256=hash(vr);
const raw=JSON.stringify(result.model)+'\n';writeFileSync(outPath,raw);
const restored=validateContextualModel(JSON.parse(raw));
const examples=data.rows.filter(r=>r.split==='holdout').slice(0,6).map(r=>({left:r.left,right:r.right,choice:r.choice,
 leftScore:predictCompatibility(restored,r.left),rightScore:predictCompatibility(restored,r.right)}));
console.log(JSON.stringify({schema:'BFL-contextual-evaluation/0',modelSha256:hash(raw),parameterCounts:result.parameterCounts,evaluation:result.evaluation,examples,
 warning:'Policy-labelled contrasts with a verb-lemma holdout, not human acceptability or memory data. Absolute scores are uncalibrated pairwise-ranking proxies; no automatic default-model promotion.'},null,2));
