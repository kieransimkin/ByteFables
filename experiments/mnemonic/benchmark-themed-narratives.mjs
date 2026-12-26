// Optional themed Quirky variant; both prior flagships remain frozen.
// Synthetic/public fixtures only.
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome,syntheticFixtures,validateCandidate} from './functional-genome.mjs';
import {makeThemedSubsetSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {qualifyLanguage,candidateStoryValidator} from './grammar-language-policy.mjs';
import {scoreGenomeQuality} from './quality-fitness.mjs';
import {packGenome} from './genome-archive.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {STYLE_OBJECTIVES,weightedQuality} from './style-tailoring.mjs';
import {createFixedWordLayout,storyStructure} from './structured-layout.mjs';
import {actorOrdering,fieldOrder,thematicDiagnostics} from './themed-order.mjs';
const [out,prior,ensemblePath,compoundPath,compoundEv,scenePath,sceneEv,themesPath]=process.argv.slice(2);
if(!sceneEv)throw Error('Usage: benchmark-themed-narratives.mjs OUT PRIOR ENSEMBLE COMPOUND_PACK EVIDENCE SCENE_PACK EVIDENCE');
const read=p=>JSON.parse(readFileSync(p,'utf8')),hash=s=>createHash('sha256').update(s).digest('hex'),sha=p=>hash(readFileSync(p));
const old=read(join(prior,'report.json')),ensemble=read(ensemblePath);
if(old.schema!=='BFL-mixed-width-flagships/0'||ensemble.schema!=='BFL-specialist-ensemble/0'||old.provenance.ensembleSha256!==sha(ensemblePath))throw Error('Prior research mismatch');
const inputs=[[compoundPath,compoundEv],[scenePath,sceneEv]].map(([p,e])=>({pack:read(p),evidence:read(e),packSha256:sha(p),evidenceSha256:sha(e)}));
for(const x of inputs)if(JSON.stringify(x.pack.provenance)!==JSON.stringify(x.evidence.provenance))throw Error('Pack/evidence mismatch');
const fixed=new Set(syntheticFixtures(0)),sample=(n,seed)=>syntheticFixtures(n,seed).filter(x=>!fixed.has(x));
const seeds=themesPath?{selection:0x46494e53,holdout:0x46494e48,validation:0x46494e56}:{selection:0x54484d53,holdout:0x54484d48,validation:0x54484d56};
const primary=xs=>xs.filter(x=>x.length===64),selection=primary(sample(24,seeds.selection)),holdout=primary(sample(48,seeds.holdout)),validation=syntheticFixtures(4,seeds.validation);
mkdirSync(out,{recursive:true});
function source(id,i){
 const priorRow=old.reports.find(r=>r.track.id===id),g=read(join(prior,id+'.genome.json')),c=compileGenome(g),input=inputs[i];
 if(c.id!==priorRow.selected.id||priorRow.packSha256!==input.packSha256||priorRow.evidenceSha256!==input.evidenceSha256)throw Error('Source digest mismatch');
 const ref={...input.pack,profiles:input.pack.profiles.filter(p=>p.id===g.resources.sentences[0].id)};
 if(ref.profiles.length!==1||qualifyLanguage(g,'valency',ref).status!=='reference-qualified')throw Error('Reference mismatch');
 return {priorRow,g,c,ref,input};
}
function validate(g,ref){
 const cert=verifyConstruction(g);
 if(cert.status!=='construction-verified'||cert.checksumBits!==32||qualifyLanguage(g,'valency',ref).status!=='reference-qualified')throw Error('Unqualified construction '+JSON.stringify(cert));
 const v=validateCandidate(g,{fixtures:validation,validateStory:candidateStoryValidator(g,ref,'valency')});
 if(v.status!=='tested')throw Error('Recovery failed '+JSON.stringify(v));
 return {certificate:cert,tests:v.tests,mutations:v.mutations,mutationAccepts:v.mutationAccepts};
}
const compact=source('compact',0),compactValidation=validate(compact.g,compact.ref),layout=createFixedWordLayout(compact.g);
for(const x of validation){const t=compact.c.run('encode',[x]).value.value;if(layout.decode(layout.wordsOnly(t)).value!==x)throw Error('Compact layout changed');}
atomicWriteJSON(join(out,'compact.genome.json'),compact.g);atomicWriteJSON(join(out,'compact.archive.json'),packGenome(compact.g));
const quirky=source('quirky',1),coarse=actorOrdering(quirky.ref.profiles[0]),track=quirky.priorRow.track,model={...ensemble.surfaceModel,lexicalEvidence:quirky.input.evidence};
let ordering=coarse,themes=null;
if(themesPath){
 themes=read(themesPath);
 if(themes.schema!=='BFL-fine-actor-themes/0'||themes.profile!==quirky.ref.profiles[0].id||themes.provenance.packSha256!==quirky.input.packSha256||themes.provenance.priorReportSha256!==sha(join(prior,'report.json')))throw Error('Fine theme provenance mismatch');
 const valid=new Set(quirky.ref.profiles[0].groups.flatMap(g=>[...g.actors,...(g.singular?.actors??[])]));
 if(Object.keys(themes.keys).some(w=>!valid.has(w))||new Set(Object.values(themes.keys)).size<2)throw Error('Invalid fine theme keys');
 ordering={selectors:coarse.selectors,keys:Object.entries(themes.keys).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([w,k])=>w+'\t'+k).join('\n')};
}
const fields=fieldOrder(ordering.selectors,ordering.keys);
const cap=56,candidates=[],genomes=new Map();
const proposals=[{name:'baseline',g:quirky.g},{name:'alphabetical-control',g:makeThemedSubsetSeed({source:quirky.g,ordering:{selectors:'',keys:''}})},
 ...['suffix','prefix'].map(placement=>({name:'actor-'+placement,g:makeThemedSubsetSeed({source:quirky.g,ordering,placement})}))];
if(themesPath)proposals.push({name:'coarse-control',g:makeThemedSubsetSeed({source:quirky.g,ordering:coarse,placement:'prefix'})});
function clauses(t){return t.slice(0,-1).split('. ');}
function aggregate(rows){
 const counts={scenes:0,known:0,adjacent:0,knownEdges:0,sameGroup:0,sameActor:0,multiThemeStories:0};
 for(const r of rows)for(const k of Object.keys(counts))counts[k]+=r[k];
 return {...counts,coverage:counts.known/counts.scenes,groupAdjacency:counts.knownEdges?counts.sameGroup/counts.knownEdges:0,actorAdjacency:counts.knownEdges?counts.sameActor/counts.knownEdges:0};
}
function diagnostics(c,fixtures){
 const actual=[],shuffled=[],alphabetical=[];let words=0;
 for(const x of fixtures){
  const t=c.run('encode',[x]).value.value,ss=clauses(t);words+=storyStructure(t).words;
  const multiThemeStories=Number(new Set(ss.map(fields.fields).filter(x=>x.known).map(x=>x.group)).size>1);
  actual.push({...thematicDiagnostics(ss,ordering),multiThemeStories});
  // Same scene set, deterministic unrelated order: diagnostic only,
  // not a valid encoding or an alternative codebook.
  shuffled.push({...thematicDiagnostics([...ss].sort((a,b)=>hash('shuffle:'+x+':'+a).localeCompare(hash('shuffle:'+x+':'+b))),ordering),multiThemeStories});
  alphabetical.push({...thematicDiagnostics([...ss].sort(),ordering),multiThemeStories});
 }
 return {actual:aggregate(actual),sameSetShuffled:aggregate(shuffled),sameSetAlphabetical:aggregate(alphabetical),meanWords:words/fixtures.length};
}
for(const {name,g} of proposals){
 if(canonicalJSON(g.resources.sentences)!==canonicalJSON(quirky.g.resources.sentences))throw Error('Changed scene lexicon');
 const validationResult=validate(g,quirky.ref),certificate=validationResult.certificate,c=compileGenome(g);
 const maxWords32=certificate.sizes[0].maxWords;if(maxWords32>cap)throw Error('Exploratory cap exceeded');
 for(const x of validation){
  const t=c.run('encode',[x]).value.value,ss=clauses(t);
  if(storyStructure(t).duplicateClauseFraction!==0)throw Error('Repeated scene');
  if(name.startsWith('actor-')){
   if(fields.order(ss).join('. ')+'.'!==t)throw Error('Thematic order mismatch');
   const swap=[ss[1],ss[0],...ss.slice(2)].join('. ')+'.';
   if(c.run('decode',[swap]).value.tag!=='none')throw Error('Noncanonical order accepted');
  }
 }
 const q=scoreGenomeQuality(g,model,selection,STYLE_OBJECTIVES).objectiveValues;
 candidates.push({name,id:c.id,maxWords32,validation:validationResult,selection:q,selectionScore:weightedQuality(q,track),selectionAdjacency:diagnostics(c,selection)});
 genomes.set(c.id,g);
}
// Select a themed experimental alternative by adjacency first, then proxy
// quality. Baseline remains available irrespective of the new result.
const gain=r=>r.selectionAdjacency.actual.groupAdjacency-r.selectionAdjacency.sameSetShuffled.groupAdjacency;
const selected=candidates.filter(c=>c.name.startsWith('actor-')).sort((a,b)=>gain(b)-gain(a)||b.selectionScore-a.selectionScore||a.id.localeCompare(b.id))[0];
const measured=candidates.map(r=>{
 const g=genomes.get(r.id),c=compileGenome(g),q=scoreGenomeQuality(g,model,holdout,STYLE_OBJECTIVES).objectiveValues;
 return {...r,heldOut:q,heldOutScore:weightedQuality(q,track),heldOutAdjacency:diagnostics(c,holdout),examples:holdout.slice(0,2).map(x=>c.run('encode',[x]).value.value)};
});
const g=genomes.get(selected.id);atomicWriteJSON(join(out,'quirky.genome.json'),quirky.g);atomicWriteJSON(join(out,'quirky.archive.json'),packGenome(quirky.g));
atomicWriteJSON(join(out,'quirky-themed.genome.json'),g);atomicWriteJSON(join(out,'quirky-themed.archive.json'),packGenome(g));
const report={schema:themesPath?'BFL-themed-narratives/1':'BFL-themed-narratives/0',provenance:{previousReportSha256:sha(join(prior,'report.json')),ensembleSha256:sha(ensemblePath),packSha256:quirky.input.packSha256,evidenceSha256:quirky.input.evidenceSha256,themesSha256:themesPath?sha(themesPath):null,selectionSeed:seeds.selection,holdoutSeed:seeds.holdout,validationSeed:seeds.validation},compact:{id:compact.c.id,unchanged:true,wordOnlyCases:validation.length,validation:compactValidation},quirky:{baselineId:quirky.c.id,exploratoryCap:cap,themeCounts:themes?.counts??null,candidates:measured,themedAlternative:measured.find(r=>r.id===selected.id)},warning:'Actor category grouping is a deterministic topic adjacency diagnostic, not causal narrative coherence or human recall. Same-set shuffles are diagnostics only. 54-word themed alternative does not replace 48-word baseline. No human or security qualification.'};
atomicWriteJSON(join(out,'report.json'),report);
console.log(JSON.stringify(report,null,2));
