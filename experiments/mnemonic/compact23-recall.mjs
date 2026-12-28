// Offline counterbalanced public-fixture recall study. No real secret inputs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {createFixedWordLayout} from './structured-layout.mjs';
import {createMixedWordLayout} from './mixed-word-layout.mjs';
import {createPayloadUniqueWordLayout} from './payload-unique-word-layout.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {balancedIncompleteAssignments} from './compact23-recall-blocks.mjs';
const SOURCE=51981473040;
const IDS={compact23:'b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117',control24:'d8aea10c8e67c51ca2d93856163b9d1270f8feb7618b03d13b8765cd726d8881'};
const hash=s=>createHash('sha256').update(s).digest('hex');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const criteria=['coherence','familiarity','vividness'];
const labels=['compact23','control24'];
const words=s=>s.toLowerCase().match(/[a-z]+/g)??[];
const validFlat=s=>/^[a-zA-Z. \t\r\n]+$/.test(s);
const flat=s=>s.toLowerCase().replaceAll('.','').trim().replace(/\s+/g,' ');
const iso=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
export function distance(a,b){
 let previous=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=0;i<a.length;i++){
  const row=[i+1];
  for(let j=0;j<b.length;j++)row.push(Math.min(previous[j+1]+1,row[j]+1,previous[j]+Number(a[i]!==b[j])));
  previous=row;
 }
 return previous[b.length];
}
export function assignments(cohort){
 assert.ok(Number.isInteger(cohort)&&cohort>=0);
 // Cross four cyclic rotations with both treatment allocations. Each
 // payload appears in each position exactly once in each codec.
 return Array.from({length:8},(_,f)=>({slot:'p-'+hash('BFL-recall-slot/1:'+cohort+':'+f).slice(0,20),items:Array.from({length:4},(_,position)=>{
  const item=(position+Math.floor(f/2))%4;
  return {item,codec:labels[(item+f%2)%2]};
 })}));
}
export function loadCodecs(input){
 const report=read(join(input,'report.json'));
 assert.equal(report.failures.length,0);
 const result={};
 for(const [label,name,bound] of [['compact23','minimized-mixed',23],['control24','baseline',24]]){
  const row=report.candidates.find(x=>x.name===name);
  assert.equal(row.id,IDS[label]);assert.equal(row.qualification.status,'reference-qualified');
  const g=read(join(input,name+'.genome.json')),c=compileGenome(g),cert=verifyConstruction(g);
  assert.equal(c.id,IDS[label]);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);
  assert.equal(cert.sizes.find(r=>r.size===32).maxWords,bound);
  const layout=label==='compact23'?createMixedWordLayout(g):createFixedWordLayout(g);
  const unique=label==='compact23'?createPayloadUniqueWordLayout(g):null;
  result[label]={encode(x){const r=c.run('encode',[x]).value;assert.equal(r.tag,'some');return r.value;},
   decode(t){return c.run('decode',[t]).value;},decodeFlat(t){return layout.decode(t);},
   inspectPayloadUnique(t){
    if(unique)return unique.inspect(t);
    // Control24 has a fixed layout; use its original decoder unchanged.
    const r=layout.decode(t);
    return r.tag==='some'?{status:'unique-payload',payload:r.value}:{status:'no-valid-payload'};
   }};
 }
 return result;
}
export function buildStudy(codecs,cohorts){
 assert.ok(Number.isInteger(cohorts)&&cohorts>=1&&cohorts<=100);
 const slots=[];
 for(let cohort=0;cohort<cohorts;cohort++){
  const items=Array.from({length:4},(_,i)=>{
   const payload=hash('BFL-compact23-recall-payload/1:'+cohort+':'+i);
   return {payload,texts:Object.fromEntries(labels.map(k=>[k,codecs[k].encode(payload)]))};
  });
  for(const f of assignments(cohort)){
   slots.push({slot:f.slot,cohort,items:f.items.map(({item,codec},i)=>({
    id:hash('BFL-recall-item/1:'+f.slot+':'+i).slice(0,24),position:i+1,codec,payload:items[item].payload,text:items[item].texts[codec]
   }))});
  }
 }
 return {schema:'BFL-compact23-recall-key/1',sourceRun:SOURCE,ids:IDS,cohorts,slots};
}

export function buildExpandedStudy(codecs,cohorts,design){
 assert.ok(Number.isInteger(cohorts)&&cohorts>=1&&cohorts<=100);
 const {itemCount,itemsPerParticipant}=design;
 // Calling the assignment constructor validates every supported dimension.
 balancedIncompleteAssignments(0,{itemCount,itemsPerParticipant});
 const expandedDesign={schema:'BFL-compact23-balanced-incomplete-block/1',itemCount,itemsPerParticipant,
  participantsPerCohort:8,appearancesPerItemPerCodec:4*itemsPerParticipant/itemCount,
  studySecondsPerItem:120,plannedMinutesPerParticipant:itemsPerParticipant*2};
 const slots=[];
 for(let cohort=0;cohort<cohorts;cohort++){
  const stories=Array.from({length:itemCount},(_,item)=>{
   const payload=hash('BFL-compact23-recall-expanded-payload/1:'+cohort+':'+item);
   return {payload,texts:Object.fromEntries(labels.map(codec=>[codec,codecs[codec].encode(payload)]))};
  });
  for(const form of balancedIncompleteAssignments(cohort,expandedDesign)){
   const slot='p-'+hash('BFL-compact23-recall-expanded-slot/1:'+cohort+':'+form.block+':'+form.orientation).slice(0,20);
   slots.push({slot,cohort,items:form.items.map(({item,codec,position})=>({
    id:hash('BFL-compact23-recall-expanded-item/1:'+slot+':'+(position+1)).slice(0,24),
    position:position+1,codec,payload:stories[item].payload,text:stories[item].texts[codec]
   }))});
  }
 }
 return {schema:'BFL-compact23-recall-key/1',sourceRun:SOURCE,ids:IDS,cohorts,design:expandedDesign,slots};
}

export function packets(slot){
 return {
  learning:{schema:'BFL-compact23-learning/1',slot:slot.slot,instructions:'Study each numbered synthetic story in order for 120 seconds, without copying, photographing, or saving it for later review. After each story rate coherence, familiarity and vividness from 0 to 4 or leave null. Do not revisit any story after learning. No real mnemonic or secret data.',studySecondsPerItem:120,items:slot.items.map(({id,position,text})=>({id,position,text,ratings:Object.fromEntries(criteria.map(k=>[k,null]))}))},
  recall:{schema:'BFL-compact23-recall/1',slot:slot.slot,studyEndedAt:null,recallStartedAt:null,recallEndedAt:null,followedProtocol:null,
   instructions:'At approximately 24 hours after the end of learning, without reviewing any story or using a decoder, enter each remembered story in its original order. Use an empty string if you cannot recall any words, or null if you skip the item. Record UTC times in ISO format with milliseconds and whether you followed the protocol. Copy only your earlier ratings, without revisiting the story text. No identifying details or real secrets.',
   items:slot.items.map(({id,position})=>({id,position,response:null,ratings:Object.fromEntries(criteria.map(k=>[k,null]))}))}
 };
}
function rateValid(r){return r&&Object.keys(r).sort().join(',')===[...criteria].sort().join(',')&&criteria.every(k=>r[k]===null||Number.isInteger(r[k])&&r[k]>=0&&r[k]<=4);}
function matchedDecode(r,payload){return r.tag==='some'&&r.value===payload;}
export function scoreResponse(expected,response,codecs){
 const a=words(expected.text),b=words(response);
 const exactCanonical=response===expected.text;
 const editDistance=distance(a,b);
 const valid=validFlat(response);
 const c=codecs[expected.codec];
 // Strict input and separately normalized words-only input are separate outcomes.
 // No guessing or correction, and never reward a different recovered payload.
 const strict=valid?c.decode(response):{tag:'none'};
 const loose=valid?c.decodeFlat(flat(response)):{tag:'none'};
 const score={exactCanonical,exactWords:editDistance===0,editDistance,wordErrorRate:editDistance/a.length,
  strictRecovery:matchedDecode(strict,expected.payload),wordOnlyRecovery:matchedDecode(loose,expected.payload),
  wrongPayloadAccepted:(strict.tag==='some'&&!matchedDecode(strict,expected.payload))||(loose.tag==='some'&&!matchedDecode(loose,expected.payload))};
 if(typeof c.inspectPayloadUnique==='function'){
  const r=valid?c.inspectPayloadUnique(flat(response)):{status:'invalid'};
  assert.ok(['invalid','no-valid-payload','unique-payload','payload-ambiguous','budget'].includes(r.status),'Unknown recovery status');
  if(r.status==='unique-payload')assert.equal(typeof r.payload,'string');
  // Preserve the old endpoint and wrong-acceptance definition. Never pass
  // the expected payload to the decoder or emit the candidate payload.
  score.payloadUniqueRecovery=r.status==='unique-payload'&&r.payload===expected.payload;
  score.payloadUniqueWrongAccepted=r.status==='unique-payload'&&r.payload!==expected.payload;
  score.payloadUniqueStatus=r.status;
  if(loose.tag==='some')assert.ok(r.status==='unique-payload'&&r.payload===loose.value,
   'Payload-unique route disagrees with accepted legacy route');
 }
 return score;
}
export function summarize(key,files,codecs){
 assert.equal(key.schema,'BFL-compact23-recall-key/1');assert.equal(key.sourceRun,SOURCE);assert.deepEqual(key.ids,IDS);
 assert.ok(Number.isInteger(key.cohorts)&&key.cohorts>=1&&key.cohorts<=100);
 // Rebuild the deterministic assignment and key: detect tampered assignments.
 const rebuilt=key.design?buildExpandedStudy(codecs,key.cohorts,key.design):buildStudy(codecs,key.cohorts);
 assert.deepEqual(key,rebuilt);
 const slotMap=new Map(key.slots.map(x=>[x.slot,x])),seen=new Set(),rows=[],participants=[];
 for(const file of files){
  assert.equal(file.schema,'BFL-compact23-recall/1');
  assert.ok(slotMap.has(file.slot)&&!seen.has(file.slot),'Unknown or duplicate slot');seen.add(file.slot);
  const slot=slotMap.get(file.slot);
  assert.ok([file.studyEndedAt,file.recallStartedAt,file.recallEndedAt].every(iso),'Invalid timestamp');
  const delay=(Date.parse(file.recallStartedAt)-Date.parse(file.studyEndedAt))/3600000;
  assert.ok(delay>=0&&Date.parse(file.recallEndedAt)>=Date.parse(file.recallStartedAt),'Invalid time ordering');
  assert.equal(typeof file.followedProtocol,'boolean');
  const eligible=delay>=22&&delay<=26&&file.followedProtocol;
  assert.ok(Array.isArray(file.items)&&file.items.length===slot.items.length);
  const scored=[];
  for(const [i,expected] of slot.items.entries()){
   const got=file.items[i];
   assert.equal(got.id,expected.id);assert.equal(got.position,expected.position);assert.ok(rateValid(got.ratings));
   assert.ok(got.response===null||typeof got.response==='string'&&got.response.length<=4096);
   const row={slot:file.slot,cohort:slot.cohort,itemId:expected.id,codec:expected.codec,position:expected.position,
    eligible,delayHours:delay,followedProtocol:file.followedProtocol,
    responseStatus:got.response===null?'missing':got.response===''?'blank-attempt':'attempted',
    ratings:got.ratings,result:got.response===null?null:scoreResponse(expected,got.response,codecs)};
   rows.push(row);scored.push(row);
  }
  participants.push({slot:file.slot,eligible,delayHours:delay,followedProtocol:file.followedProtocol,
   complete:scored.every(r=>r.result!==null)});
 }
 const paired=participants.filter(p=>p.eligible&&p.complete);
 const pairedIds=new Set(paired.map(p=>p.slot));
 const metrics=['exactCanonical','exactWords','strictRecovery','wordOnlyRecovery','wordErrorRate','wrongPayloadAccepted'];
 const routes=labels.map(k=>typeof codecs[k].inspectPayloadUnique==='function');
 assert.ok(routes.every(Boolean)||routes.every(x=>!x),'Both codecs must expose the additional route or neither');
 const extraRoute=routes.every(Boolean);
 if(extraRoute)metrics.push('payloadUniqueRecovery','payloadUniqueWrongAccepted');
 function byCodec(k,subset){
  const selected=subset.filter(r=>r.codec===k),attempted=selected.filter(r=>r.result!==null);
  const m={assigned:selected.length,attempted:attempted.length,missing:selected.length-attempted.length};
  for(const metric of metrics)m[metric]={denominator:attempted.length,mean:mean(attempted.map(r=>Number(r.result[metric]))),
   ...(metric==='wordErrorRate'?{}:{count:attempted.filter(r=>r.result[metric]).length})};
  m.ratings=Object.fromEntries(criteria.map(c=>{const rs=selected.map(r=>r.ratings[c]).filter(x=>x!==null);return [c,{count:rs.length,mean:mean(rs)}];}));
  return m;
 }
 const eligible=rows.filter(r=>r.eligible);
 const deltas=Object.fromEntries(metrics.map(metric=>[metric,mean(paired.map(p=>{
  const r=rows.filter(x=>x.slot===p.slot);return mean(r.filter(x=>x.codec==='compact23').map(x=>Number(x.result[metric])))-mean(r.filter(x=>x.codec==='control24').map(x=>Number(x.result[metric])));
 }))]));
 return {schema:'BFL-compact23-recall-summary/1',sourceRun:SOURCE,ids:IDS,...(key.design?{design:key.design}:{}),
  ...(extraRoute?{decoderRoutes:'legacy-and-payload-unique-v1'}:{}),plannedSlots:key.slots.length,submittedSlots:seen.size,
  missingSlots:key.slots.length-seen.size,eligibleSlots:participants.filter(p=>p.eligible).length,completeEligiblePairs:paired.length,
  allSubmitted:Object.fromEntries(labels.map(k=>[k,byCodec(k,rows)])),
  eligible:Object.fromEntries(labels.map(k=>[k,byCodec(k,eligible)])),
  completePaired:Object.fromEntries(labels.map(k=>[k,byCodec(k,eligible.filter(r=>pairedIds.has(r.slot)))])),pairedMeanDelta23Minus24:deltas,
  participants,observations:rows,warning:'De-identified item-level observations omit free-text responses and payloads. Descriptive public-fixture recall outcomes only. Timing and compliance are self-reported. Missing attempts are not counted as failures or successes; empty submitted responses are failures. Participants may infer treatment from length. No significance, security or generalisation claim.'};
}
function main(){
 const [mode,input,out,arg,...rest]=process.argv.slice(2);
 if(!out||!arg||!['prepare','score'].includes(mode))throw Error('Usage: compact23-recall.mjs prepare FROZEN_INPUT OUT COHORTS | score FROZEN_INPUT SUMMARY KEY [RECALL...]');
 const codecs=loadCodecs(input);
 if(mode==='prepare'){
  assert.equal(rest.length,0);const key=buildStudy(codecs,Number(arg));
  mkdirSync(join(out,'researcher-only'),{recursive:true});mkdirSync(join(out,'packets'),{recursive:true});
  atomicWriteJSON(join(out,'researcher-only','study-key.json'),key);
  for(const s of key.slots){
   const p=packets(s),dir=join(out,'packets',s.slot);mkdirSync(dir,{recursive:true});
   atomicWriteJSON(join(dir,'learning.json'),p.learning);atomicWriteJSON(join(dir,'recall.json'),p.recall);
  }
  console.log(JSON.stringify({slots:key.slots.length,cohorts:key.cohorts,itemsPerSlot:4}));
 }else atomicWriteJSON(out,summarize(read(arg),rest.map(read),codecs));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
