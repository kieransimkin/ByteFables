// Same valency languages, different reversible frame maps. Compare bounds,
// never present the 8-bit checksum control as a 32-bit density improvement.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {corpusFounders} from './corpus-source-packs.mjs';
import {constructiveCatalogue} from './constructive-search.mjs';
import {makeBandSeed} from './prefix-bands.mjs';
import {compileGenome,validateCandidate,syntheticFixtures} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {qualifyLanguage,candidateStoryValidator} from './grammar-language-policy.mjs';
const [packPath]=process.argv.slice(2);
if(!packPath)throw Error('Usage: benchmark-prefix-bands.mjs valency-packs.json');
const raw=readFileSync(packPath,'utf8'),pack=JSON.parse(raw),fixtures=syntheticFixtures(2,0x42414e44);
const rows=[];
const controls=corpusFounders(pack).map(f=>({id:f.id+'-8bit-control',mode:f.mode,family:'checksum-control',build:()=>makeBandSeed(f.build().resources,{checkBytes:1})}));
for(const row of [...constructiveCatalogue(pack),...controls]){
 const g=row.build(),cert=verifyConstruction(g),language=qualifyLanguage(g,'valency',pack);
 if(cert.status!=='construction-verified'||language.status!=='reference-qualified')throw Error(row.id+': '+JSON.stringify({cert,language}));
 const report=validateCandidate(g,{fixtures,validateStory:candidateStoryValidator(g,pack,'valency')});
 if(report.status!=='tested')throw Error(row.id+': '+JSON.stringify(report));
 const c=compileGenome(g),limits=cert.sizes.map(r=>({size:r.size,words:r.maxWords,sampled:report.bySize[r.size].maxWords,mean:report.bySize[r.size].totalWords/report.bySize[r.size].n}));
 let required=0n;
 for(const r of limits){
  required+=1n<<BigInt(r.size*8+cert.checksumBits);
  r.lowerBound=c.storyBounds('story',required).maxWords;
  if(r.words<r.lowerBound||r.sampled>r.words)throw Error('Frame bound inconsistent with exact capacity');
 }
 rows.push({id:row.id,mode:row.mode,family:row.family,checksumBits:cert.checksumBits,scheme:cert.scheme,
   tests:report.tests,fuelUsed:report.fuelUsed,limits});
}
console.log(JSON.stringify({schema:'BFL-prefix-band-benchmark/0',packSha256:createHash('sha256').update(raw).digest('hex'),rows,
 warning:'Exact ceilings cover all frame integers, not just valid checksums. 8-bit controls are separate, not eligible for constructive selection. No human memory or security qualification.'},null,2));
