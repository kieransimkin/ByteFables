// Compare exact construction and sampled quality for new research founders.
// This benchmark uses public/synthetic inputs and never trains on its outputs.
import { readFileSync } from 'node:fs';
import { founderCatalogue } from './functional-founders.mjs';
import { denseAbsurdVocabulary } from './dense-absurd.mjs';
import { compileGenome,validateCandidate,syntheticFixtures } from './functional-genome.mjs';
import { verifyConstruction } from './functional-certificate.mjs';
import { scoreStory,trainQuality } from './quality-model.mjs';
import { trainPreferences,preferencePairsFromRatings } from './quality-preferences.mjs';
import { validateSemanticEmbeddings } from './semantic-quality-features.mjs';
const path=process.argv[2];if(!path)throw Error('Usage: benchmark-distinct-density.mjs embeddings.json');
const table=validateSemanticEmbeddings(JSON.parse(readFileSync(path,'utf8')));
const labels=JSON.parse(readFileSync(new URL('./quality-labels-v0.json',import.meta.url),'utf8')),pairs=preferencePairsFromRatings(labels);
const surface=trainPreferences(labels,pairs).model,semantic=trainPreferences(labels,pairs,{semantic:table}).model;
const fixtures=syntheticFixtures(4,0x44454e53),rows=[];
for(const row of founderCatalogue().filter(r=>['distinct-blocks','dense-grammar'].includes(r.family)||['absurd-global-direct','absurd-global-spread','absurd-radix-four'].includes(r.id))){
 const genome=row.build(),validation=validateCandidate(genome,{fixtures}),construction=verifyConstruction(genome);
 if(validation.status!=='tested'||construction.status!=='construction-verified')throw Error(row.id+' failed validation or qualification');
 const c=compileGenome(genome),samples=[];
 for(const x of fixtures){
  const text=c.run('encode',[x]).value.value,back=c.run('decode',[text]).value;
  if(back.tag!=='some'||back.value!==x)throw Error('Roundtrip failed');
  const s=scoreStory(surface,text),m=scoreStory(semantic,text);
  if(row.family==='distinct-blocks'&&s.duplicateSentenceFraction!==0)throw Error('Distinct story repeated a sentence');
  samples.push({size:x.length/2,words:text.split(' ').length,duplicateSentenceFraction:s.duplicateSentenceFraction,oneWordFraction:s.oneWordFraction,
   repeatedBigramFraction:s.repeatedBigramFraction,storyQualityFactor:s.storyQualityFactor,surfaceCool:s.cool,semanticCool:m.cool});
 }
 const sizes=Object.fromEntries([32,33,256,264].map(size=>{
  const group=samples.filter(r=>r.size===size),stats={};
  for(const key of ['words','duplicateSentenceFraction','oneWordFraction','repeatedBigramFraction','storyQualityFactor','surfaceCool','semanticCool']){
   stats[key]={mean:group.reduce((sum,r)=>sum+r[key],0)/group.length,max:Math.max(...group.map(r=>r[key]))};
  }
  return [size,stats];
 }));
 const example=c.run('encode',[fixtures.filter(x=>x.length===64).at(-1)]).value.value;
 rows.push({id:row.id,family:row.family,construction,sizes,example});
}
const counts=Object.fromEntries(Object.entries(denseAbsurdVocabulary()).map(([k,v])=>[k,v.length]));
console.log(JSON.stringify({schema:'BFL-distinct-density-benchmark/0',vocabulary:counts,fixtures:fixtures.length,rows,
 warning:'Synthetic sample statistics, not worst-case bounds or measured human recall. Both models share illustrative labels.'},null,2));
