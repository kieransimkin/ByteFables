// Train-only grouped OOF predictions for the surface reward model.
// Existing held-out data is never used for fitting a model or mixture.
import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { CRITERIA,qualityFeatures,validateLabels } from './quality-model.mjs';
import { trainPreferences,preferencePairsFromRatings } from './quality-preferences.mjs';

const hash=s=>createHash('sha256').update(s).digest('hex');
export function qualityFolds(labels,n=5){
 validateLabels(labels);
 const groups=[...new Set(labels.rows.filter(r=>r.split==='train').map(r=>r.group))].sort((a,b)=>hash('BFL-ensemble-v0:'+a).localeCompare(hash('BFL-ensemble-v0:'+b)));
 if(!Number.isInteger(n)||n<2||groups.length<2*n)throw Error('Insufficient training groups');
 return Object.fromEntries(groups.map((g,i)=>[g,i%n]));
}
export function surfaceLogits(model,text){
 const features=qualityFeatures(text,model.semantic??null);
 return Object.fromEntries(CRITERIA.map(k=>[k,model.keys.reduce((s,key,i)=>s+model.weights[k][i]*(features[key]??0),0)]));
}
export function prepareSurfaceOOF(labels){
 const folds=qualityFolds(labels),train=labels.rows.filter(r=>r.split==='train'),oof=[];
 for(let i=0;i<5;i++){
  const subset={...labels,rows:train.map(r=>({...r,split:folds[r.group]===i?'holdout':'train'}))};
  const model=trainPreferences(subset,preferencePairsFromRatings(subset)).model;
  for(const r of train.filter(r=>folds[r.group]===i))oof.push({text:r.text,group:r.group,fold:i,logits:surfaceLogits(model,r.text)});
 }
 const model=trainPreferences(labels,preferencePairsFromRatings(labels)).model;
 return {folds,oof,model,heldout:labels.rows.filter(r=>r.split==='holdout').map(r=>({text:r.text,group:r.group,logits:surfaceLogits(model,r.text)}))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [source,out]=process.argv.slice(2);
 if(!source||!out)throw Error('Usage: export-surface-oof.mjs labels.json output.json');
 const raw=readFileSync(source,'utf8'),result=prepareSurfaceOOF(JSON.parse(raw));
 writeFileSync(out,JSON.stringify({schema:'BFL-surface-oof/0',labelsSha256:hash(raw),...result})+'\n');
 console.log(JSON.stringify({schema:'BFL-surface-oof-report/0',trainingRows:result.oof.length,heldoutRows:result.heldout.length,groups:Object.keys(result.folds).length}));
}
