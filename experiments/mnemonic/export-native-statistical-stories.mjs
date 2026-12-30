// Regenerate a fixed subset of previously assessed native candidate stories.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome} from './functional-genome.mjs';
import {fixtures,PANELS,WIDTHS,PER_WIDTH,validatePanel} from './full-pool-transfer.mjs';

export const SEED=0x4d464501;
export const N=4;
export const SOURCE_SHA='b35fb7439c7e9e511a3971f43b21a036d2b7122af9e687db3ae7cd3bdb9013a1';
export const SHARD_SHA='dc3ffdbaca8c48be03511450ec5c92a951b5adab639308add1e96e6bb15dd61f';
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{const bytes=readFileSync(p);assert.equal(hash(bytes),h,p);return JSON.parse(bytes);};

export function exportStories(source,transfer){
 const report=checked(join(source,'report.json'),SOURCE_SHA);
 const run=report.runs.find(r=>r.seed===SEED);assert.ok(run);
 const lock=checked(join(source,'proposals-'+SEED+'.json'),run.lockSha256);
 const shard=checked(join(transfer,'shards','seed-'+SEED+'.json'),SHARD_SHA);
 assert.equal(lock.seed,SEED);assert.equal(shard.seed,SEED);
 assert.equal(shard.sourceReportSha256,SOURCE_SHA);
 assert.equal(shard.referenceId,report.source.referenceId);
 const ids=[...new Set(lock.pool.filter(p=>p.status==='qualified').map(p=>p.id))];
 assert.equal(ids.length,16);assert.deepEqual(shard.candidates.map(c=>c.id),ids);
 const all=[{id:shard.referenceId,panels:shard.baseline},...shard.candidates];
 const rows=[];
 for(const {id,panels} of all){
  assert.match(id,/^[a-f0-9]{64}$/);
  const genome=JSON.parse(readFileSync(join(source,id+'.genome.json')));
  assert.equal(hash(canonicalJSON(genome)),id);
  const codec=compileGenome(genome);assert.equal(codec.id,id);
  for(const panel of PANELS){
   const xs=fixtures(panel,hash);assert.equal(hash(JSON.stringify(xs)),shard.fixtureSha256[panel]);
   validatePanel(panels[panel]);
   for(const [wi,width] of WIDTHS.entries())for(let index=0;index<N;index++){
    const i=wi*PER_WIDTH+index,x=xs[i],previous=panels[panel][i];
    const enc=codec.run('encode',[x]).value;assert.equal(enc.tag,'some');
    assert.deepEqual(codec.run('decode',[enc.value]).value,{tag:'some',value:x});
    assert.equal(enc.value.trim().split(/\s+/).length,width===32?23:24);
    assert.equal(hash(enc.value),previous.storySha256,'Native story differs from prior assessed digest');
    rows.push({id,panel,width,index,story:enc.value,storySha256:previous.storySha256,proxies:previous.scores});
   }
  }
 }
 assert.equal(rows.length,272);
 return {schema:'BFL-glimmerfable-native-statistical-input/1',sourceReportSha256:SOURCE_SHA,
  shardSha256:SHARD_SHA,seed:SEED,referenceId:shard.referenceId,ids,fixtureSha256:shard.fixtureSha256,
  rows,syntheticOnly:true,previouslyAssessed:true};
}

if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith('/'+process.argv[1].split(/[\\/]/).at(-1))){
 const [source,transfer,out]=process.argv.slice(2);
 assert.ok(source&&transfer&&out,'Usage: export-native-statistical-stories.mjs SOURCE TRANSFER OUT');
 writeFileSync(out,JSON.stringify(exportStories(source,transfer),null,2)+'\n',{flag:'wx'});
}
