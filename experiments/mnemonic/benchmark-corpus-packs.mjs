// Exact frame capacity and evidence scores for separate experimental sources.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { founderCatalogue } from './functional-founders.mjs';
import { corpusFounders } from './corpus-source-packs.mjs';
import { validateLexicalEvidence } from './lexical-fitness.mjs';
import { trainPreferences,preferencePairsFromRatings } from './quality-preferences.mjs';
import { scoreGenomeQuality } from './quality-fitness.mjs';
import { compileGenome,validateCandidate,syntheticFixtures,SIZES } from './functional-genome.mjs';
import { qualifyLanguage,referenceStoryAccepted } from './grammar-language-policy.mjs';
import { verifyConstruction } from './functional-certificate.mjs';
const [packPath,evidencePath]=process.argv.slice(2);
if(!packPath||!evidencePath)throw Error('Usage: benchmark-corpus-packs.mjs packs.json evidence.json');
const raw=readFileSync(packPath,'utf8'),evidenceRaw=readFileSync(evidencePath,'utf8'),packs=JSON.parse(raw),evidence=validateLexicalEvidence(JSON.parse(evidenceRaw));
const labels=JSON.parse(readFileSync(new URL('./quality-labels-v1.json',import.meta.url),'utf8'));
const training=trainPreferences(labels,preferencePairsFromRatings(labels));
training.model.lexicalEvidence=evidence;training.model.corpusPacks=packs;
const goals=['cool','diligent','vivid','familiarity','phonetic',...(Object.values(evidence.words).some(r=>r.sensory!==null)?['sensory']:[])];
const fixtures=syntheticFixtures(4,0x4c455843),rows=[];
for(const row of [...founderCatalogue().filter(r=>['reviewed-absurd-flexible','reviewed-diligent-flexible'].includes(r.id)),...corpusFounders(packs)]){
 const genome=row.build(),language=qualifyLanguage(genome,'reference',packs),construction=verifyConstruction(genome);
 const validation=validateCandidate(genome,{fixtures,validateStory:s=>referenceStoryAccepted(s,packs)});
 if(language.status!=='reference-qualified'||construction.status!=='construction-verified'||validation.status!=='tested')throw Error(row.id+': '+JSON.stringify({language,construction,validation}));
 const c=compileGenome(genome);
 const sizes=SIZES.map(size=>{
  const offset=c.run('offset',[BigInt(size)]).value,last=offset+(1n<<BigInt(size*8+32))-1n,rank=c.run('mapRank',[last]).value;
  return {size,frameWordBound:c.storyBounds('story',rank+1n).maxWords,sampledMaxWords:validation.bySize[size].maxWords};
 });
 const quality=scoreGenomeQuality(genome,training.model,fixtures,goals);
 const example=c.run('encode',[fixtures.filter(x=>x.length===64).at(-1)]).value.value;
 rows.push({id:row.id,mode:row.mode,sizes,tests:validation.tests,objectives:quality.objectiveValues,lexical:quality.lexical,example});
}
const hash=raw=>createHash('sha256').update(raw).digest('hex');
console.log(JSON.stringify({schema:'BFL-corpus-pack-benchmark/0',packsSha256:hash(raw),evidenceSha256:hash(evidenceRaw),goals,rows,
 warning:'Automatically constrained vocabulary hypotheses; frequency/sensory/phonetic indices and synthetic quality scores are not human recall. Frame bounds include all checksum values.'},null,2));
