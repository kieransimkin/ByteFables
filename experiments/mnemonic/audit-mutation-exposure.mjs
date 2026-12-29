import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome,syntheticFixtures,SIZES} from './functional-genome.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {storySelectionConfig,storyFixtures} from './story-selection.mjs';
import {config as panelConfig,fixtures as panelFixtures,PANELS as OLD_PANELS} from './panel-retention.mjs';
import {addAllocationFixtures} from './native-allocation-config.mjs';
import {longConfig,longFixtures} from './native-long-width.mjs';
import {descendantConfig} from './descendant-experiment-config.mjs';
import {PANELS as FULL_PANELS,fixtures as fullFixtures} from './full-pool-transfer.mjs';
import {PANELS as CONTEXT_PANELS,fixtures as contextFixtures} from './semantic-context-decomposition.mjs';
import {PANELS as SHARED_PANELS,fixtures as sharedFixtures,sharedTag,rankProbe} from './shared-rank-fitness.mjs';
import {DOMAIN,WIDTHS,PER_WIDTH,fixtures,clauseResources,clauseCounts,exactExposure,traceStory,observedExposure,frameBounds} from './mutation-exposure.mjs';
const [source,preflight,out]=process.argv.slice(2);assert.ok(source&&preflight&&out);
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{assert.match(h,/^[a-f0-9]{64}$/);const b=readFileSync(p);assert.equal(hash(b),h,p);return b;};
const root=new URL('../../docs/research-paper/',import.meta.url);
const receipt=JSON.parse(readFileSync(new URL('panel-retention-results-v1.json',root))),ledger=JSON.parse(readFileSync(new URL('native-payload-block-qualification-results-v1.json',root)));
const report=JSON.parse(checked(join(source,'report.json'),receipt.source.reportSha256)),verified=JSON.parse(readFileSync(preflight));
assert.equal(verified.reportSha256,receipt.source.reportSha256);
const config=panelConfig();
const seenFixtures=new Set();
for(const profile of ['initial','replication'])for(const seed of descendantConfig(profile).seeds)for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash))seenFixtures.add(x);
for(const start of [0x4d463d01,0x4d463e01])for(const seed of Array.from({length:16},(_,i)=>start+i))for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,8448);
const qualificationFixtures=[...syntheticFixtures(0),...SIZES.flatMap(size=>Array.from({length:16},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>hash('BFL-native-payload-block-qualification/1:'+size+':'+i+':'+j)).join('').slice(0,2*size)))];
assert.equal(hash(JSON.stringify(qualificationFixtures)),ledger.fixtureSha256);
for(const x of qualificationFixtures.filter(x=>!syntheticFixtures(0).includes(x))){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(addAllocationFixtures(seenFixtures,'initial',hash),11584);
assert.equal(addAllocationFixtures(seenFixtures,'replication',hash),14656);
for(const seed of longConfig().seeds)for(const split of ['gate','assessment'])for(const x of longFixtures(seed,split,split==='gate'?8:16,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,15040);
for(const seed of Array.from({length:16},(_,i)=>0x4d464201+i))for(const split of ['selection','holdout'])for(const x of makePublicFixtures(seed,split,split==='selection'?32:64,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,18112);
const historical=storySelectionConfig();
for(const seed of historical.seeds)for(const [split,n] of [['gate',historical.gatePerSize],['development',historical.developmentPerSize],['assessment',historical.assessmentPerSize]])for(const x of storyFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,19520);
for(const seed of config.seeds)for(const [split,n] of [['gate',config.gatePerSize],...OLD_PANELS.map(p=>[p,config.developmentPerSize]),['assessment',config.assessmentPerSize]])for(const x of panelFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,20928);

for(const p of FULL_PANELS)for(const x of fullFixtures(p,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,21056);
for(const p of CONTEXT_PANELS)for(const x of contextFixtures(p,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,21120);
const fresh=Object.fromEntries(SHARED_PANELS.map(p=>[p,sharedFixtures(p,hash)]));
for(const xs of Object.values(fresh))for(const x of xs){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,21248);
const additional=fixtures(hash);for(const x of additional){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,21248+2*PER_WIDTH);
const refId=report.source.referenceId,name=refId+'.genome.json',g=JSON.parse(checked(join(source,name),verified.files[name]));
assert.equal(hash(canonicalJSON(g)),refId);
const codec=compileGenome(g),resources=clauseResources(g),[A,B]=clauseCounts(resources);
assert.equal(codec.id,refId);assert.equal(A,codec.run('radixShort',[]).value);assert.equal(B,codec.run('radixLong',[]).value);
assert.equal(codec.run('shortWords',[]).value,2n);assert.equal(codec.run('longWords',[]).value,3n);
const traces={},priorSharedTraces={};
for(const w of WIDTHS){
 const W=w===32?23:24;assert.equal(codec.run('wordsFor',[BigInt(w)]).value,BigInt(W));
 const all=exactExposure(resources,[],W);assert.equal(BigInt(all.storyCapacity),codec.run('mixCapacity',[BigInt(W)]).value);
 traces[w]=additional.filter(x=>x.length===2*w).map(x=>{
  const r=codec.run('encode',[x]).value;assert.equal(r.tag,'some');
  assert.deepEqual(codec.run('decode',[r.value]).value,{tag:'some',value:x});
  assert.equal(r.value.split(' ').length,W);return traceStory(resources,r.value);
 });
 priorSharedTraces[w]=SHARED_PANELS.flatMap(p=>fresh[p].filter(x=>x.length===2*w).map(x=>traceStory(resources,rankProbe(codec,x,sharedTag(x,hash)).text)));
}
const rows=[];
for(const seed of config.seeds){
 const r=report.runs.find(r=>r.seed===seed),lock=JSON.parse(checked(join(source,'proposals-'+seed+'.json'),r.lockSha256)),unique=new Map();
 assert.equal(lock.seed,seed);
 for(const p of lock.pool.filter(p=>p.status==='qualified'))if(!unique.has(p.id))unique.set(p.id,p);
 for(const [id,p] of unique){
  assert.ok(p.edit.edges.length===2);assert.equal(p.edit.changedRanks,2);
  // Preflight has already verified each edit against its canonical genome.
  const byWidth=Object.fromEntries(WIDTHS.map(w=>{
   const W=w===32?23:24,exact=exactExposure(resources,p.edit.edges,W),native=observedExposure(traces[w],p.edit.edges),prior=observedExposure(priorSharedTraces[w],p.edit.edges);
   return [w,{exact,frameBounds:frameBounds(exact,w),native,priorShared:prior,perEdit:p.edit.edges.map(e=>exactExposure(resources,[e],W))}];
  }));
  rows.push({seed,id,localGain:p.localGain,edit:p.edit.edges,byWidth});
 }
}
assert.equal(rows.length,127);
const byWidth=Object.fromEntries(WIDTHS.map(w=>{
 const rs=rows.map(r=>r.byWidth[w]),sum=k=>rs.reduce((s,r)=>s+k(r),0);
 return [w,{candidates:rs.length,structurallyReachable:rs.filter(r=>BigInt(r.exact.affectedStories)>0n).length,zeroFullRankExposure:rs.filter(r=>BigInt(r.exact.affectedStories)===0n).length,meanFullRankExposure:sum(r=>r.exact.fullRankExposure)/rs.length,nativeObservedCandidates:rs.filter(r=>r.native.hit>0).length,nativeHits:sum(r=>r.native.hit),nativePairs:rs.length*PER_WIDTH,priorSharedHits:sum(r=>r.priorShared.hit),priorSharedPairs:rs.length*64}];
}));
const result={schema:DOMAIN,sourceReportSha256:receipt.source.reportSha256,referenceId:refId,fixtureSha256:hash(JSON.stringify(additional)),counts:{candidates:127,newFixtures:additional.length,nativeCandidatePayloadPairs:127*additional.length,priorSharedPairs:127*128},byWidth,rows,limitations:'Exact uniform full-language exposure only; allocated frame and native checksum probabilities are not identified by these counts. Cardinality bounds and deterministic finite native sample; no iid inference or selection. Observed changed-rank activation is not a complete measure of semantic-score effects.'};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({counts:result.counts,byWidth},null,2));
