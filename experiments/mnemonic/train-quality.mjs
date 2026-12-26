// Only trusted public/illustrative labels; never train on user entropy.
import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { trainQuality } from './quality-model.mjs';
const input=process.argv[2]??new URL('./quality-labels-v0.json',import.meta.url),raw=readFileSync(input,'utf8'),dataset=JSON.parse(raw);
const {model,evaluation}=trainQuality(dataset);
const result={...model,datasetSha256:createHash('sha256').update(raw).digest('hex'),evaluation,
 warning:'Illustrative quality proxy, not calibrated human preference or memorability evidence.'};
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
