// Generate independent-implementation interoperability fixtures from the BFL VM.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {compileGenome,SIZES} from './functional-genome.mjs';
import {createMixedWordLayout} from './mixed-word-layout.mjs';
const id='b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117';
const [genomePath,out]=process.argv.slice(2);
if(!out)throw Error('Usage: compact23-interoperability.mjs GENOME OUT');
const g=JSON.parse(readFileSync(genomePath,'utf8')),c=compileGenome(g),layout=createMixedWordLayout(g);
assert.equal(c.id,id);
const vectors=[];
for(const size of SIZES){
 const boundary=['00','ff','aa','55'].map(b=>b.repeat(size));
 const samples=Array.from({length:256},(_,i)=>Buffer.concat(Array.from({length:Math.ceil(size/32)},(_,j)=>createHash('sha256').update('BFL-compact23-independent/1:'+size+':'+i+':'+j).digest())).subarray(0,size).toString('hex'));
 for(const payload of [...boundary,...samples]){
  const r=c.run('encode',[payload]).value;assert.equal(r.tag,'some');
  assert.deepEqual(c.run('decode',[r.value]).value,{tag:'some',value:payload});
  const flat=r.value.toLowerCase().replaceAll('.',''),segmentation=layout.inspect(flat).status;
  assert.ok(['unique','ambiguous'].includes(segmentation));
  vectors.push({size,payload,text:r.value,segmentation});
 }
}
writeFileSync(out,JSON.stringify({id,vectors},null,2)+'\n');
