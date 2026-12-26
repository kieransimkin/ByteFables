// Exact reference-language gate and frame word bounds for public research.
import { founderCatalogue } from './functional-founders.mjs';
import { compileGenome,validateCandidate,SIZES,syntheticFixtures } from './functional-genome.mjs';
import { qualifyLanguage,referenceStoryAccepted,mutateReferenceLanguage } from './grammar-language-policy.mjs';
import { denseDiligentVocabulary } from './dense-diligent.mjs';
import { randomSource } from './evolve-functional.mjs';
const fixtures=syntheticFixtures(4,0x4752414d),founders=founderCatalogue(),rows=[];
for(const row of founders){
 const genome=row.build(),language=qualifyLanguage(genome);
 if(language.status!=='reference-qualified')throw Error(row.id+': '+language.reason);
 if(!['diligent-global-spread','dense-diligent-triples','dense-diligent-flexible','dense-absurd-flexible'].includes(row.id))continue;
 const result=validateCandidate(genome,{fixtures,validateStory:referenceStoryAccepted});
 if(result.status!=='tested')throw Error(row.id+': '+JSON.stringify(result));
 const c=compileGenome(genome),sizes=SIZES.map(size=>{
  // Known monotone spread seed programs: rank of last frame integer gives
  // conservative exact bound over the full frame interval, including all
  // possible checksum bytes (not only valid checksums).
  const off=c.run('offset',[BigInt(size)]).value,hi=off+(1n<<BigInt(size*8+32))-1n;
  const mapped=c.run('mapRank',[hi]).value;
  return {size,frameWordBound:c.storyBounds('story',mapped+1n).maxWords,sampledMaxWords:result.bySize[size].maxWords};
 });
 const sample=c.run('encode',[fixtures.filter(x=>x.length===64).at(-1)]).value.value;
 rows.push({id:row.id,sizes,tests:result.tests,sample});
}
let mutations=0;
for(const id of ['dense-absurd-flexible','dense-diligent-flexible','absurd-global-direct','mixed-global-direct']){
 const genome=founders.find(r=>r.id===id).build();
 for(let i=0;i<50;i++){
  const child=mutateReferenceLanguage(genome,randomSource(i*1234567+23)),q=qualifyLanguage(child);
  if(q.status!=='reference-qualified')throw Error('Reference mutation violated language: '+JSON.stringify(q));
  mutations++;
 }
}
const v=denseDiligentVocabulary();
console.log(JSON.stringify({schema:'BFL-language-qualification-benchmark/0',qualifiedFounders:founders.length,referenceMutations:mutations,
 vocabulary:v.groups.map(g=>({id:g.id,actors:g.actors.length,verbs:g.verbs.length,objects:g.objects.length,objectMods:g.objectMods.length})),rows,
 warning:'Language inclusion is relative to authored reference graphs, not general English or a human quality assessment. Frame bounds include 32-bit checksum space.'},null,2));
