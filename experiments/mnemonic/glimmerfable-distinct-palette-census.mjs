// Exact capacity comparison under conservative lexical conflict filters.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {compileGenome} from './functional-genome.mjs';
import {pairGraph} from './glimmerfable-parity-delimited-tails.mjs';
import {validateLexicon,tokenSet} from './glimmerfable-grounded-density.mjs';
import {validateActionAnchors,expandAnchors} from './glimmerfable-action-grounded-tails.mjs';
import {frequencyScores,EVIDENCE_SHA} from './glimmerfable-frequency-floor.mjs';
import {syllableScores} from './glimmerfable-syllable-budget.mjs';
import {BASE_ID} from './checksum-width-ablation.mjs';
import {projectedMass,capacityRows} from './glimmerfable-broad-tail-census.mjs';
import {requirements} from './glimmerfable-short-opening-census.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const [frozenPath,lexPath,anchorPath,evidencePath,manifestPath,palettePath,out]=process.argv.slice(2);assert.ok(out);
const raw=readFileSync(frozenPath),frozen=JSON.parse(raw),graph=frozen.resources.sentences[0].graph;assert.equal(compileGenome(frozen).id,BASE_ID);
const lex=JSON.parse(readFileSync(lexPath)),pack=JSON.parse(readFileSync(anchorPath));validateLexicon(lex,graph);validateActionAnchors(pack,graph);assert.equal(pack.baseSha256,sha(raw));
const evRaw=readFileSync(evidencePath),ev=JSON.parse(evRaw);assert.equal(sha(evRaw),EVIDENCE_SHA);
const mRaw=readFileSync(manifestPath),m=JSON.parse(mRaw),dRaw=readFileSync(palettePath),d=JSON.parse(dRaw);
assert.equal(m.schema,'BFL-broad-tail-census/1');assert.equal(d.schema,'BFL-distinct-palette/1');assert.equal(d.manifestSha256,sha(mRaw));assert.equal(d.frozenSha256,sha(raw));assert.equal(d.evidenceSha256,EVIDENCE_SHA);
assert.equal(m.groups.length,24);assert.ok(d.newGroups.length>0&&d.newGroups.length<=4);
const full=pairGraph(graph),anchors=expandAnchors(tokenSet(lex,255),pack,'troponym'),scores=frequencyScores(ev),syllables=syllableScores(ev);
const rows=[],opening=[10272n,6491904n];
for(const a of [{mode:'unfiltered',allowed:null,rejected:{}},...d.arms]){
 const allowed=a.allowed&&new Set(a.allowed);
 if(allowed){
  assert.equal(allowed.size,a.allowed.length);assert.equal(allowed.size+Object.keys(a.rejected).length,d.inputWords);
  for(const [w,entry] of Object.entries(a.rejected)){assert.ok(!allowed.has(w));assert.ok(entry.with===null||allowed.has(entry.with));}
 }
 const s=allowed?new Map([...scores].filter(([w])=>allowed.has(w))):scores;
 const removedByReason={};
 for(const entry of Object.values(a.rejected))removedByReason[entry.reason]=(removedByReason[entry.reason]??0)+1;
 for(const [cap,floor] of [[6,250],[5,253]]){
  let previous=0n;
  for(let i=0;i<=d.newGroups.length;i++){
   const groups=[...m.groups,...d.newGroups.slice(0,i)];
   const u=projectedMass(full,groups,anchors,s,syllables,cap,floor,{maxGroups:32});
   if(a.mode==='unfiltered'&&i===0&&cap===6)assert.equal(String(u.F),'113372083');
   assert.ok(u.F>=previous);
   const r=capacityRows(u,opening),modes=r.modes.map(mode=>{
    const q=requirements(BigInt(mode.capacity21),BigInt(mode.capacity22),opening[0],16);
    return {...mode,conditionalRequiredCues:String(q.cues),conditionalRequiredCaptions:String(q.captions)};
   });
   rows.push({policy:a.mode,cap,floor,addedGroups:i,lastGroup:i?groups.at(-1).id:null,incrementalPairs:String(u.F-previous),selectedVocabulary:allowed?.size??null,removedByReason,...r,modes});
   previous=u.F;
  }
 }
}
const report={schema:'BFL-glimmerfable-distinct-palette-census/1',paletteSha256:sha(dRaw),manifestSha256:sha(mRaw),rows,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Global tail conflict filters only; frozen openings unchanged for arithmetic control, not conflict-cleared. Frame labels are syntactic hypotheses. No compiler fit, contextual semantic validation or shorter codec qualification claimed.'};
writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report,null,2));
