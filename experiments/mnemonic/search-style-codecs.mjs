// Search frozen public research profiles under separate style requirements.
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {corpusFounders} from './corpus-source-packs.mjs';
import {makeBandSeed} from './prefix-bands.mjs';
import {compileGenome,syntheticFixtures,validateCandidate,EXPANDED_SCHEMA} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {qualifyLanguage,candidateStoryValidator} from './grammar-language-policy.mjs';
import {scoreGenomeQuality} from './quality-fitness.mjs';
import {packGenome} from './genome-archive.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {DEFAULT_TRACKS,STYLE_OBJECTIVES,validateTrack,weightedQuality,pruneVocabulary,frameCeilings,compareCandidates} from './style-tailoring.mjs';
const [out,ensemblePath,configPath,...files]=process.argv.slice(2);
if(!out||!ensemblePath||!configPath||!files.length||files.length%2||files.length>8)throw Error('Usage: search-style-codecs.mjs OUT ENSEMBLE CONFIG|default PACK EVIDENCE [PACK EVIDENCE...]');
const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const ensemble=read(ensemblePath);
if(ensemble.schema!=='BFL-specialist-ensemble/0')throw Error('Invalid ensemble');
const tracks=configPath==='default'?DEFAULT_TRACKS:read(configPath);
if(!Array.isArray(tracks)||!tracks.length||tracks.length>4||new Set(tracks.map(t=>t.id)).size!==tracks.length)throw Error('Invalid tracks');
tracks.forEach(validateTrack);
const inputs=[];for(let i=0;i<files.length;i+=2){
 const pack=read(files[i]),evidence=read(files[i+1]);
 if(JSON.stringify(pack.provenance)!==JSON.stringify(evidence.provenance))throw Error('Pack/evidence mismatch');
 inputs.push({pack,evidence,packSha256:sha(files[i]),evidenceSha256:sha(files[i+1])});
}
const boundaries=new Set(syntheticFixtures(0)),selection=syntheticFixtures(4,0x5354594c).filter(x=>!boundaries.has(x)),holdout=syntheticFixtures(12,0x484f4c44).filter(x=>!boundaries.has(x));
const validation=syntheticFixtures(4,0x56414c49);
mkdirSync(out,{recursive:true});
const reports=[];
for(const track of tracks){
 const candidates=[],skipped=[],seen=new Set();let winner=null;
 for(const input of inputs)for(const f of corpusFounders(input.pack)){
  if(seen.has(f.id))continue;seen.add(f.id);
  const seed=f.build(),source=seed.resources.sentences[0].graph;
  const baselineBounds=frameCeilings(source);
  // A deletion-only derivative cannot improve a language's word ceiling.
  if(baselineBounds[0].maxWords===null||baselineBounds[0].maxWords>track.maxWords32){skipped.push({profile:f.id,reason:'source exceeds budget',bounds:baselineBounds});continue;}
  const single={...input.pack,profiles:input.pack.profiles.filter(p=>p.id===f.id)};
  const model={...ensemble.surfaceModel,lexicalEvidence:input.evidence};
  for(const fraction of [...track.pruneFractions].sort((a,b)=>a-b)){
   const p=pruneVocabulary(source,input.evidence,track,fraction);
   if(!p.graph){skipped.push({profile:f.id,fraction,reason:'empty language'});continue;}
   const bounds=frameCeilings(p.graph);
   if(bounds.some(b=>b.maxWords===null)||bounds[0].maxWords>track.maxWords32){skipped.push({profile:f.id,fraction,reason:'capacity budget',bounds});continue;}
   const resources={...seed.resources,sentences:[{id:f.id,graph:p.graph}]};
   // All accepted sentence lengths are available, including six-word clauses.
   const genome=makeBandSeed(resources,{checkBytes:4,expandedResources:seed.schema===EXPANDED_SCHEMA});
   const cert=verifyConstruction(genome);
   if(cert.status!=='construction-verified'||cert.checksumBits!==32||cert.sizes.some((b,i)=>b.maxWords!==bounds[i].maxWords))throw Error('Exact ceiling disagreement '+f.id);
   const c=compileGenome(genome);
   const quality=scoreGenomeQuality(genome,model,selection,STYLE_OBJECTIVES);
   const record={id:c.id,profile:f.id,fraction,removedWords:p.removed.length,vocabularyBefore:p.vocabularyBefore,vocabularyAfter:p.vocabularyAfter,packSha256:input.packSha256,evidenceSha256:input.evidenceSha256,
    bounds:cert.sizes.map(b=>({size:b.size,maxWords:b.maxWords})),maxWords32:cert.sizes[0].maxWords,selectionScore:weightedQuality(quality.objectiveValues,track),selection:quality.objectiveValues};
   candidates.push(record);
   if(!winner||compareCandidates(record,winner.record,track)<0)winner={record,genome,single,model};
  }
 }
 if(!winner)throw Error('No eligible candidate for '+track.id);
 const {record,genome,single,model}=winner,certificate=verifyConstruction(genome);
 const qualification=qualifyLanguage(genome,'valency',single);
 if(qualification.status!=='reference-qualified')throw Error('Selected language not qualified '+JSON.stringify(qualification));
 const valid=validateCandidate(genome,{fixtures:validation,validateStory:candidateStoryValidator(genome,single,'valency')});
 if(valid.status!=='tested')throw Error('Selected recovery failed '+JSON.stringify(valid));
 const held=scoreGenomeQuality(genome,model,holdout,STYLE_OBJECTIVES),compiled=compileGenome(genome);
 const examples=holdout.filter(x=>x.length===64).slice(0,3).map(x=>compiled.run('encode',[x]).value.value);
 const archive=packGenome(genome);
 atomicWriteJSON(join(out,track.id+'.genome.json'),genome);
 atomicWriteJSON(join(out,track.id+'.archive.json'),archive);
 reports.push({track,candidates:candidates.sort((a,b)=>compareCandidates(a,b,track)),skipped,selected:{...record,certificate,qualification,validation:{status:valid.status,tests:valid.tests,bySize:valid.bySize},heldOut:held.objectiveValues,heldOutScore:weightedQuality(held.objectiveValues,track),examples}});
}
const report={schema:'BFL-style-selection/0',ensembleSha256:sha(ensemblePath),selectionSeed:0x5354594c,heldOutSeed:0x484f4c44,validationSeed:0x56414c49,reports,
 warning:'Finite profile/deletion sweep, not global optimality or human memory. Scores are frozen illustrative proxies. Held-out examples do not affect selection. All genomes use 32 checksum bits and external codebook identity.'};
atomicWriteJSON(join(out,'report.json'),report);
console.log(JSON.stringify({schema:report.schema,reports:reports.map(r=>({track:r.track,qualifiedCandidates:r.candidates.length,skipped:r.skipped.length,selected:r.selected})),warning:report.warning},null,2));
