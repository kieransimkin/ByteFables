// Public-fixture recovery qualification only; never handle real secrets here.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome,canonicalSentence,SIZES} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {panelFixtures} from './fixed-fitness-panel.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const checked=(path,digest)=>{
 const raw=readFileSync(path);assert.equal(sha(raw),digest,'Pinned input: '+path);
 return JSON.parse(raw);
};
const ledger=name=>JSON.parse(readFileSync(new URL('../../docs/research-paper/'+name,import.meta.url)));
const hexPayload=x=>typeof x==='string'&&/^(?:[0-9a-f]{64}|[0-9a-f]{66})$/.test(x);
const validDecoded=x=>typeof x==='string'&&/^[0-9a-f]+$/.test(x)&&SIZES.includes(x.length/2);
const hashId=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);

// A research transport record, not a new mnemonic format or authenticated envelope.
// The genome identity must be retained alongside the sentence by the operator.
export function publicRecord(genomeId,bytes,text){
 assert.ok(hashId(genomeId),'Full genome ID required');
 assert.ok(bytes===32||bytes===33,'Unsupported public payload width');
 assert.ok(canonicalSentence(text),'Noncanonical story');
 return {schema:'BFL-public-profile-recovery/1',genomeId,bytes,text};
}
export function decodeExplicit(record,models){
 assert.deepEqual(Object.keys(record).sort(),['bytes','genomeId','schema','text']);
 assert.equal(record.schema,'BFL-public-profile-recovery/1');
 publicRecord(record.genomeId,record.bytes,record.text);
 const model=models.get(record.genomeId);
 assert.ok(model&&model.id===record.genomeId,'Unknown or mismatched genome ID');
 // Never try another decoder. Never treat an exception as a valid rejection.
 const decoded=model.run('decode',[record.text]).value;
 if(decoded.tag==='none')return null;
 assert.equal(decoded.tag,'some');
 assert.ok(hexPayload(decoded.value),'Invalid decoded payload');
 assert.equal(decoded.value.length,2*record.bytes,'Decoded width differs from record');
 return decoded.value;
}
export function classifyDecode(decoded,expected){
 if(decoded.tag==='none')return 'rejected';
 assert.equal(decoded.tag,'some');
 assert.ok(validDecoded(decoded.value),'Unexpected decoder result');
 return decoded.value===expected?'same-payload':'different-payload';
}

export function crossDecode(text,expected,models){
 assert.ok(hexPayload(expected));
 return [...models].map(([id,model])=>{
  assert.equal(model.id,id);
  const decoded=model.run('decode',[text]).value;
  const outcome=classifyDecode(decoded,expected);
  return {genomeId:id,outcome,decodedBytes:decoded.tag==='some'?decoded.value.length/2:null,
   decodedSha256:decoded.tag==='some'?sha(Buffer.from(decoded.value,'hex')):null};
 });
}

function tally(outcomes){
 const result={'rejected':0,'same-payload':0,'different-payload':0};
 for(const x of outcomes){assert.ok(Object.hasOwn(result,x));result[x]++;}
 return result;
}

export function loadModels(frozen,extended,original,panel){
 const l=ledger('matched-fitness-extended-results-v1.json');
 const h=ledger('fixed-fitness-panel-results-v1.json');
 const lock=checked(join(original,'panel-lock.json'),h.source.lockSha256);
 const report=checked(join(original,'report.json'),h.source.reportSha256);
 assert.deepEqual(report.lock,lock);
 assert.deepEqual(panel.models,lock.models);
 assert.deepEqual(panel.source,{reportSha256:h.source.reportSha256,lockSha256:h.source.lockSha256,fixtureDigest:h.source.fixtureDigest});
 const inputs=[
  {id:l.compactId,path:join(frozen,'minimized-mixed.genome.json'),digest:l.source.frozenFileSha256['minimized-mixed.genome.json']},
  {id:l.controlId,path:join(frozen,'baseline.genome.json'),digest:l.source.frozenFileSha256['baseline.genome.json']},
  ...l.candidates.map(r=>({id:r.id,path:join(extended,'fitness-results',r.id+'.genome.json'),digest:r.fileSha256}))
 ];
 assert.deepEqual(inputs.map(r=>r.id),panel.models.map(r=>r.id));
 const models=new Map(),bounds=new Map(),genomes=new Map();
 for(const r of inputs){
  const genome=checked(r.path,r.digest);
  const model=compileGenome(genome),cert=verifyConstruction(genome);
  assert.equal(model.id,r.id);
  assert.equal(cert.status,'construction-verified');
  assert.equal(cert.checksumBits,32);
  const old=report.models.find(v=>v.id===r.id);
  assert.ok(old);
  assert.deepEqual(cert.sizes.map(({size,maxWords})=>({size,maxWords})),old.bounds);
  models.set(r.id,model);bounds.set(r.id,cert.sizes);genomes.set(r.id,genome);
 }
 return {models,bounds,genomes};
}

export function qualify({panel,profiles,models,bounds}){
 const fixtures=panelFixtures();
 assert.equal(fixtures.length,64);
 assert.equal(sha(JSON.stringify(fixtures)),panel.source.fixtureDigest);
 assert.deepEqual(profiles.models,panel.models);
 const ids=panel.models.map(m=>m.id);
 assert.deepEqual([...models.keys()],ids);
 assert.equal(ids.length,10);
 const rowMap=new Map(panel.rows.map(r=>[r.genomeId+'/'+r.fixture,r]));
 assert.equal(rowMap.size,640);
 assert.equal(panel.rows.length,640);
 const rows=[],rowReceipts=new Map();
 for(const {bytes,index,payload} of fixtures){
  for(const id of ids){
   const r=rowMap.get(id+'/'+bytes+':'+index);
   assert.ok(r);
   assert.equal(r.bytes,bytes);assert.equal(r.index,index);
   assert.equal(sha(r.text),r.textSha256);
   const words=r.text.trim().split(/\s+/).length;
   assert.equal(words,r.words);
   assert.ok(words<=bounds.get(id).find(b=>b.size===bytes).maxWords);
   const enc=models.get(id).run('encode',[payload]).value;
   assert.equal(enc.tag,'some');
   assert.equal(enc.value,r.text,'Archived story reproduction');
   const rec=publicRecord(id,bytes,enc.value);
   assert.equal(decodeExplicit(rec,models),payload,'Explicit ID round trip');
   const attempts=crossDecode(rec.text,payload,models);
   assert.equal(attempts.find(a=>a.genomeId===id).outcome,'same-payload');
   const row={bytes,index,genomeId:id,textSha256:r.textSha256,words,
    attempts,explicitRecovery:true};
   rows.push(row);rowReceipts.set(id+'/'+bytes+':'+index,row);
  }
 }
 const summary={};
 for(const bytes of [32,33]){
  const cohort=rows.filter(r=>r.bytes===bytes);
  const cross=cohort.flatMap(r=>r.attempts.filter(a=>a.genomeId!==r.genomeId).map(a=>a.outcome));
  const groups={};
  for(const [pool,expectedIds] of [['all',ids],['glimmer',ids.slice(2)]]){
   const profileGroup=profiles.summary[String(bytes)][pool];
   assert.deepEqual(profileGroup.ids,expectedIds);
   assert.equal(profileGroup.fixtures.length,32);
   const unique=new Set(),selections=[];
   for(const [index,f] of profileGroup.fixtures.entries()){
    assert.equal(f.index,index);
    assert.equal(Object.keys(f.profiles).length,24);
    for(const [name,selected] of Object.entries(f.profiles)){
     assert.ok(selected.ids.length);
     assert.equal(new Set(selected.ids).size,selected.ids.length);
     for(const id of selected.ids){
      assert.ok(expectedIds.includes(id));
      const key=id+'/'+bytes+':'+index;
      const row=rowReceipts.get(key);assert.ok(row?.explicitRecovery);
      const original=rowMap.get(key);
      assert.equal(original.words,selected.words);
      assert.deepEqual(original.historicalProxies,selected.objectives);
      unique.add(key);
      selections.push(key);
     }
    }
   }
   assert.equal(unique.size,profileGroup.aggregate.distinctWinnerMemberships);
   const chosen=[...unique].map(key=>rowReceipts.get(key));
   groups[pool]={profileChecks:32*24,winnerMembershipChecks:selections.length,
    uniqueWinningStories:unique.size,
    uniqueWinnersWithForeignAcceptance:chosen.filter(r=>r.attempts.some(a=>a.genomeId!==r.genomeId&&a.outcome!=='rejected')).length,
    uniqueWinnersWithForeignWrongPayload:chosen.filter(r=>r.attempts.some(a=>a.genomeId!==r.genomeId&&a.outcome==='different-payload')).length};
  }
  summary[bytes]={stories:cohort.length,explicitRoundTrips:cohort.length,crossAttempts:cross.length,
   crossOutcomes:tally(cross),byEncoder:Object.fromEntries(ids.map(id=>[id,
    Object.fromEntries(ids.filter(d=>d!==id).map(d=>[d,tally(cohort.filter(r=>r.genomeId===id)
       .map(r=>r.attempts.find(a=>a.genomeId===d).outcome))]))])),groups};
 }
 return {schema:'BFL-glimmerfable-profile-recovery/1',models:panel.models,rows,summary,
  explicitGenomeIdRequired:true,selectedModel:null,humanMemorabilityMeasured:false,
  limitations:'Public fixed fixtures only; finite cross-genome tests are not a proof of unambiguous sentence-only recovery or authenticated genome identity.'};
}

function main(){
 const [frozen,extended,original,panelPath,profilePath,out]=process.argv.slice(2);
 assert.ok(frozen&&extended&&original&&panelPath&&profilePath&&out,
  'Usage: glimmerfable-profile-recovery.mjs FROZEN EXTENDED ORIGINAL PANEL PROFILES OUT');
 const p=ledger('syntaxfable-codec-panel-hosted-v1.json');
 const q=ledger('glimmerfable-priority-profiles-hosted-v1.json');
 const panel=checked(panelPath,p.panelSha256),profiles=checked(profilePath,q.reportSha256);
 assert.equal(profiles.scoreReportSha256,q.scoreReportSha256);
 const {models,bounds}=loadModels(frozen,extended,original,panel);
 const report=qualify({panel,profiles,models,bounds});
 report.panelSha256=p.panelSha256;report.priorityReportSha256=q.reportSha256;
 writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
