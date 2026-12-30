// Reuse the frozen illustrative quality heads on exactly recovered native stories.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {exportStories} from './export-native-statistical-stories.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';

export const LABELS_SHA='80a1fc51b252c3ff3ee3f104ab44418d3e1d4d3a2b76f92f2126dc8851daadd2';
const hash=x=>createHash('sha256').update(x).digest('hex');

export function enrichQuality(native, model){
 const quality=native.rows.map(row=>{
  const score=scoreStory(model,row.story);
  // Replay the existing coherence head before adding the other frozen heads.
  assert.ok(Math.abs(score.coherent-row.proxies.coherent)<=1e-12,'Coherence replay mismatch');
  const heads=Object.fromEntries(['absurd','diligent','coherent'].map(k=>[k,score[k]]));
  assert.ok(Object.values(heads).every(x=>Number.isFinite(x)&&x>=0&&x<=1));
  return {id:row.id,panel:row.panel,width:row.width,index:row.index,
          storySha256:row.storySha256,heads};
 });
 return {schema:'BFL-glimmerfable-native-quality-input/1',labelsSha256:LABELS_SHA,
         native,quality,labelsAreIllustrative:true};
}

export function prepare(source,transfer){
 const bytes=readFileSync(new URL('./quality-labels-v0.json',import.meta.url));
 assert.equal(hash(bytes),LABELS_SHA,'Quality label commitment');
 const {model}=trainQuality(JSON.parse(bytes));
 return enrichQuality(exportStories(source,transfer),model);
}

if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith('/'+process.argv[1].split(/[\\/]/).at(-1))){
 const [source,transfer,out]=process.argv.slice(2);
 assert.ok(source&&transfer&&out,'Usage: export-native-quality-heads.mjs SOURCE TRANSFER OUT');
 writeFileSync(out,JSON.stringify(prepare(source,transfer),null,2)+'\n',{flag:'wx'});
}
