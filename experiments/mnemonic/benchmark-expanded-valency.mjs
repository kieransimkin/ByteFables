// Preserve all earlier sentence paths and quantify exact capacity changes.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {corpusPackReferences,corpusFounders} from './corpus-source-packs.mjs';
import {makeBandSeed} from './prefix-bands.mjs';
import {checkLanguageInclusion,qualifyLanguage,candidateStoryValidator} from './grammar-language-policy.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {compileGenome,validateCandidate,syntheticFixtures} from './functional-genome.mjs';
import {scoreGenomeQuality} from './quality-fitness.mjs';
import {validateLexicalEvidence} from './lexical-fitness.mjs';
import {trainPreferences,preferencePairsFromRatings} from './quality-preferences.mjs';
const [oldPath,packPath,evidencePath]=process.argv.slice(2);
if(!evidencePath)throw Error('Usage: benchmark-expanded-valency.mjs prior.json expanded.json evidence.json');
const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const old=read(oldPath),pack=read(packPath),evidence=validateLexicalEvidence(read(evidencePath));
if(pack.provenance.basePacksSha256!==sha(oldPath))throw Error('Expansion provenance mismatch');
const refs=new Map(corpusPackReferences(pack).map(r=>[r.id,r]));
const originals=corpusPackReferences(old);
for(const r of originals){
 if(JSON.stringify(r.graph)!==JSON.stringify(refs.get(r.id)?.graph))throw Error('Existing grammar changed: '+r.id);
}
const fixtures=syntheticFixtures(3,0x45585044),labels=read(new URL('./quality-labels-v1.json',import.meta.url));
const training=trainPreferences(labels,preferencePairsFromRatings(labels));
training.model.corpusPacks=pack;training.model.lexicalEvidence=evidence;
const objectives=['absurd','diligent','cool','coherent','vivid','familiarity','phonetic'];
const results=[];
for(const f of corpusFounders(pack)){
 const reference=refs.get(f.id),baseline=originals.find(r=>r.style===f.mode&&(f.mode==='diligent'||r.id.includes('familiar')===f.id.includes('familiar')));
 const inclusion=checkLanguageInclusion(baseline.graph,[reference.graph]);
 if(!inclusion.included)throw Error('Expansion lost earlier paths: '+f.id+' '+inclusion.witness);
 const grammar=compileCountedGrammar(f.id,reference.graph);
 const bounds=[];
 for(const checkBytes of [4,1]){
  const g=makeBandSeed(f.build().resources,{checkBytes}),cert=verifyConstruction(g),c=compileGenome(g);
  if(cert.status!=='construction-verified'||qualifyLanguage(g,'valency',pack).status!=='reference-qualified')throw Error(f.id+': '+JSON.stringify(cert));
  const report=validateCandidate(g,{fixtures,validateStory:candidateStoryValidator(g,pack,'valency')});
  if(report.status!=='tested')throw Error(f.id+': '+JSON.stringify(report));
  const quality=scoreGenomeQuality(g,training.model,fixtures,objectives);
  const example=c.run('encode',[fixtures.filter(x=>x.length===64).at(-1)]).value.value;
  bounds.push({checksumBits:checkBytes*8,sizes:cert.sizes.map(r=>({size:r.size,maxWords:r.maxWords,sampledMaxWords:report.bySize[r.size].maxWords})),tests:report.tests,
    quality:quality.objectiveValues,lexical:quality.lexical,example});
 }
 const tokens=new Set(Object.values(reference.graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 if([...tokens].some(w=>!evidence.words[w]))throw Error('Missing lexical evidence for a grammar token');
 results.push({id:f.id,baseline:baseline.id,inclusion:true,grammarStates:grammar.states,uniqueTokens:tokens.size,
  sentenceCapacities:grammar.rows.map(r=>({words:r.words,capacity:r.capacity.toString(),bitsPerWord:Math.log2(Number(r.capacity))/r.words})),bounds});
}
const comparisons=results.filter(r=>r.id!==r.baseline).map(r=>{
 const b=results.find(x=>x.id===r.baseline),a=r.bounds[0],z=b.bounds[0];
 return {id:r.id,baseline:b.id,addedTokens:r.uniqueTokens-b.uniqueTokens,wordSavings:a.sizes.map((s,i)=>({size:s.size,words:z.sizes[i].maxWords-s.maxWords})),
   capacityRatios:r.sentenceCapacities.map(s=>({words:s.words,ratio:Number(s.capacity)/Number(b.sentenceCapacities.find(t=>t.words===s.words).capacity)}))};
});
console.log(JSON.stringify({schema:'BFL-expanded-valency-benchmark/0',packSha256:sha(packPath),evidenceSha256:sha(evidencePath),results,comparisons,
 warning:'Full-frame word ceilings; 8-bit controls separate. Source additions and present-tense transfers are unreviewed hypotheses. Proxy scores can be out of distribution.'},null,2));
