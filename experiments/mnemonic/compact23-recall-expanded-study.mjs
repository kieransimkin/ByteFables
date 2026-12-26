// Prepare and score balanced incomplete-block Compact23 recall packets.
// The original four-story command remains frozen; this is a separate expanded-design entry point.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {buildExpandedStudy,loadCodecs,packets,summarize} from './compact23-recall.mjs';

const read=p=>JSON.parse(readFileSync(p,'utf8'));

function main(){
 const [mode,input,output,...rest]=process.argv.slice(2);
 if(!mode||!input||!output||!['prepare','score'].includes(mode))
  throw Error('Usage: compact23-recall-expanded-study.mjs prepare FROZEN_INPUT OUT_DIR COHORTS ITEM_COUNT ITEMS_PER_PARTICIPANT | score FROZEN_INPUT SUMMARY_OUT STUDY_KEY.json RECALL.json...');
 const codecs=loadCodecs(input);
 if(mode==='prepare'){
  assert.equal(rest.length,3,'prepare requires cohorts, itemCount and itemsPerParticipant');
  const [cohorts,itemCount,itemsPerParticipant]=rest.map(Number);
  const key=buildExpandedStudy(codecs,cohorts,{itemCount,itemsPerParticipant});
  mkdirSync(join(output,'researcher-only'),{recursive:true});
  mkdirSync(join(output,'packets'),{recursive:true});
  atomicWriteJSON(join(output,'researcher-only','study-key.json'),key);
  for(const slot of key.slots){
   const packet=packets(slot),directory=join(output,'packets',slot.slot);
   mkdirSync(directory,{recursive:true});
   atomicWriteJSON(join(directory,'learning.json'),packet.learning);
   atomicWriteJSON(join(directory,'recall.json'),packet.recall);
  }
  console.log(JSON.stringify({slots:key.slots.length,cohorts:key.cohorts,design:key.design}));
 }else{
  const [keyPath,...recallPaths]=rest;
  assert.ok(keyPath&&recallPaths.length>0,'score requires a study key and at least one recall packet');
  const key=read(keyPath),files=recallPaths.map(read);
  atomicWriteJSON(output,summarize(key,files,codecs));
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
