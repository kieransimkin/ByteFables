// Frozen controls and authored named casts; public synthetic data only.
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome,syntheticFixtures,validateCandidate} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {makeNamedCastSeed,namedCastValidator,namedCastDiagnostics,exactNamedReference,displayNamedCast,restoreNamedCast} from './named-cast.mjs';
import {makeCrewSeed,crewValidator,crewDisplay,crewRestore,crewDiagnostics,exactCrewReference} from './crew-cast.mjs';
import {createFixedWordLayout,storyStructure} from './structured-layout.mjs';
import {actorCapacities} from './recurring-cast.mjs';
import {packGenome} from './genome-archive.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {castFrontiers} from './cast-frontiers.mjs';
import {musicPolicy} from './music-motifs.mjs';
const [out,prior,policyPath,rosterPath,scenePath,musicPath]=process.argv.slice(2);
if(!scenePath)throw Error('Usage: benchmark-named-cast.mjs OUT PRIOR POLICY ROSTER SCENE_PACK [MUSIC_CORPUS]');
const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const old=read(join(prior,'report.json')),basePolicy=read(policyPath),roster=read(rosterPath),pack=read(scenePath);
if(old.schema!=='BFL-themed-narratives/1'||old.provenance.packSha256!==sha(scenePath))throw Error('Prior research mismatch');
mkdirSync(out,{recursive:true});
const music=musicPath?musicPolicy(basePolicy,read(musicPath)):null,policy=music?.policy??basePolicy;
if(music){atomicWriteJSON(join(out,'music-policy.json'),policy);atomicWriteJSON(join(out,'music-motif-audit.json'),music.audit);}
const fixtures=syntheticFixtures(4,0x43415356),fixed=new Set(syntheticFixtures(0)),allHoldout=syntheticFixtures(48,0x43415348).filter(x=>!fixed.has(x));
const baselines=[];
function save(name,g){atomicWriteJSON(join(out,name+'.genome.json'),g);atomicWriteJSON(join(out,name+'.archive.json'),packGenome(g));}
for(const [name,id] of [['compact',old.compact.id],['quirky',old.quirky.baselineId],['quirky-themed',old.quirky.themedAlternative.id]]){
 const g=read(join(prior,name+'.genome.json')),c=compileGenome(g),cert=verifyConstruction(g);
 if(c.id!==id||cert.status!=='construction-verified'||cert.checksumBits!==32)throw Error('Frozen model mismatch '+name);
 const v=validateCandidate(g,{fixtures});
 if(v.status!=='tested')throw Error('Frozen model recovery failed '+JSON.stringify(v));
 if(name==='compact'){
  const l=createFixedWordLayout(g);for(const x of fixtures){const t=c.run('encode',[x]).value.value;if(l.decode(l.wordsOnly(t)).value!==x)throw Error('Compact layout changed');}
 }
 save(name,g);baselines.push({name,id,bounds:cert.sizes.map(s=>s.maxWords),validation:v});
}
const source=read(join(prior,'quirky.genome.json')),s=source.resources.sentences[0],profile=pack.profiles.find(p=>p.id===s.id);
if(!profile)throw Error('Missing frozen source profile');
const counts=actorCapacities(s.graph,profile);
const actorAudit={totalActorsWithBothWidths:counts.actors.length,totals:Object.fromEntries(Object.entries(counts.totals).map(([k,v])=>[k,v.toString()]))};
const candidates=[];
function evaluate(name,g,reference,validator,display,restore,diagnostics){
 const c=compileGenome(g),cert=verifyConstruction(g);
 if(cert.status!=='construction-verified'||cert.checksumBits!==32||!reference)throw Error('Cast certificate/reference failed '+JSON.stringify(cert));
 const v=validateCandidate(g,{fixtures,validateStory:validator});
 if(v.status!=='tested')throw Error('Cast recovery failed '+JSON.stringify(v));
 const allRows=allHoldout.map(x=>{
  const t=c.run('encode',[x]).value.value,d=display(t);
  if(restore(d)!==t)throw Error('Display spelling failed');
  const back=c.run('decode',[t]).value;
  if(back.tag!=='some'||back.value!==x||!validator(t))throw Error('Held-out recovery/reference failed');
  return {size:x.length/2,text:d,...diagnostics(t),words:storyStructure(t).words};
 });
 const rows=allRows.filter(r=>r.size===32);
 const bySize=Object.fromEntries(cert.sizes.map(s=>{
  const rs=allRows.filter(r=>r.size===s.size);
  if(rs.length!==48||rs.some(r=>r.words>s.maxWords))throw Error('Held-out coverage or certified bound failed');
  const mean=k=>rs.reduce((a,r)=>a+r[k],0)/rs.length;
  return [s.size,{stories:rs.length,minWords:Math.min(...rs.map(r=>r.words)),maxWords:Math.max(...rs.map(r=>r.words)),meanWords:mean('words'),meanScenes:mean('scenes'),meanDuplicateClauseFraction:mean('duplicateClauseFraction'),worstDuplicateClauseFraction:Math.max(...rs.map(r=>r.duplicateClauseFraction)),minimumMutualActions:Math.min(...rs.map(r=>r.mandatoryMutualActions??r.mandatoryCrossCharacterActions))}];
 }));
 save(name,g);
 const musicWords=new Set(music?.audit.objects??[]);
 candidates.push({name,id:c.id,certificate:cert,validation:v,holdoutBySize:bySize,holdout:{stories:rows.length,words:rows[0].words,meanScenes:rows.reduce((a,b)=>a+b.scenes,0)/rows.length,meanDuplicateClauseFraction:rows.reduce((a,b)=>a+b.duplicateClauseFraction,0)/rows.length,distinctActors:rows[0].distinctActors,minimumScenesPerCharacter:Math.min(...rows.map(r=>r.scenesPerCharacter??r.carlosScenes)),minimumMutualActions:Math.min(...rows.map(r=>r.mandatoryMutualActions??r.mandatoryCrossCharacterActions)),storiesWithMusicObject:rows.filter(r=>r.text.toLowerCase().match(/[a-z]+/g).some(w=>musicWords.has(w))).length,examples:rows.slice(0,2).map(r=>r.text)}});
}
const suffix=music?'-music':'';
for(const aliases of [true,false]){
 const g=makeNamedCastSeed(policy,{aliases});
 evaluate((aliases?'quirky-carlos-snail':'quirky-carlos-snail-full-names')+suffix,g,exactNamedReference(g,policy,{aliases}),namedCastValidator(policy,{aliases}),displayNamedCast,restoreNamedCast,t=>namedCastDiagnostics(t,policy,{aliases}));
}
for(const aliases of [true,false]){
 const options={aliases,compound:true},g=makeNamedCastSeed(policy,options);
 evaluate((aliases?'quirky-carlos-snail-compound':'quirky-carlos-snail-full-names-compound')+suffix,g,exactNamedReference(g,policy,options),namedCastValidator(policy,options),displayNamedCast,restoreNamedCast,t=>namedCastDiagnostics(t,policy,options));
}
for(const aliases of [true,false])for(const compound of [false,true]){
 const options={aliases,compound,reciprocalOpening:true},g=makeNamedCastSeed(policy,options);
 evaluate('quirky-carlos-snail-reciprocal-opening'+(aliases?'':'-full-names')+(compound?'-compound':'')+suffix,g,exactNamedReference(g,policy,options),namedCastValidator(policy,options),displayNamedCast,restoreNamedCast,t=>namedCastDiagnostics(t,policy,options));
}
for(const aliases of [true,false])for(const reciprocalOpening of [false,true]){
 const options={aliases,reciprocalOpening,sharedObjects:true},g=makeNamedCastSeed(policy,options);
 evaluate('quirky-carlos-snail-shared-objects'+(aliases?'':'-full-names')+(reciprocalOpening?'-reciprocal-opening':'')+suffix,g,exactNamedReference(g,policy,options),namedCastValidator(policy,options),displayNamedCast,restoreNamedCast,t=>namedCastDiagnostics(t,policy,options));
}
for(const aliases of [true,false])for(const sharedObjects of [false,true]){
 const options={aliases,reciprocalOpening:true,sharedObjects,compound:!sharedObjects,flexible:true},g=makeNamedCastSeed(policy,options);
 evaluate('quirky-carlos-snail-flexible-'+(sharedObjects?'objects':'actions')+(aliases?'':'-full-names')+suffix,g,exactNamedReference(g,policy,options),namedCastValidator(policy,options),displayNamedCast,restoreNamedCast,t=>namedCastDiagnostics(t,policy,options));
}
for(const aliases of [true,false])for(const compound of [false,true]){
 const options={aliases,reciprocalOpening:true,compound,flexible:compound,adaptiveOrder:true},g=makeNamedCastSeed(policy,options);
 evaluate('quirky-carlos-snail-adaptive-order'+(aliases?'':'-full-names')+(compound?'-flexible-actions':'')+suffix,g,exactNamedReference(g,policy,options),namedCastValidator(policy,options),displayNamedCast,restoreNamedCast,t=>namedCastDiagnostics(t,policy,options));
}
for(const aliases of [true,false])for(const compound of [false,true]){
 const options={aliases,reciprocalOpening:true,compound,flexible:compound,adaptiveOrder:true,balancedQuartets:true},g=makeNamedCastSeed(policy,options);
 evaluate('quirky-carlos-snail-balanced-quartets'+(aliases?'':'-full-names')+(compound?'-flexible-actions':'')+suffix,g,exactNamedReference(g,policy,options),namedCastValidator(policy,options),displayNamedCast,restoreNamedCast,t=>namedCastDiagnostics(t,policy,options));
}
for(const aliases of [true,false])for(const compound of [false,true]){
 const options={aliases,reciprocalOpening:true,compound,flexible:compound,adaptiveOrder:true,boundedImbalance:true},g=makeNamedCastSeed(policy,options);
 evaluate('quirky-carlos-snail-bounded-imbalance'+(aliases?'':'-full-names')+(compound?'-flexible-actions':'')+suffix,g,exactNamedReference(g,policy,options),namedCastValidator(policy,options),displayNamedCast,restoreNamedCast,t=>namedCastDiagnostics(t,policy,options));
}
for(const aliases of [true,false])for(const boundedImbalance of [false,true]){
 const options={aliases,reciprocalOpening:true,compound:true,flexible:true,adaptiveOrder:true,boundedImbalance,connectives:true},g=makeNamedCastSeed(policy,options);
 evaluate('quirky-carlos-snail-encoded-connectives'+(aliases?'':'-full-names')+(boundedImbalance?'-bounded':'')+suffix,g,exactNamedReference(g,policy,options),namedCastValidator(policy,options),displayNamedCast,restoreNamedCast,t=>namedCastDiagnostics(t,policy,options));
}
for(const aliases of [true,false])for(const boundedImbalance of [false,true]){
 const options={aliases,reciprocalOpening:true,compound:true,flexible:true,adaptiveOrder:true,boundedImbalance,connectives:true,tripleActions:true},g=makeNamedCastSeed(policy,options);
 evaluate('quirky-carlos-snail-triple-actions'+(aliases?'':'-full-names')+(boundedImbalance?'-bounded':'')+suffix,g,exactNamedReference(g,policy,options),namedCastValidator(policy,options),displayNamedCast,restoreNamedCast,t=>namedCastDiagnostics(t,policy,options));
}
const crewSeed=makeCrewSeed(roster,policy);
evaluate('quirky-bass-ben-crew'+suffix,crewSeed,exactCrewReference(crewSeed,roster,policy),crewValidator(roster,policy),t=>crewDisplay(roster,t),t=>crewRestore(roster,t),t=>crewDiagnostics(roster,policy,t));
const report={schema:'BFL-named-cast-research/0',provenance:{priorReportSha256:sha(join(prior,'report.json')),policySha256:sha(policyPath),rosterSha256:sha(rosterPath),scenePackSha256:sha(scenePath),musicCorpusSha256:musicPath?sha(musicPath):null,validationSeed:0x43415356,holdoutSeed:0x43415348},baselines,actorAudit,music:music?{objects:music.audit.objects.length,modifiers:music.audit.modifiers.length}:null,candidates,warning:'Authored cast and deterministic subject cycles are codebook structure, not encoded entropy. Repetition measured, not excluded. Music motifs are curated words, not whole lyrics or causal narrative. No automatic promotion or security qualification.'};
report.selection=castFrontiers(candidates);
atomicWriteJSON(join(out,'report.json'),report);
console.log(JSON.stringify(report,null,2));
