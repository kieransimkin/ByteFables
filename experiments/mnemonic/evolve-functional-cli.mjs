import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { evolve } from './evolve-functional.mjs';
import { trainQuality } from './quality-model.mjs';
const generations=Number(process.argv[2]??3),population=Number(process.argv[3]??12),seed=Number(process.argv[4]??12345),mode=process.argv[5]??'all';
const objectives=(process.argv[6]??'cool,coherent').split(',');
let qualityTraining=null;
if(process.argv[7]&&process.argv[7]!=='-'){
 const raw=readFileSync(process.argv[7],'utf8');
 qualityTraining={...trainQuality(JSON.parse(raw)),datasetSha256:createHash('sha256').update(raw).digest('hex')};
}
console.log(JSON.stringify(evolve({generations,population,seed,mode,objectives,qualityTraining,requireConstruction:process.argv.includes('--require-construction')}),null,2));
