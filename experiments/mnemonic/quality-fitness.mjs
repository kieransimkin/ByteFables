// Fitness is calculated only after the hard validity gate has passed.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { compileGenome } from './functional-genome.mjs';
import { trainQuality, scoreStory, CRITERIA, objectiveValue } from './quality-model.mjs';
export function trainDefaultQuality(){
 const raw=readFileSync(new URL('./quality-labels-v0.json',import.meta.url),'utf8');
 const {model,evaluation}=trainQuality(JSON.parse(raw));
 return {model,evaluation,datasetSha256:createHash('sha256').update(raw).digest('hex')};
}
export function scoreGenomeQuality(genome,model,fixtures,objective){
 // Evaluate the 32 and 33 byte profiles separately, then average the story
 // scores. Longer cases still pass the all-size hard validation gate.
 const compiled=compileGenome(genome),inputs=fixtures.filter(x=>[64,66].includes(x.length));
 const totals=Object.fromEntries([...CRITERIA,'repeatFraction'].map(k=>[k,0]));
 for(const x of inputs){
  const out=compiled.run('encode',[x]).value;
  if(out.tag!=='some')throw Error('Validated candidate failed fitness encoding');
  const score=scoreStory(model,out.value);
  for(const k of Object.keys(totals))totals[k]+=score[k]/inputs.length;
 }
 const objectives=Array.isArray(objective)?objective:[objective];
 return {scores:totals,objectives,objectiveValues:Object.fromEntries(objectives.map(k=>[k,objectiveValue(totals,k)])),stories:inputs.length};
}
