// Frozen source pack, no external model at decode.
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {corpusFounders} from './corpus-source-packs.mjs';
import {minimizeGrammar,grammarSize} from './grammar-minimization.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,syntheticFixtures,validateCandidate,LARGE_SCHEMA,EXPANDED_SCHEMA,EXPANDED_RESOURCE_LIMITS} from './functional-genome.mjs';
import {makeDistinctSeed,makeMixedDistinctSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {qualifyLanguage,candidateStoryValidator,checkLanguageInclusion} from './grammar-language-policy.mjs';
import {createFixedWordLayout,storyStructure} from './structured-layout.mjs';
import {createMixedWordLayout} from './mixed-word-layout.mjs';
import {compactCapacity,requiredMixedPairs} from './compact-density.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {packGenome} from './genome-archive.mjs';
const [out,packPath,prior,profile='corpus-absurd-valency-compact-image-fusion-wide-v8',controlPackPath=packPath]=process.argv.slice(2);
if(!prior)throw Error('Usage: OUT COMPOUND_PACK PRIOR_THEMED_DIR');
const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const pack=read(packPath),old=read(join(prior,'report.json')),baseline=read(join(prior,'compact.genome.json'));
if(old.schema!=='BFL-themed-narratives/1'||compileGenome(baseline).id!==old.compact.id)throw Error('Frozen control mismatch');
const founder=corpusFounders(pack).find(f=>f.id===profile);
if(!founder)throw Error('Missing requested profile');
const controlPack=read(controlPackPath);
const source=founder.build();
if(profile.endsWith('-v10'))source.schema=LARGE_SCHEMA;
const rows=compileCountedGrammar(founder.id,source.resources.sentences[0].graph).rows;
const targets=[22,23,24].map(words=>({words,exact:compactCapacity(rows,words).toString(),through:compactCapacity(rows,words,{through:true}).toString(),requiredPairs:requiredMixedPairs(rows,words,288)?.toString()??null}));
console.log(JSON.stringify({profile,sourceSchema:source.schema,sourceChars:JSON.stringify(source).length,clauseCounts:rows.map(r=>({words:r.words,capacity:r.capacity.toString()})),targets}));
const fixtures=syntheticFixtures(4,0x43444e56),fixed=new Set(syntheticFixtures(0)),holdout=syntheticFixtures(48,0x43444e48).filter(x=>!fixed.has(x));
mkdirSync(out,{recursive:true});
const originalGraph=source.resources.sentences[0].graph,smallGraph=minimizeGrammar(originalGraph);
const inclusionOptions=source.schema===LARGE_SCHEMA?{maxWork:8000000,large:true}:{};
if(!checkLanguageInclusion(originalGraph,[smallGraph],inclusionOptions).included||!checkLanguageInclusion(smallGraph,[originalGraph],inclusionOptions).included)throw Error('Minimized reference differs');
const minimized=structuredClone(source);minimized.resources.sentences[0].graph=smallGraph;
const storage={original:grammarSize(originalGraph),minimized:grammarSize(smallGraph)};
if(storage.minimized.tokens<=EXPANDED_RESOURCE_LIMITS.tokenOccurrences&&canonicalJSON(minimized).length<=EXPANDED_RESOURCE_LIMITS.jsonChars-100000)minimized.schema=EXPANDED_SCHEMA;
console.log(JSON.stringify({profile,storage,minimizedSchema:minimized.schema}));
const candidates=[];
const failures=[];
const ledger=()=>atomicWriteJSON(join(out,'qualification-ledger.json'),{schema:'BFL-compact-qualification-ledger/0',profile,packSha256:sha(packPath),targets,storage,candidates,failures});
ledger();
const proposals=[['baseline',baseline,true],['wide-pairs',makeDistinctSeed({source,blockWords:2,placement:'prefix'}),true],['wide-mixed',makeMixedDistinctSeed({source,shortWords:2,longWords:3,placement:'prefix'}),false]];
if(storage.minimized.chars<storage.original.chars){
 proposals.push(['minimized-pairs',makeDistinctSeed({source:minimized,blockWords:2,placement:'prefix'}),true],['minimized-mixed',makeMixedDistinctSeed({source:minimized,shortWords:2,longWords:3,placement:'prefix'}),false]);
}
for(const [name,g,flat] of proposals){
 try{
 const c=compileGenome(g),cert=verifyConstruction(g);
 const qualification=qualifyLanguage(g,'valency',name==='baseline'?controlPack:pack,{largeProof:name!=='baseline'&&source.schema===LARGE_SCHEMA});
 if(cert.status!=='construction-verified'||cert.checksumBits!==32||qualification.status!=='reference-qualified')throw Error('Unqualified '+name+': '+JSON.stringify({certificate:cert,qualification}));
 const validator=candidateStoryValidator(g,name==='baseline'?controlPack:pack,'valency'),v=validateCandidate(g,{fixtures,validateStory:validator});
 if(v.status!=='tested')throw Error('Validation failed '+name+': '+JSON.stringify(v));
 const layout=flat?createFixedWordLayout(g):null,mixed=flat?null:createMixedWordLayout(g),counts={},segmentation={};
 for(const x of holdout){
  const t=c.run('encode',[x]).value.value,sz=x.length/2,s=storyStructure(t);
  if(!validator(t)||c.run('decode',[t]).value.value!==x||s.duplicateClauseFraction!==0||s.words!==cert.sizes.find(r=>r.size===sz).maxWords)throw Error('Held-out failure '+name);
  if(layout&&layout.decode(layout.wordsOnly(t)).value!==x)throw Error('Flat recovery failed');
  if(mixed){
   const words=t.toLowerCase().replaceAll('.',''),result=mixed.inspect(words);
   const stats=segmentation[sz]??={unique:0,ambiguous:0};
   if(result.status==='unique'){
    if(result.canonical!==t||mixed.wordsOnly(t)!==words||mixed.decode(words).value!==x)throw Error('Unique segmentation recovery failed');
    stats.unique++;
   }else if(result.status==='ambiguous'){
    if(mixed.wordsOnly(t)!==null||mixed.decode(words).tag!=='none')throw Error('Ambiguity accepted');
    stats.ambiguous++;
   }else throw Error('Encoded story has no segmentation');
  }
  counts[sz]=(counts[sz]??0)+1;
 }
 if(cert.sizes.some(s=>counts[s.size]!==48))throw Error('Incomplete holdout');
 atomicWriteJSON(join(out,name+'.genome.json'),g);atomicWriteJSON(join(out,name+'.archive.json'),packGenome(g));
 candidates.push({name,id:c.id,certificate:cert,qualification,validation:v,wordOnly:flat,holdout:counts,segmentation});
 console.log(JSON.stringify({qualified:name,id:c.id,bounds:cert.sizes.map(s=>s.maxWords),segmentation}));
 }catch(error){
  failures.push({name,reason:String(error.message)});
  console.error(JSON.stringify({failed:name,reason:String(error.message)}));
 }
 ledger();
}
const report={schema:'BFL-compact-density/0',provenance:{packSha256:sha(packPath),priorSha256:sha(join(prior,'report.json')),profile,controlPackSha256:sha(controlPackPath)},targets,storage,candidates,failures,warning:'Cumulative capacity is an upper bound for unambiguous word-only layouts. Mixed candidate supports conservative recovery only for uniquely segmented input; punctuation remains required for ambiguous stories. No human transcription or quality result; no promotion.'};
atomicWriteJSON(join(out,'report.json'),report);console.log(JSON.stringify(report,null,2));
if(failures.length)process.exitCode=1;
