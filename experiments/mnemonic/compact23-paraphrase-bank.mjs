// Public synthetic model-evaluation inputs only. No caller-supplied entropy.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadCodecs} from './compact23-recall.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const words=s=>s.toLowerCase().match(/[a-z]+/g)??[];
const norm=s=>words(s).join(' ');
const labels=['compact23','control24'];
const widths={compact23:23,control24:24};
export function buildParaphraseBank(codecs){
 const groups=[],seen=new Set(),sampling={};
 for(const [split,n] of [['screen',8],['holdout',24]]){
  let accepted=0,attempts=0;
  for(let i=0;i<256&&accepted<n;i++){
   attempts++;
   const payload=hash('BFL-paraphrase-public-fixture/1:'+split+':'+i);
   const stories=labels.map(codec=>{
    const text=codecs[codec].encode(payload),back=codecs[codec].decode(text);
    assert.equal(back.tag,'some');assert.equal(back.value,payload);
    assert.equal(words(text).length,widths[codec]);
    const clauses=text.split('.').map(s=>s.trim()).filter(Boolean);
    assert.ok(clauses.length>1);
    const index=Number.parseInt(hash('BFL-paraphrase-clause/1:'+split+':'+i+':'+codec).slice(0,8),16)%clauses.length;
    return {codec,story:text,clause:clauses[index]+'.',clauseIndex:index};
   });
   // Reject duplicate normalized source strings across both splits and codecs.
   const keys=stories.flatMap(s=>[norm(s.story),norm(s.clause)]);
   if(new Set(keys).size!==keys.length||keys.some(k=>seen.has(k)))continue;
   keys.forEach(k=>seen.add(k));
   groups.push({groupId:hash('BFL-paraphrase-group/1:'+split+':'+i).slice(0,24),split,fixtureIndex:i,stories});
   accepted++;
  }
  assert.equal(accepted,n,'Insufficient unique public fixtures');
  sampling[split]={accepted,attempts,duplicatesRejected:attempts-accepted};
 }
 return {schema:'BFL-paraphrase-bank/1',sourceRun:51981473040,sourceGenomes:{compact23:'b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117',control24:'d8aea10c8e67c51ca2d93856163b9d1270f8feb7618b03d13b8765cd726d8881'},sampling,groups,
  warning:'Public deterministic synthetic stimuli. Not a human study, independently authored holdout, or gold paraphrase labels.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const input=process.argv[2];assert.ok(input,'Supply frozen artifact directory');
 const bank=buildParaphraseBank(loadCodecs(input));
 bank.sourceFileSha256=Object.fromEntries(['minimized-mixed.genome.json','baseline.genome.json','report.json'].map(f=>[f,createHash('sha256').update(readFileSync(join(input,f))).digest('hex')]));
 console.log(JSON.stringify(bank,null,2));
}
