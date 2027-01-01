// Local preview of deterministic public fixtures only; no arbitrary entropy input.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {loadModels,publicRecord,decodeExplicit} from './glimmerfable-profile-recovery.mjs';
import {choose,ORDERS,OBJECTIVES,HEADS,transferFixtures,scorers,DOMAIN} from './glimmerfable-live-priority.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const ledger=n=>JSON.parse(readFileSync(new URL('../../docs/research-paper/'+n,import.meta.url)));
export const ALIASES=Object.freeze({
 coherence:OBJECTIVES,
 recall:ORDERS.find(o=>o[0]==='recallDistinctiveness'),
 semantic:ORDERS.find(o=>o[0]==='semanticDistinctiveness'),
 compact:ORDERS.find(o=>o[0]==='compactness'),
 absurd:ORDERS.find(o=>o[0]==='absurd'),
 diligent:ORDERS.find(o=>o[0]==='diligent')
});
export function resolveOrder(name){
 assert.equal(typeof name,'string');
 const order=Object.hasOwn(ALIASES,name)?ALIASES[name]:ORDERS.find(o=>o.join('/')===name);
 assert.ok(order,'Unknown preference profile');
 return order;
}
export function publicFixture(bytes,index){
 assert.ok(bytes===32||bytes===33,'Width must be 32 or 33 bytes');
 assert.ok(Number.isInteger(index)&&index>=0&&index<32,'Public fixture index must be 0–31');
 return transferFixtures().find(f=>f.bytes===bytes&&f.index===index);
}
export function preview({panel,models,bounds,score},bytes,index,pool,names){
 const f=publicFixture(bytes,index);
 assert.ok(pool==='glimmer'||pool==='all','Unknown candidate pool');
 assert.ok(Array.isArray(names)&&names.length>0&&names.length<=26&&new Set(names).size===names.length,'Preference list');
 const orders=names.map(name=>[name,resolveOrder(name)]);
 const ids=panel.models.map(m=>m.id);
 assert.equal(new Set(ids).size,10);assert.deepEqual([...models.keys()],ids);
 const eligible=pool==='glimmer'?ids.slice(2):ids;
 const rows=eligible.map(id=>{
  const codec=models.get(id);
  assert.equal(codec.id,id);
  const encoded=codec.run('encode',[f.payload]).value;
  assert.equal(encoded.tag,'some');
  const record=publicRecord(id,bytes,encoded.value);
  assert.equal(decodeExplicit(record,models),f.payload,'Public fixture recovery mismatch');
  const words=record.text.trim().split(/\s+/).length;
  assert.ok(words<=bounds.get(id).find(r=>r.size===bytes).maxWords,'Certified bound');
  const scores=score.get(id)(record.text);
  assert.deepEqual(Object.keys(scores).sort(),[...HEADS].sort());
  assert.ok(Object.values(scores).every(v=>Number.isFinite(v)&&v>=0&&v<=1),'Proxy values');
  return {genomeId:id,words,scores,textSha256:sha(record.text),record,explicitRecovery:true};
 });
 return {schema:'BFL-glimmerfable-public-preview/1',domain:DOMAIN,bytes,index,pool,
  fixturePayloadSha256:sha(Buffer.from(f.payload,'hex')),
  profiles:orders.map(([name,order])=>({name,order,winners:choose(rows,order)})),
  candidatesEvaluated:rows.length,selectedModel:null,humanMemorabilityMeasured:false,
  limitations:'Deterministic public demonstration only. Scores are machine proxies. Keep the entire recovery record; no real secrets or sentence-only recovery.'};
}
export function recoverPreview(record,bytes,index,models){
 const f=publicFixture(bytes,index);
 assert.equal(record.bytes,bytes);
 // Reject arbitrary sentences even if a codec might accept them. Only recover
 // the exact deterministic public fixture for the explicitly named genome.
 const model=models.get(record.genomeId);
 assert.ok(model&&model.id===record.genomeId,'Unknown genome');
 const encoded=model.run('encode',[f.payload]).value;
 assert.equal(encoded.tag,'some');
 assert.equal(record.text,encoded.value,'Not the named public fixture');
 assert.equal(decodeExplicit(record,models),f.payload);
 return {schema:'BFL-glimmerfable-public-preview-recovery/1',bytes,index,
  genomeId:record.genomeId,payloadHex:f.payload,publicFixtureVerified:true};
}
function main(){
 const [command,...args]=process.argv.slice(2);
 if(command==='list'){
  assert.equal(args.length,0);
  console.log(JSON.stringify({aliases:ALIASES,orders:ORDERS,bytes:[32,33],indices:[0,31],pools:['glimmer','all']},null,2));return;
 }
 assert.ok(command==='preview'||command==='recover','Commands: list, preview, recover');
 const [frozen,extended,original,panelPath,width,idx,...rest]=args;
 assert.ok(frozen&&extended&&original&&panelPath&&width&&idx!==undefined,
  'Expected FROZEN EXTENDED ORIGINAL PANEL BYTES INDEX');
 assert.match(width,/^(32|33)$/);assert.match(idx,/^(0|[1-9][0-9]?)$/);
 const bytes=Number(width),index=Number(idx);publicFixture(bytes,index);
 const raw=readFileSync(panelPath);
 assert.equal(sha(raw),ledger('glimmerfable-profile-recovery-hosted-v1.json').panelSha256);
 const panel=JSON.parse(raw),loaded=loadModels(frozen,extended,original,panel);
 let result;
 if(command==='preview'){
  const [pool,...names]=rest;
  result=preview({panel,...loaded,score:scorers(extended,loaded.genomes)},bytes,index,pool,names);
 }else{
  assert.equal(rest.length,1,'Provide one explicit public recovery record JSON file');
  result=recoverPreview(JSON.parse(readFileSync(rest[0])),bytes,index,loaded.models);
 }
 console.log(JSON.stringify(result,null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
