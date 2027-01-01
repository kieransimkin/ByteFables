// Cheap necessary-capacity diagnostics, before expensive grammar qualification.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {vocabularyBound} from './glimmerfable-described-commands.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export function readiness(doc){
 assert.equal(doc.schema,'BFL-distinct-palette/1');
 assert.equal(doc.sensePolicy,'all-attested');
 assert.ok(Number.isSafeInteger(doc.inputWords)&&doc.inputWords>=0);
 assert.ok(Array.isArray(doc.arms)&&doc.arms.length===2);
 assert.deepEqual(doc.arms.map(a=>a.mode).sort(),['exact','near-phone']);
 return doc.arms.map(a=>{
  const allowed=new Set(a.allowed);
  assert.equal(allowed.size,a.allowed.length);
  assert.equal(allowed.size+Object.keys(a.rejected).length,doc.inputWords);
  const reasons={};
  for(const [w,r] of Object.entries(a.rejected)){
   assert.ok(!allowed.has(w));
   assert.ok(r.with===null||allowed.has(r.with));
   reasons[r.reason]=(reasons[r.reason]??0)+1;
  }
  const bounds=[vocabularyBound(allowed.size,16,256,21),vocabularyBound(allowed.size,16,264,22)];
  return {policy:a.mode,words:allowed.size,reasons,bounds,connectives:['then','before','while'].filter(w=>allowed.has(w)),openingSlots:a.openingSlotCoverage??null,portfolio:a.portfolio??null,aliasEvidence:a.aliasEvidence??null};
 });
}
function main(){
 const [out,...paths]=process.argv.slice(2);
 assert.ok(out&&paths.length===3);
 const palettes=paths.map(path=>{
  const bytes=readFileSync(path),doc=JSON.parse(bytes);
  return {path,sha256:sha(bytes),strategy:doc.strategy,sceneMarkerPolicy:doc.sceneMarkerPolicy??null,aliasPronunciationEvidence:doc.aliasPronunciationEvidence??null,arms:readiness(doc)};
 });
 const report={schema:'BFL-glimmerfable-palette-readiness/1',palettes,limitations:'Necessary alphabet bounds only. No grammar, checksum recovery, cast coverage or memorability qualification. A passing bound is not a sufficient capacity result.'};
 writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(report,null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
