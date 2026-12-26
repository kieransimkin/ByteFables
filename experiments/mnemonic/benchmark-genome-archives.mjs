// Reproduce existing codebooks from frozen public pack artifacts and
// measure lossless archive transport, not a new mnemonic construction.
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
import {corpusFounders} from './corpus-source-packs.mjs';
import {compileGenome,syntheticFixtures} from './functional-genome.mjs';
import {makeBandSeed} from './prefix-bands.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {packGenome,unpackGenome,archiveStats} from './genome-archive.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
const [out,...files]=process.argv.slice(2);
if(!out||!files.length||files.length>4)throw Error('Usage: benchmark-genome-archives.mjs OUTPUT_DIR PACK [PACK...]');
mkdirSync(out,{recursive:true});
const records=[],seen=new Set(),fixtures=syntheticFixtures(0),hash=x=>createHash('sha256').update(x).digest('hex');
for(const file of files){
 const raw=readFileSync(file),pack=JSON.parse(raw);
 for(const f of corpusFounders(pack)){
  if(seen.has(f.id))continue;seen.add(f.id);
  const profile=pack.profiles.find(p=>p.id===f.id);
  const g=makeBandSeed(f.build().resources,{checkBytes:4,expandedResources:profile.syntax==='compact-v4'});
  const t0=performance.now(),archive=packGenome(g),t1=performance.now(),restored=unpackGenome(archive),t2=performance.now();
  const original=canonicalJSON(g),packed=canonicalJSON(archive);
  if(canonicalJSON(restored)!==original||hash(original)!==archive.genomeSha256)throw Error('Archive identity changed '+f.id);
  const a=compileGenome(g),b=compileGenome(restored),certificate=verifyConstruction(g);
  if(certificate.status!=='construction-verified'||canonicalJSON(certificate)!==canonicalJSON(verifyConstruction(restored))||a.id!==b.id)throw Error('Construction or ID changed '+f.id);
  for(const x of fixtures){
   const l=a.run('encode',[x]),r=b.run('encode',[x]);
   if(l.value.tag!=='some'||canonicalJSON(l.value)!==canonicalJSON(r.value)||l.fuelUsed!==r.fuelUsed)throw Error('Encoding changed');
   const back=b.run('decode',[l.value.value]);
   if(back.value.tag!=='some'||back.value.value!==x)throw Error('Recovery changed');
  }
  const stats=archiveStats(g,archive);
  atomicWriteJSON(join(out,f.id+'.json'),archive);
  records.push({id:f.id,packSha256:hash(raw),genomeSha256:a.id,...stats,
   originalGzipBytes:gzipSync(original).length,archiveGzipBytes:gzipSync(packed).length,
   packMs:t1-t0,unpackMs:t2-t1,fixtureCount:fixtures.length,
   sizes:certificate.sizes.map(s=>({size:s.size,maxWords:s.maxWords}))});
 }
}
const report={schema:'BFL-genome-archive-benchmark/1',records,
 totals:{originalChars:records.reduce((s,r)=>s+r.originalChars,0),archiveChars:records.reduce((s,r)=>s+r.archiveChars,0),
 fixtureCount:records.reduce((s,r)=>s+r.fixtureCount,0)},
 warning:'Lossless archive storage and per-compile ordered-list interning. Timing is observational, not a controlled memory or throughput benchmark. No capacity or checksum change.'};
atomicWriteJSON(join(out,'report.json'),report);console.log(JSON.stringify(report,null,2));
