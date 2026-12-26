// Exact additive syntax ablation. All payloads and outputs are public.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {corpusPackReferences,corpusFounders} from './corpus-source-packs.mjs';
import {checkLanguageInclusion,qualifyLanguage,candidateStoryValidator} from './grammar-language-policy.mjs';
import {makeBandSeed} from './prefix-bands.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {compileGenome,validateCandidate,syntheticFixtures} from './functional-genome.mjs';
import {scoreGenomeQuality} from './quality-fitness.mjs';
import {validateLexicalEvidence} from './lexical-fitness.mjs';
const [sourcePath,packPath,evidencePath,ensemblePath]=process.argv.slice(2);
if(!ensemblePath)throw Error('Usage: benchmark-compact-clauses.mjs expanded.json compact.json evidence.json ensemble.json');
const read=p=>JSON.parse(readFileSync(p,'utf8')),hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const base=read(sourcePath),pack=read(packPath),evidence=validateLexicalEvidence(read(evidencePath)),ensemble=read(ensemblePath);
if(pack.provenance.expandedPackSha256!==hash(sourcePath)||JSON.stringify(pack.provenance)!==JSON.stringify(evidence.provenance)||ensemble.schema!=='BFL-specialist-ensemble/0')throw Error('Mismatched research artifacts');
const old=new Map(corpusPackReferences(base).map(r=>[r.id,r])),refs=new Map(corpusPackReferences(pack).map(r=>[r.id,r]));
const model=ensemble.surfaceModel;model.corpusPacks=pack;model.lexicalEvidence=evidence;
const fixtures=syntheticFixtures(3,0x434c4155),objectives=['absurd','coherent','cool','vivid','familiarity','phonetic'];
const results=[];
function log2(x){const s=x.toString(2),n=Math.min(52,s.length);return s.length-n+Math.log2(parseInt(s.slice(0,n),2));}
function capacityThrough(rows,W){
 const counts=[1n];let cumulative=0n;
 for(let w=1;w<=W;w++){
  let c=0n;for(const r of rows)if(r.words<=w)c+=r.capacity*counts[w-r.words];
  counts.push(c);cumulative+=c;
 }
 return cumulative;
}
for(const f of corpusFounders(pack)){
 const reference=refs.get(f.id),tier=f.id.includes('familiar')?'familiar':'wide',baseline='corpus-absurd-valency-physical-'+tier+'-v2';
 const predecessor=f.id.includes('-agreement-')?'corpus-absurd-valency-compact-intransitive-'+tier+'-v3':f.id.includes('-intransitive-')?'corpus-absurd-valency-compact-imperative-'+tier+'-v3':baseline;
 const prior=refs.get(predecessor),original=old.get(baseline);
 if(f.id===baseline&&JSON.stringify(reference.graph)!==JSON.stringify(original.graph))throw Error('Prior mapping changed');
 for(const r of [prior,original]){
  const inclusion=checkLanguageInclusion(r.graph,[reference.graph]);
  if(!inclusion.included)throw Error('Lost sentence path '+f.id+': '+inclusion.witness);
 }
 const grammar=compileCountedGrammar(f.id,reference.graph),tokens=new Set(Object.values(reference.graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 if([...tokens].some(w=>!Object.hasOwn(evidence.words,w)))throw Error('Missing token evidence');
 const C24=capacityThrough(grammar.rows,24),bounds=[];
 for(const checkBytes of [4,1]){
  const g=makeBandSeed(f.build().resources,{checkBytes}),cert=verifyConstruction(g),c=compileGenome(g);
  if(cert.status!=='construction-verified'||qualifyLanguage(g,'valency',pack).status!=='reference-qualified')throw Error(f.id+': '+JSON.stringify(cert));
  const validateStory=candidateStoryValidator(g,pack,'valency');
  const report=validateCandidate(g,{fixtures,validateStory});
  if(report.status!=='tested')throw Error(f.id+': '+JSON.stringify(report));
  const quality=scoreGenomeQuality(g,model,fixtures,objectives);
  const sentences=new Set(),samples=fixtures.filter(x=>x.length===64);
  for(const x of samples){const out=c.run('encode',[x]).value;if(out.tag!=='some')throw Error('Missing example');for(const s of out.value.split('. '))sentences.add(s.endsWith('.')?s:s+'.');}
  bounds.push({checksumBits:checkBytes*8,sizes:cert.sizes.map(r=>({size:r.size,maxWords:r.maxWords,sampledMax:report.bySize[r.size].maxWords})),tests:report.tests,
   quality:quality.objectiveValues,example:c.run('encode',[samples.at(-1)]).value.value,
   shortExamples:[...sentences].filter(s=>s.split(' ').length===2).slice(0,8),singularExamples:[...sentences].filter(s=>s.startsWith('The ')).slice(0,5)});
 }
 results.push({id:f.id,baseline,predecessor,states:grammar.states,tokens:tokens.size,
  sentenceCapacities:grammar.rows.map(r=>({words:r.words,capacity:r.capacity.toString(),bitsPerWord:log2(r.capacity)/r.words})),
  capacity24:C24.toString(),bits24:log2(C24),gapTo288:288-log2(C24),bounds});
}
console.log(JSON.stringify({schema:'BFL-compact-clauses-benchmark/0',packSha256:hash(packPath),evidenceSha256:hash(evidencePath),
 results,warning:'Full-frame ceilings at explicit checksum strengths. C24 counts canonical stories including boundaries. Proxy quality is not human recall; compact forms are outside prior model training distribution.'},null,2));
