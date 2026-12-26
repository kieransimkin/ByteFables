import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { trainPreferences,preferencePairsFromRatings } from './quality-preferences.mjs';
const labelsRaw=readFileSync(new URL('./quality-labels-v0.json',import.meta.url),'utf8'),labels=JSON.parse(labelsRaw);
const path=process.argv[2],raw=path&&path!=='-'?readFileSync(path,'utf8'):JSON.stringify(preferencePairsFromRatings(labels));
const result=trainPreferences(labels,JSON.parse(raw));
const out={...result,datasetSha256:createHash('sha256').update(labelsRaw).update('\0').update(raw).digest('hex')};
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify(out,null,2));
