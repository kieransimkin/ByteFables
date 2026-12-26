// Export only internally generated public fixtures from construction-verified
// finalists. No API accepts user-supplied entropy or secret mnemonic text.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { compileGenome,validateCandidate,syntheticFixtures } from './functional-genome.mjs';
import { qualifyLanguage,candidateStoryValidator } from './grammar-language-policy.mjs';
import { verifyConstruction } from './functional-certificate.mjs';
import { scoreStory } from './quality-model.mjs';
import { surfaceLogits } from './export-surface-oof.mjs';
import { atomicWriteJSON } from './evolution-checkpoint.mjs';
const [pilotPath,packPath,ensemblePath,outPath]=process.argv.slice(2);
if(!pilotPath||!packPath||!ensemblePath||!outPath)throw Error('Usage: export-ensemble-finalists.mjs pilot.json packs.json ensemble.json out.json');
const read=p=>{const raw=readFileSync(p,'utf8');return {data:JSON.parse(raw),sha256:createHash('sha256').update(raw).digest('hex')};};
const pilot=read(pilotPath),pack=read(packPath),ensemble=read(ensemblePath);
if(pilot.data.schema!=='BFL-contextual-evolution-pilot/0'||pack.data.schema!=='BFL-corpus-packs/1'||ensemble.data.schema!=='BFL-specialist-ensemble/0')throw Error('Unexpected research manifests');
const model=ensemble.data.surfaceModel,unique=new Map();
for(const a of pilot.data.arms)for(const f of a.result.finalists){
 if(!unique.has(f.report.id))unique.set(f.report.id,{genome:f.genome,arms:[]});
 const item=unique.get(f.report.id);if(JSON.stringify(item.genome)!==JSON.stringify(f.genome))throw Error('Inconsistent genome identity');
 item.arms.push(a.name);
}
if(!unique.size||unique.size>64)throw Error('Invalid finalist count');
const fixtures=syntheticFixtures(4,0x454e5331),samples=fixtures.filter(x=>x.length===64||x.length===66),rows=[];
for(const [id,f] of unique){
 const language=qualifyLanguage(f.genome,'valency',pack.data),construction=verifyConstruction(f.genome);
 if(language.status!=='reference-qualified'||construction.status!=='construction-verified')throw Error('Finalist qualification failed: '+id);
 const valid=candidateStoryValidator(f.genome,pack.data,'valency');
 const report=validateCandidate(f.genome,{fixtures,validateStory:valid});
 if(report.status!=='tested'||report.id!==id)throw Error('Fresh all-size validation failed: '+id);
 const c=compileGenome(f.genome),stories=samples.map(input=>{
  const out=c.run('encode',[input]).value;
  if(out.tag!=='some'||!valid(out.value)||c.run('decode',[out.value]).value.value!==input)throw Error('Fresh roundtrip failed');
  const text=out.value,story=scoreStory(model,text),sentences=text.split('. ').map(s=>s.endsWith('.')?s:s+'.');
  return {size:input.length/2,words:text.split(' ').length,storyQualityFactor:story.storyQualityFactor,
          sentences:sentences.map(text=>({text,surfaceLogits:surfaceLogits(model,text)}))};
 });
 rows.push({id,arms:f.arms,validationTests:report.tests,wordBounds:report.bySize,stories});
}
atomicWriteJSON(outPath,{schema:'BFL-ensemble-finalists/0',provenance:{pilotSha256:pilot.sha256,packsSha256:pack.sha256,ensembleSha256:ensemble.sha256,
 fixtureSeed:0x454e5331,samplesPerSize:4},rows,warning:'All candidates revalidated using fresh public fixtures. Quality scoring only; no encoder registration or human claims.'});
console.log(JSON.stringify({schema:'BFL-ensemble-finalist-export/0',candidates:rows.length,stories:rows.reduce((n,r)=>n+r.stories.length,0),validationTests:rows.reduce((n,r)=>n+r.validationTests,0)}));
