// Compare the newly authored optional cast languages against frozen
// flagship controls. Public synthetic data only; no production registration.
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {makeCastGenome,castValidator,castDiagnostics,castFrameBounds} from './cast-music-codec.mjs';
import {compileGenome,syntheticFixtures,validateCandidate} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {packGenome} from './genome-archive.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {storyStructure} from './structured-layout.mjs';
const [out,sourcePath,policyPath,prior]=process.argv.slice(2);
if(!prior)throw Error('Usage: benchmark-cast-music.mjs OUT SOURCE POLICY PRIOR_THEMED_ARTIFACT');
const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const source=read(sourcePath),policy=read(policyPath),previous=read(join(prior,'report.json'));
if(previous.schema!=='BFL-themed-narratives/1')throw Error('Expected fine themed control');
mkdirSync(out,{recursive:true});
const fixtures=syntheticFixtures(2,0x43415354);
const fixed=new Set(syntheticFixtures(0)),holdout=syntheticFixtures(12,0x4d555349).filter(x=>x.length===64&&!fixed.has(x));
if(holdout.length!==12||holdout.some(x=>fixtures.includes(x)))throw Error('Held-out fixture overlap');
const controls=[];
for(const name of ['compact','quirky','quirky-themed']){
 const g=read(join(prior,name+'.genome.json')),c=compileGenome(g),cert=verifyConstruction(g);
 const expected=name==='compact'?previous.compact.id:name==='quirky'?previous.quirky.baselineId:previous.quirky.themedAlternative.id;
 if(c.id!==expected||cert.status!=='construction-verified'||cert.checksumBits!==32)throw Error('Frozen control mismatch '+name);
 const examples=holdout.map(x=>c.run('encode',[x]).value.value);
 controls.push({name,id:c.id,bounds:cert.sizes.map(r=>({size:r.size,maxWords:r.maxWords})),
  meanWords:examples.reduce((s,t)=>s+storyStructure(t).words,0)/examples.length,example:examples[0]});
}
const variants=[],genomes=new Map();
for(const includeFuture of [false,true])for(const ensemble of ['free','full-cast']){
 const name=(includeFuture?'all-catalogue':'released-only')+'-'+ensemble;
 const {genome,resources,provenance}=makeCastGenome(source,policy,{includeFuture,ensemble});
 const independent=castFrameBounds(resources),cert=verifyConstruction(genome);
 if(cert.status!=='construction-verified'||cert.checksumBits!==32||cert.sizes.some((r,i)=>r.maxWords!==independent[i].maxWords))throw Error('Cast exact construction mismatch '+JSON.stringify(cert));
 const validateStory=castValidator(resources,source,{ensemble}),validation=validateCandidate(genome,{fixtures,validateStory});
 if(validation.status!=='tested')throw Error('Cast recovery failed '+JSON.stringify(validation));
 const c=compileGenome(genome),texts=holdout.map(x=>c.run('encode',[x]).value.value);
 const stats=texts.map(t=>{
  if(!validateStory(t))throw Error('Cast structure failed');
  const d=castDiagnostics(t,source);
  if(ensemble==='full-cast'&&!d.allCast)throw Error('Cast coverage guarantee failed');
  return d;
 });
 const mean=k=>stats.reduce((s,r)=>s+r[k],0)/stats.length;
 atomicWriteJSON(join(out,name+'.genome.json'),genome);
 atomicWriteJSON(join(out,name+'.archive.json'),packGenome(genome));
 atomicWriteJSON(join(out,name+'.motif-evidence.json'),provenance);
 variants.push({name,id:c.id,includeFuture,ensemble,selectedSongs:provenance.selectedSongs,lyricDerivedSongs:provenance.lyricDerivedSongs,
  futureSongs:provenance.futureSongs,usedMotifs:provenance.motifEvidence.length,independentBounds:independent,
  certificate:cert,validation,heldOut:{stories:stats.length,meanWords:mean('words'),meanScenes:mean('scenes'),
   meanDistinctCast:mean('distinctCast'),allCastStories:stats.filter(s=>s.allCast).length},example:texts[0]});
 genomes.set(name,c);
}
// Blinded provenance (not length), matched public inputs. Reviewers rate
// imagery, coherence, character identity and perceived recall separately.
// No scores are supplied, no automatic selection/promotion.
const control=compileGenome(read(join(prior,'quirky-themed.genome.json'))),chosen=genomes.get('all-catalogue-full-cast'),tasks=[],key=[];
for(const [i,x] of holdout.entries()){
 const a=control.run('encode',[x]).value.value,b=chosen.run('encode',[x]).value.value;
 const id=createHash('sha256').update('BFL-cast-review-v0:'+i+':'+a+':'+b).digest('hex').slice(0,24),swap=parseInt(id[0],16)%2===1;
 tasks.push({id,left:swap?b:a,right:swap?a:b,ratings:{left:null,right:null},preference:null,comment:''});
 key.push({id,left:swap?'cast':'themed',right:swap?'themed':'cast'});
}
atomicWriteJSON(join(out,'cast-review-key.json'),{schema:'BFL-cast-review-key/0',rows:key});
atomicWriteJSON(join(out,'cast-review.json'),{schema:'BFL-cast-review/0',instructions:'Rate imagery, coherence, character distinctiveness and perceived memorability from 0 to 4 for each text. Choose a preferred text, tie or abstain. Provenance is hidden but length is visible; these are not delayed recall tests.',rows:tasks});
const report={schema:'BFL-cast-music-benchmark/0',provenance:{sourceSha256:sha(sourcePath),policySha256:sha(policyPath),priorReportSha256:sha(join(prior,'report.json')),
 snapshotDate:source.snapshotDate,coverage:source.coverage,validationSeed:0x43415354,heldOutSeed:0x4d555349},controls,variants,
 warning:'Exploratory cast-only grammar, not a replacement flagship. Whole-name tokens counted, no hidden metadata, no human ratings or security qualification. Source motifs are selected lexical adaptations, not full lyric ingestion.'};
atomicWriteJSON(join(out,'report.json'),report);console.log(JSON.stringify(report,null,2));
