// Compare arithmetic/layout families on the identical frozen flagship
// lexicons. No human or real-secret inputs, no promotion on holdout.
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome,syntheticFixtures,validateCandidate} from './functional-genome.mjs';
import {makeFixedSeed,makeRadixSeed,makeDistinctSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {fallingFactorial} from './distinct-permutation.mjs';
import {qualifyLanguage,candidateStoryValidator} from './grammar-language-policy.mjs';
import {scoreGenomeQuality} from './quality-fitness.mjs';
import {packGenome} from './genome-archive.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {STYLE_OBJECTIVES,weightedQuality,validateTrack} from './style-tailoring.mjs';
import {createFixedWordLayout,measureStructure,storyStructure,layoutKind,chooseStructured} from './structured-layout.mjs';

const [out,prior,ensemblePath,compoundPath,compoundEv,scenePath,sceneEv]=process.argv.slice(2);
if(!sceneEv)throw Error('Usage: benchmark-structured-codecs.mjs OUT PRIOR ENSEMBLE COMPOUND_PACK EVIDENCE SCENE_PACK EVIDENCE');
const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const old=read(join(prior,'report.json')),ensemble=read(ensemblePath);
if(old.schema!=='BFL-style-block-selection/0'||ensemble.schema!=='BFL-specialist-ensemble/0'||old.provenance.ensembleSha256!==sha(ensemblePath))throw Error('Prior model provenance mismatch');
const inputs=[[compoundPath,compoundEv],[scenePath,sceneEv]].map(([p,e])=>({pack:read(p),evidence:read(e),packSha256:sha(p),evidenceSha256:sha(e)}));
for(const x of inputs)if(JSON.stringify(x.pack.provenance)!==JSON.stringify(x.evidence.provenance))throw Error('Pack/evidence mismatch');
const boundaries=syntheticFixtures(0),fixed=new Set(boundaries);
const sample=(n,seed)=>syntheticFixtures(n,seed).filter(x=>!fixed.has(x));
const primary=xs=>xs.filter(x=>x.length===64),secondary=xs=>xs.filter(x=>x.length===66);
const selection=sample(16,0x53545243),holdout=sample(32,0x5354484f),validation=syntheticFixtures(4,0x53545641);
mkdirSync(out,{recursive:true});
const reports=[];
for(const [i,id] of ['compact','quirky'].entries()){
 const previous=old.reports.find(r=>r.track.id===id),track=validateTrack(previous.track),source=read(join(prior,id+'.genome.json')),c=compileGenome(source);
 const input=inputs[i],model={...ensemble.surfaceModel,lexicalEvidence:input.evidence};
 if(c.id!==previous.selected.id||source.resources.sentences.length!==1)throw Error('Previous winner identity mismatch');
 const ref={...input.pack,profiles:input.pack.profiles.filter(p=>p.id===source.resources.sentences[0].id)};
 if(ref.profiles.length!==1||qualifyLanguage(source,'valency',ref).status!=='reference-qualified')throw Error('Source not reference-qualified');
 const rows=compileCountedGrammar('structured-count',source.resources.sentences[0].graph).rows;
 const target=1n<<288n;
 const capacities=rows.map(r=>({words:r.words,capacity:r.capacity.toString(),
  ...(id==='compact'&&r.words===2?{twelveBlockCapacity:(r.capacity**12n).toString(),twelveDistinctCapacity:fallingFactorial(r.capacity,12).toString(),twelveBlocksSufficient:r.capacity**12n>=target,twelveDistinctSufficient:fallingFactorial(r.capacity,12)>=target}:{} )}));
 const proposals=[{name:'baseline',build:()=>source}];
 for(const [placement,multiplier] of [['suffix',1],['prefix',17],['prefix',65537]])proposals.push({name:'fixed-'+placement+'-'+multiplier,build:()=>makeFixedSeed({source,checkBytes:4,placement,multiplier,spread:true})});
 for(const blockWords of id==='compact'?[2]:[4,5])for(const placement of ['suffix','prefix']){
  proposals.push({name:'radix-'+blockWords+'-'+placement,build:()=>makeRadixSeed({source,blockWords,placement})});
  proposals.push({name:'distinct-'+blockWords+'-'+placement,build:()=>makeDistinctSeed({source,blockWords,placement})});
 }
 const candidates=[],skipped=[],genomes=new Map(),seen=new Set();
 for(const p of proposals){
  let genome,certificate;
  try{genome=p.build();certificate=verifyConstruction(genome);}catch(e){skipped.push({name:p.name,reason:String(e.message).slice(0,240)});continue;}
  if(certificate.status!=='construction-verified'||certificate.checksumBits!==32){skipped.push({name:p.name,reason:'Unproved construction',certificate});continue;}
  if(canonicalJSON(genome.resources.sentences)!==canonicalJSON(source.resources.sentences))throw Error('Structured construction changed the lexicon');
  const bounds=certificate.sizes.map(r=>({size:r.size,maxWords:r.maxWords})),maxWords32=bounds.find(b=>b.size===32).maxWords;
  if(maxWords32>track.maxWords32){skipped.push({name:p.name,reason:'Word cap',bounds});continue;}
  const compiled=compileGenome(genome);
  if(seen.has(compiled.id)){skipped.push({name:p.name,reason:'Identical genome',id:compiled.id});continue;}
  seen.add(compiled.id);
  // Structural baseline and candidate validation include every byte size.
  const qualified=qualifyLanguage(genome,'valency',ref);
  if(qualified.status!=='reference-qualified')throw Error('Candidate changed reference language');
  const valid=validateCandidate(genome,{fixtures:validation,validateStory:candidateStoryValidator(genome,ref,'valency')});
  if(valid.status!=='tested'){skipped.push({name:p.name,reason:'Recovery validation failed',validation:valid});continue;}
  const layout=layoutKind(certificate),block=layout==='fixed-blocks'||layout==='distinct-fixed-blocks';
  let wordOnlyCases=0;
  if(block){
   const words=createFixedWordLayout(genome);
   for(const x of validation){
    const text=compiled.run('encode',[x]).value.value,flat=words.wordsOnly(text);
    if(!flat||words.restore(flat)!==text||words.decode(flat.toUpperCase().replaceAll(' ',' \n')).value!==x)throw Error('Fixed-word layout failed');
    if(layout==='distinct-fixed-blocks'&&storyStructure(text).duplicateClauseFraction!==0)throw Error('Distinct construction repeated a clause');
    wordOnlyCases++;
   }
  }
  const q=scoreGenomeQuality(genome,model,primary(selection),STYLE_OBJECTIVES).objectiveValues;
  const record={name:p.name,id:compiled.id,layout,blockWords:certificate.blockWords??null,maxWords32,bounds,certificate,
   qualification:qualified,validation:{status:valid.status,tests:valid.tests,mutations:valid.mutations,mutationAccepts:valid.mutationAccepts,fuelUsed:valid.fuelUsed,wordOnlyCases},
   selection:q,selectionScore:weightedQuality(q,track),structure:measureStructure(compiled,primary(selection)),boundary:measureStructure(compiled,primary(boundaries))};
  candidates.push(record);genomes.set(record.id,genome);
 }
 if(!candidates.some(r=>r.name==='baseline'))throw Error('Frozen baseline did not qualify');
 const choice=chooseStructured(candidates,track);
 const measured=candidates.map(r=>{
  const g=genomes.get(r.id),compiled=compileGenome(g),q=scoreGenomeQuality(g,model,primary(holdout),STYLE_OBJECTIVES).objectiveValues;
  return {...r,heldOut32:q,heldOutScore32:weightedQuality(q,track),heldOut33:scoreGenomeQuality(g,model,secondary(holdout),STYLE_OBJECTIVES).objectiveValues,heldOutStructure:measureStructure(compiled,primary(holdout))};
 });
 const selected=measured.find(r=>r.id===choice.id),g=genomes.get(selected.id),compiled=compileGenome(g);
 selected.examples=primary(holdout).slice(0,3).map(x=>compiled.run('encode',[x]).value.value);
 atomicWriteJSON(join(out,id+'.genome.json'),g);atomicWriteJSON(join(out,id+'.archive.json'),packGenome(g));
 reports.push({track,sourceId:c.id,packSha256:input.packSha256,evidenceSha256:input.evidenceSha256,capacities,candidates:measured,skipped,selected});
}
const report={schema:'BFL-structured-codecs/0',provenance:{previousReportSha256:sha(join(prior,'report.json')),ensembleSha256:sha(ensemblePath),selectionSeed:0x53545243,heldOutSeed:0x5354484f,validationSeed:0x53545641},
 reports,warning:'Same lexicons, alternative reversible constructions. Primary selection and scores use 32-byte inputs only. Punctuation-free recovery is an optional verified fixed-block adapter, not a new canonical encoding. No human recall or security claim.'};
atomicWriteJSON(join(out,'report.json'),report);
console.log(JSON.stringify({schema:report.schema,reports:reports.map(r=>({track:r.track.id,capacities:r.capacities,qualified:r.candidates.length,skipped:r.skipped,
 candidates:r.candidates.map(c=>({name:c.name,layout:c.layout,bounds:c.bounds,selectionScore:c.selectionScore,heldOutScore32:c.heldOutScore32,boundary:c.boundary,heldOutStructure:c.heldOutStructure})),selected:r.selected})),warning:report.warning},null,2));
