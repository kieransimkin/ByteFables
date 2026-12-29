import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome,syntheticFixtures,SIZES} from './functional-genome.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {createSemanticDistinctivenessScorer} from './semantic-distinctiveness.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {storySelectionConfig,storyFixtures} from './story-selection.mjs';
import {config as panelConfig,fixtures as panelFixtures,PANELS as OLD_PANELS} from './panel-retention.mjs';
import {addAllocationFixtures} from './native-allocation-config.mjs';
import {longConfig,longFixtures} from './native-long-width.mjs';
import {descendantConfig} from './descendant-experiment-config.mjs';
import {PANELS as FULL_PANELS,fixtures as fullFixtures} from './full-pool-transfer.mjs';
import {PANELS as CONTEXT_PANELS,fixtures as contextFixtures} from './semantic-context-decomposition.mjs';
import {DOMAIN,PANELS,WIDTHS,PER_WIDTH,fixtures,sharedTag,rankProbe,nativeProbe,distances,summarize} from './shared-rank-fitness.mjs';
const [source,local,preflight,index,out]=process.argv.slice(2);
assert.ok(source&&local&&preflight&&out&&/^[0-7]$/.test(index??''),'Usage: assess-shared-rank-fitness.mjs SOURCE LOCAL PREFLIGHT INDEX OUT');
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{assert.match(h,/^[a-f0-9]{64}$/);const b=readFileSync(p);assert.equal(hash(b),h,p);return b;};
const root=new URL('../../docs/research-paper/',import.meta.url);
const receipt=JSON.parse(readFileSync(new URL('panel-retention-results-v1.json',root))),ledger=JSON.parse(readFileSync(new URL('native-payload-block-qualification-results-v1.json',root)));
const raw=checked(join(source,'report.json'),receipt.source.reportSha256),report=JSON.parse(raw),verified=JSON.parse(readFileSync(preflight));
assert.equal(verified.reportSha256,receipt.source.reportSha256);
const config=panelConfig(),seed=config.seeds[Number(index)],run=report.runs[Number(index)];assert.equal(run.seed,seed);
const lock=JSON.parse(checked(join(source,'proposals-'+seed+'.json'),run.lockSha256));assert.equal(lock.seed,seed);
const old=JSON.parse(checked(join(local,'fitness-results','report.json'),report.source.localReportSha256));
assert.deepEqual(old.source.evidenceSha256,report.source.evidenceSha256);assert.equal(old.source.labelsSha256,report.source.labelsSha256);
checked(join(local,'fitness-evidence','pronunciation.json'),report.source.evidenceSha256.pronunciation);
const semantic=validateSemanticEmbeddings(JSON.parse(checked(join(local,'fitness-evidence','semantic-embeddings.json'),report.source.evidenceSha256.embeddings)));
checked(join(local,'fitness-evidence','vocabulary.txt'),report.source.evidenceSha256.vocabulary);
checked(new URL('./quality-labels-v0.json',import.meta.url),report.source.labelsSha256);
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
const fresh=Object.fromEntries(PANELS.map(p=>[p,fixtures(p,hash)]));
for(const xs of Object.values(fresh))for(const x of xs){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,21248);
const refId=report.source.referenceId;
function load(id){
 const name=id+'.genome.json',g=JSON.parse(checked(join(source,name),verified.files[name]));
 assert.equal(hash(canonicalJSON(g)),id);return g;
}
function prepare(id){
 const g=load(id),codec=compileGenome(g),scorer=createSemanticDistinctivenessScorer(g,semantic);
 assert.equal(codec.id,id);return {g,codec,scorer};
}
function probe(c,payload){
 const native=nativeProbe(c.codec,payload),shared=rankProbe(c.codec,payload,sharedTag(payload,hash));
 const score=x=>{const s=c.scorer.score(x.text);assert.equal(s.unparsedFraction,0);return s.semanticDistinctiveness;};
 return {native,shared,nativeScore:score(native),sharedScore:score(shared)};
}
const ref=prepare(refId);
const baseline=Object.fromEntries(PANELS.map(p=>[p,fresh[p].map(x=>probe(ref,x))]));
const unique=new Map();
for(const p of lock.pool.filter(p=>p.status==='qualified'))if(!unique.has(p.id))unique.set(p.id,p);
const candidates=[];
for(const [id,slot] of unique){
 assert.notEqual(id,refId);const c=prepare(id);
 assert.equal(canonicalJSON(c.g.program),canonicalJSON(ref.g.program));
 const panels=Object.fromEntries(PANELS.map(p=>[p,fresh[p].map((x,i)=>{
  const b=baseline[p][i],q=probe(c,x);
  return {width:x.length/2,index:i%PER_WIDTH,nativeReference:b.nativeScore,nativeCandidate:q.nativeScore,sharedReference:b.sharedScore,sharedCandidate:q.sharedScore,nativeReferenceSha256:hash(b.native.text),nativeCandidateSha256:hash(q.native.text),sharedReferenceSha256:hash(b.shared.text),sharedCandidateSha256:hash(q.shared.text),...distances(b.native,q.native,b.shared,q.shared)};
 })]));
 const byPanel=Object.fromEntries(PANELS.map(p=>[p,Object.fromEntries(WIDTHS.map(w=>[w,summarize(panels[p].filter(r=>r.width===w))]))]));
 candidates.push({id,localGain:slot.localGain,panels,byPanel});console.log('Assessed '+seed+' '+id);
}
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'seed-'+seed+'.json'),JSON.stringify({schema:DOMAIN,sourceReportSha256:receipt.source.reportSha256,seed,referenceId:refId,fixtureSha256:Object.fromEntries(PANELS.map(p=>[p,hash(JSON.stringify(fresh[p]))])),tagSha256:Object.fromEntries(PANELS.map(p=>[p,hash(JSON.stringify(fresh[p].map(x=>sharedTag(x,hash))))])),candidates},null,2)+'\n',{flag:'wx'});
