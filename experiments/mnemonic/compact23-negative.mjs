// Check independently constructed negative vectors with the existing VM.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {compileGenome,SIZES} from './functional-genome.mjs';
import {createMixedWordLayout} from './mixed-word-layout.mjs';
const id='b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117';
const [genomePath,vectorsPath,out]=process.argv.slice(2);
if(!out)throw Error('Usage: compact23-negative.mjs GENOME VECTORS OUT');
const g=JSON.parse(readFileSync(genomePath,'utf8')),c=compileGenome(g),layout=createMixedWordLayout(g);
const raw=readFileSync(vectorsPath),v=JSON.parse(raw);
assert.equal(c.id,id);assert.equal(v.id,id);assert.equal(v.schema,'BFL-compact23-negative/1');
const kinds=['bad-checksum-in-image','off-image-rank','repeated-clause','lowercase-canonical','double-space','missing-final-period','unknown-root'];
const counts={},flatCounts={unique:0,ambiguous:0,invalid:0,accepted:0};
for(const row of v.rows){
 assert.ok(SIZES.includes(row.size)&&kinds.includes(row.kind));
 assert.equal(c.run('decode',[row.text]).value.tag,'none',JSON.stringify(row));
 const r=layout.inspect(row.flat);
 assert.equal(r.status,row.flatStatus,JSON.stringify(row));
 flatCounts[r.status]++;
 const d=layout.decode(row.flat);
 if(row.flatPayload===null)assert.equal(d.tag,'none',JSON.stringify(row));
 else{assert.deepEqual(d,{tag:'some',value:row.flatPayload});flatCounts.accepted++;}
 const key=row.size+':'+row.kind;counts[key]=(counts[key]??0)+1;
}
for(const size of SIZES){
 const cap=v.capacities[size],T=1n<<BigInt(8*(size+4));
 assert.equal(BigInt(cap.frameSpace),T);
 assert.equal(BigInt(cap.validCodewords),1n<<BigInt(8*size));
 assert.equal(BigInt(cap.offImageRanks),BigInt(cap.rankSpace)-T);
 for(const k of kinds){
  const n=k==='off-image-rank'?(BigInt(cap.offImageRanks)>0n?64:0):k==='bad-checksum-in-image'?64:16;
  assert.equal(counts[size+':'+k]??0,n);
 }
}
assert.equal(v.alternatePayloadWitnesses.length,4);
assert.deepEqual(v.alternatePayloadWitnesses.map(r=>r.size).sort((a,b)=>a-b),SIZES);
for(const r of v.alternatePayloadWitnesses){
 assert.notEqual(r.original,r.alternate);
 assert.deepEqual(c.run('encode',[r.alternate]).value,{tag:'some',value:r.text});
 assert.deepEqual(c.run('decode',[r.text]).value,{tag:'some',value:r.alternate});
}
const report={schema:'BFL-compact23-negative-result/1',status:'passed',id,counts,strictRejected:v.rows.length,flatCounts,
 alternatePayloadWitnesses:4,capacities:v.capacities,vectorsSha256:createHash('sha256').update(raw).digest('hex'),
 caveat:'Structured negative fixtures and independent parser agreement only. Unkeyed checksums do not authenticate payloads. Not an external security audit.'};
writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
