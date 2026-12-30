// Lock matched coordinated exchanges before independent native assessment.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome,validateCandidate,syntheticFixtures,SIZES} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {trainQuality,scoreStory} from './quality-model.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {validateLexicalEvidence,lexicalConfusions,scoreRecallDistinctiveness} from './lexical-fitness.mjs';
import {compareStories} from './cross-story-interference.mjs';
import {makePublicFixtures} from './matched-fitness-search.mjs';
import {widthDeltas} from './width-balanced-fitness.mjs';
import {SEEDS as PRIOR_SEEDS,fixtures as priorFixtures} from './coordinated-exchange.mjs';
import {SEEDS as STORY_SEEDS,DEV as STORY_DEV,ASSESS as STORY_ASSESS,fixtures as storyPilotFixtures,widthSummary} from './coordinated-story-selection.mjs';
import {PANELS as TRANSFER_PANELS,fixtures as transferFixtures} from './coordinated-full-pool-transfer.mjs';
import {SEEDS as HIERARCHY_SEEDS,DEV as HIERARCHY_DEV,ASSESS as HIERARCHY_ASSESS,fixtures as hierarchyFixtures} from './hierarchical-coordinated-selection.mjs';
import {SEEDS as BUDGET_SEEDS,DEV as BUDGET_DEV,ASSESS as BUDGET_ASSESS,fixtures as budgetFixtures} from './exposure-budget-selection.mjs';
import {DOMAIN as SOURCE_DOMAIN,SEEDS,DEV,ASSESS,fixtures,coherenceSummary} from './exposure-coherence-guard.mjs';
import {PANELS as REPLAY_PANELS,N,fixtures as diagnosticFixtures,collect} from './exposure-coherence-transfer.mjs';
import {DOMAIN,PANELS,WIDTHS,fixtures as newFixtures,decompose,difference,tokenLocality,featureGroup,summarize} from './coherence-feature-decomposition.mjs';
import {nativeProbe,PANELS as SHARED_PANELS,fixtures as sharedFixtures} from './shared-rank-fitness.mjs';
import {PANELS as FULL_PANELS,fixtures as fullFixtures} from './full-pool-transfer.mjs';
import {PANELS as CONTEXT_PANELS,fixtures as contextFixtures} from './semantic-context-decomposition.mjs';
import {fixtures as exposureFixtures} from './mutation-exposure.mjs';
import {storySelectionConfig,storyFixtures} from './story-selection.mjs';
import {config as panelConfig,fixtures as panelFixtures,PANELS as OLD_PANELS} from './panel-retention.mjs';
import {mappingObservations,mappingFitness} from './mapping-fitness.mjs';
import {addAllocationFixtures} from './native-allocation-config.mjs';
import {longConfig,longFixtures} from './native-long-width.mjs';
import {descendantConfig,verifyDescendantFixtureDisjointness} from './descendant-experiment-config.mjs';
const [local,qualified,source,auditPath,transferPath,verifiedPath,out]=process.argv.slice(2);
assert.ok(local&&qualified&&source&&auditPath&&transferPath&&verifiedPath&&out,'Usage: assess-coherence-feature-decomposition.mjs LOCAL QUALIFICATION SOURCE AUDIT TRANSFER VERIFIED OUT');
const expected='fdf3c7eaca13215d21cb50a31082197b5d0d0a7566d08a9efdffb9b4cc5f24cd';
const hash=x=>createHash('sha256').update(x).digest('hex');
const checked=(p,h)=>{const b=readFileSync(p);assert.equal(hash(b),h,'Pinned input mismatch: '+p);return b;};
const ledger=JSON.parse(readFileSync(new URL('../../docs/research-paper/native-payload-block-qualification-results-v1.json',import.meta.url)));
const old=JSON.parse(checked(join(local,'fitness-results','report.json'),'ff5adeeb462be376c2377b5f572c6728b9df9519b324c0ef3963d1975b892e07'));
const refModel=ledger.models.find(m=>m.mode==='payload-block-spread');assert.ok(refModel);
const block=JSON.parse(checked(join(qualified,refModel.id+'.genome.json'),refModel.fileSha256));
assert.equal(compileGenome(block).id,refModel.id);
checked(join(qualified,'report.json'),ledger.source.reportSha256);
checked(join(qualified,'lock.json'),ledger.source.lockSha256);
const referenceCertificate=verifyConstruction(block);
assert.equal(referenceCertificate.status,'construction-verified');assert.equal(referenceCertificate.checksumBits,32);
assert.equal(referenceCertificate.scheme,'mixed-width-distinct-permutation+payload-block-spread');
const paths={pronunciation:join(local,'fitness-evidence','pronunciation.json'),embeddings:join(local,'fitness-evidence','semantic-embeddings.json'),vocabulary:join(local,'fitness-evidence','vocabulary.txt')};
const lexical=validateLexicalEvidence(JSON.parse(checked(paths.pronunciation,old.source.evidenceSha256.pronunciation)));
const semantic=validateSemanticEmbeddings(JSON.parse(checked(paths.embeddings,old.source.evidenceSha256.embeddings)));
checked(paths.vocabulary,old.source.evidenceSha256.vocabulary);
const {model}=trainQuality(JSON.parse(checked(new URL('./quality-labels-v0.json',import.meta.url),old.source.labelsSha256)));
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
const additional=exposureFixtures(hash);for(const x of additional){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,22272);
const caps=old.source.caps;
assert.deepEqual(referenceCertificate.sizes.map(({size,maxWords})=>({size,maxWords})),caps);
for(const seed of PRIOR_SEEDS)for(const [split,n] of [['gate',8],['assessment',64]])for(const x of priorFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,23424);
for(const seed of STORY_SEEDS)for(const [split,n] of [['gate',8],['development',STORY_DEV],['assessment',STORY_ASSESS]])for(const x of storyPilotFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,25088);
for(const p of TRANSFER_PANELS)for(const x of transferFixtures(p,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,25216);
for(const seed of HIERARCHY_SEEDS)for(const [split,n] of [['gate',8],['development',HIERARCHY_DEV],['assessment',HIERARCHY_ASSESS]])for(const x of hierarchyFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,26880);
for(const seed of BUDGET_SEEDS)for(const [split,n] of [['gate',8],['development',BUDGET_DEV],['assessment',BUDGET_ASSESS]])for(const x of budgetFixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,28544);
for(const seed of SEEDS)for(const [split,n] of [['gate',8],['development',DEV],['assessment',ASSESS]])for(const x of fixtures(seed,split,n,hash)){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,30208);
const report=JSON.parse(checked(join(source,'report.json'),expected));
const auditBytes=readFileSync(auditPath),audit=JSON.parse(auditBytes);
assert.equal(report.schema,SOURCE_DOMAIN);assert.deepEqual(report.seeds,SEEDS);
assert.equal(audit.schema,'BFL-exposure-coherence-independent-audit/1');assert.equal(audit.reportSha256,expected);
assert.equal(report.referenceId,refModel.id);assert.deepEqual(audit.files,report.files);
const locks=SEEDS.map(seed=>{
 const name='seed-'+seed+'/lock.json',l=JSON.parse(checked(join(source,'shards',name),report.files[name]));
 assert.equal(l.seed,seed);assert.equal(l.referenceId,refModel.id);assert.equal(l.schema,SOURCE_DOMAIN);return l;
});
const candidates=collect(locks);
assert.equal(candidates.reduce((s,r)=>s+r.slots.length,0),audit.counts.qualified);
assert.equal(candidates.length,audit.counts.distinctQualifiedGenomes);assert.ok(candidates.length<=32);
const panels=Object.fromEntries(REPLAY_PANELS.map(p=>[p,diagnosticFixtures(p,hash)]));
for(const xs of Object.values(panels))for(const x of xs){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}
assert.equal(seenFixtures.size,30464);
const prior=JSON.parse(checked(transferPath,'26fb8d46c1daddf558554daa3e9ad5d4e4f78f32a706ffffe6369e5aeac45194')),receipt=JSON.parse(readFileSync(verifiedPath));
assert.equal(receipt.schema,'BFL-exposure-coherence-transfer-independent-audit/1');assert.equal(receipt.reportSha256,'26fb8d46c1daddf558554daa3e9ad5d4e4f78f32a706ffffe6369e5aeac45194');
assert.equal(receipt.sourceReportSha256,expected);assert.equal(receipt.sourceAuditReceiptSha256,hash(auditBytes));
assert.deepEqual(receipt.counts,prior.counts);assert.deepEqual(receipt.fixtureSha256,prior.fixtureSha256);
assert.equal(prior.sourceReportSha256,expected);assert.equal(prior.auditReceiptSha256,hash(auditBytes));
for(const p of REPLAY_PANELS)assert.equal(hash(JSON.stringify(panels[p])),prior.fixtureSha256[p]);
for(const p of PANELS){const xs=newFixtures(p,hash);for(const x of xs){assert.ok(!seenFixtures.has(x));seenFixtures.add(x);}panels[p]=xs;}
assert.equal(seenFixtures.size,30720);
const ref=compileGenome(block),allPanels=[...REPLAY_PANELS,...PANELS];
const keys=model.keys.map((key,i)=>({key,group:featureGroup(key),weight:model.weights.coherent[i]}));
const weightSha256=hash(JSON.stringify(keys));
function score(c,x){const text=nativeProbe(c,x).text;return {hash:hash(text),...decompose(model,text),locality:tokenLocality(text)};}
const baseline=Object.fromEntries(allPanels.map(p=>[p,panels[p].map(x=>score(ref,x))]));
const rows=[];
assert.equal(candidates.length,prior.rows.length);
for(const [i,candidate] of candidates.entries()){
 const previous=prior.rows[i];assert.deepEqual(candidate,Object.fromEntries(Object.entries(previous).filter(([k])=>k!=='fresh')));
 const name='seed-'+candidate.seed+'/'+candidate.id+'.genome.json';
 const g=JSON.parse(checked(join(source,'shards',name),report.files[name]));
 assert.equal(hash(canonicalJSON(g)),candidate.id);const c=compileGenome(g);assert.equal(c.id,candidate.id);
 const result=Object.fromEntries(allPanels.map(p=>[p,panels[p].map((x,j)=>{
  const b=baseline[p][j],a=score(c,x),delta=difference(a,b);
  const o={width:x.length/2,index:j%N,nativeReferenceSha256:b.hash,nativeCandidateSha256:a.hash,...delta,localityDelta:a.locality===null||b.locality===null?null:a.locality-b.locality};
  if(REPLAY_PANELS.includes(p)){
   const {width,index,nativeReferenceSha256,nativeCandidateSha256,coherenceDelta}=o;
   assert.deepEqual({width,index,nativeReferenceSha256,nativeCandidateSha256,coherenceDelta},previous.fresh[p].obs[j],'Exact old score replay');
  }
  return o;
 })]));
 rows.push({...candidate,panels:result});console.log('Assessed '+rows.length+'/'+candidates.length);
}
const result={schema:DOMAIN,sourceReportSha256:expected,transferReportSha256:'26fb8d46c1daddf558554daa3e9ad5d4e4f78f32a706ffffe6369e5aeac45194',transferAuditReceiptSha256:hash(readFileSync(verifiedPath)),weightSha256,weights:keys,
 fixtureSha256:Object.fromEntries(allPanels.map(p=>[p,hash(JSON.stringify(panels[p]))])),
 counts:{candidates:rows.length,replayFixtures:256,newFixtures:256,replayedPairs:rows.length*256,newPairs:rows.length*256},rows,summary:summarize(rows),
 limitations:'Exact accounting of frozen proxy, ordered penalty attribution; literal token locality is not entity-grid or validated narrative coherence. No selection, tuning or human recall claim.'};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result.summary,null,2));
