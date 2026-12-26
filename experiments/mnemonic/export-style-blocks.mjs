// Sample actual disjoint language blocks, independent of payloads.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGenome} from './functional-genome.mjs';
import {predictQuality} from './quality-model.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreLexicalStory} from './lexical-fitness.mjs';
import {weightedQuality,validateTrack} from './style-tailoring.mjs';
import {pathBlocks,sampleBlock} from './style-blocks.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
const [prior,ensemblePath,compoundEv,sceneEv,out]=process.argv.slice(2);
if(!out)throw Error('Usage: export-style-blocks.mjs PRIOR ENSEMBLE COMPOUND_EVIDENCE SCENE_EVIDENCE OUT');
const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const prev=read(join(prior,'report.json')),ensemble=read(ensemblePath);
if(prev.schema!=='BFL-style-refinement/0'||prev.provenance.ensembleSha256!==sha(ensemblePath)||ensemble.schema!=='BFL-specialist-ensemble/0')throw Error('Prior research mismatch');
const tracks=[];
for(const id of ['compact','quirky']){
 const old=prev.reports.find(r=>r.track.id===id),track=validateTrack(old.track),g=read(join(prior,id+'.genome.json')),c=compileGenome(g),path=id==='compact'?compoundEv:sceneEv,table=validateLexicalEvidence(read(path));
 if(c.id!==old.selected.id||old.selected.evidenceSha256!==sha(path)||g.resources.sentences.length!==1)throw Error('Prior winner provenance mismatch');
 const graph=g.resources.sentences[0].graph,confusions=lexicalConfusions(table,g).confusable;
 const blocks=pathBlocks(graph,{lengths:id==='compact'?[2]:null});
 const rows=blocks.map(b=>{
  const samples=sampleBlock(graph,b,id+':'+c.id,6);
  const scores=samples.map(text=>weightedQuality({...predictQuality(ensemble.surfaceModel,text),...scoreLexicalStory(table,text,confusions)},track));
  return {...b,samples,surface:scores.reduce((a,b)=>a+b,0)/scores.length};
 });
 tracks.push({track,genomeSha256:c.id,evidenceSha256:sha(path),blocks:rows});
}
const data={schema:'BFL-style-blocks/0',provenance:{previousReportSha256:sha(join(prior,'report.json')),ensembleSha256:sha(ensemblePath),sampleMethod:'six distinct SHA-256 rejection ranks per rectangular block'},tracks};
atomicWriteJSON(out,data);
console.log(JSON.stringify({schema:data.schema,tracks:tracks.map(t=>({id:t.track.id,blocks:t.blocks.length,samples:t.blocks.reduce((n,b)=>n+b.samples.length,0)}))},null,2));
