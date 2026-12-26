// Cryptographically random participant-code to balanced study-slot allocation.
// Writes local participant packages and a researcher-only allocation manifest.
// Never uploads participant materials or personal identifiers.
import assert from 'node:assert/strict';
import {createHash,randomBytes,randomInt} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {buildExpandedStudy,loadCodecs,packets} from './compact23-recall.mjs';

const CODE=/^[A-F0-9]{32}$/;
const sha256=value=>createHash('sha256').update(value).digest('hex');

function unsignedManifest(manifest){
 return {schema:manifest.schema,createdAt:manifest.createdAt,algorithm:manifest.algorithm,
  studyKeySha256:manifest.studyKeySha256,participantCount:manifest.participantCount,
  cohortCount:manifest.cohortCount,design:manifest.design,assignments:manifest.assignments};
}

export function buildAllocationManifest(key,{
 randomIntFn=max=>randomInt(max),
 codeFactory=()=>randomBytes(16).toString('hex').toUpperCase(),
 createdAt=new Date().toISOString(),
 studyKeySha256='0'.repeat(64)
}={}){
 assert.equal(key?.schema,'BFL-compact23-recall-key/1');
 assert.ok(Number.isInteger(key.cohorts)&&key.cohorts>=1&&key.cohorts<=100);
 assert.equal(key.design?.schema,'BFL-compact23-balanced-incomplete-block/1');
 assert.equal(key.design?.participantsPerCohort,8);
 assert.equal(key.design?.itemCount,8,'Allocator is qualified for the 8-story bank');
 assert.equal(key.design?.itemsPerParticipant,8,'Allocator is qualified for 8 stories per participant');
 assert.ok(Array.isArray(key.slots)&&key.slots.length===key.cohorts*8);
 assert.ok(Number.isFinite(Date.parse(createdAt)));
 assert.match(studyKeySha256,/^[a-f0-9]{64}$/);
 const slotIds=new Set(),counts=new Map();
 for(const slot of key.slots){
  assert.equal(typeof slot.slot,'string');assert.ok(!slotIds.has(slot.slot),'Duplicate study slot');
  assert.ok(Number.isInteger(slot.cohort)&&slot.cohort>=0&&slot.cohort<key.cohorts);
  assert.equal(slot.items?.length,8);
  slotIds.add(slot.slot);counts.set(slot.cohort,(counts.get(slot.cohort)??0)+1);
 }
 for(let cohort=0;cohort<key.cohorts;cohort++)assert.equal(counts.get(cohort),8);
 const codes=Array.from({length:key.slots.length},()=>codeFactory());
 assert.ok(codes.every(code=>typeof code==='string'&&CODE.test(code)),
  'Participant codes must be 128-bit uppercase hexadecimal tokens');
 assert.equal(new Set(codes).size,codes.length,'Participant-code generator returned a duplicate');
 const shuffled=[...key.slots];
 for(let i=shuffled.length-1;i>0;i--){
  const j=randomIntFn(i+1);
  assert.ok(Number.isInteger(j)&&j>=0&&j<=i,'Random index source returned an invalid index');
  [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
 }
 const assignments=codes.map((participantCode,index)=>({
  participantCode,slot:shuffled[index].slot,cohort:shuffled[index].cohort
 }));
 const unsigned={schema:'BFL-compact23-allocation/1',createdAt,
  algorithm:'Node.js crypto.randomInt Fisher-Yates; participant tokens from crypto.randomBytes(16); v1',
  studyKeySha256,participantCount:assignments.length,cohortCount:key.cohorts,
  design:key.design,assignments};
 return {...unsigned,allocationSha256:sha256(JSON.stringify(unsigned))};
}

export function validateAllocationManifest(key,manifest){
 assert.equal(manifest?.schema,'BFL-compact23-allocation/1');
 assert.ok(Number.isFinite(Date.parse(manifest.createdAt)));
 assert.equal(manifest.algorithm,'Node.js crypto.randomInt Fisher-Yates; participant tokens from crypto.randomBytes(16); v1');
 assert.match(manifest.studyKeySha256,/^[a-f0-9]{64}$/);
 assert.equal(manifest.participantCount,key.slots.length);
 assert.equal(manifest.cohortCount,key.cohorts);
 assert.deepEqual(manifest.design,key.design);
 assert.ok(Array.isArray(manifest.assignments)&&manifest.assignments.length===key.slots.length);
 const slots=new Map(key.slots.map(slot=>[slot.slot,slot]));
 const seenCodes=new Set(),seenSlots=new Set();
 for(const assignment of manifest.assignments){
  assert.ok(CODE.test(assignment.participantCode),'Invalid participant token');
  assert.ok(!seenCodes.has(assignment.participantCode),'Duplicate participant token');
  assert.ok(slots.has(assignment.slot),'Allocation references an unknown slot');
  assert.ok(!seenSlots.has(assignment.slot),'A study slot was allocated more than once');
  assert.equal(assignment.cohort,slots.get(assignment.slot).cohort);
  seenCodes.add(assignment.participantCode);seenSlots.add(assignment.slot);
 }
 assert.equal(seenSlots.size,key.slots.length,'Allocation must cover every planned slot exactly once');
 assert.equal(manifest.allocationSha256,sha256(JSON.stringify(unsignedManifest(manifest))),
  'Allocation manifest digest mismatch');
 return true;
}

export function writeAllocationBundle(key,manifest,outDir){
 validateAllocationManifest(key,manifest);
 assert.equal(typeof outDir,'string');assert.ok(outDir.length>0);
 assert.ok(!existsSync(outDir),'Refusing to overwrite an existing allocation directory');
 const slots=new Map(key.slots.map(slot=>[slot.slot,slot]));
 mkdirSync(outDir,{recursive:true});
 mkdirSync(join(outDir,'researcher-only'),{recursive:true});
 mkdirSync(join(outDir,'participants'),{recursive:true});
 for(const assignment of manifest.assignments){
  const directory=join(outDir,'participants',assignment.participantCode);
  mkdirSync(directory);
  const participantPackets=packets(slots.get(assignment.slot));
  writeFileSync(join(directory,'participant-code.txt'),
   'Participant code: '+assignment.participantCode+'\nKeep this code. It identifies your study packet and is needed if you contact the research team to withdraw.\n',
   {flag:'wx',mode:0o600});
  atomicWriteJSON(join(directory,'learning.json'),participantPackets.learning);
  atomicWriteJSON(join(directory,'recall.json'),participantPackets.recall);
 }
 atomicWriteJSON(join(outDir,'researcher-only','allocation-manifest.json'),manifest);
 return {participantCount:manifest.participantCount,cohortCount:manifest.cohortCount,
  allocationSha256:manifest.allocationSha256};
}

function main(){
 const [frozenInput,keyPath,outDir]=process.argv.slice(2);
 if(!frozenInput||!keyPath||!outDir)
  throw Error('Usage: compact23-recall-allocate.mjs FROZEN_INPUT STUDY_KEY.json NEW_OUTPUT_DIR');
 const codecs=loadCodecs(frozenInput),key=JSON.parse(readFileSync(keyPath,'utf8'));
 assert.deepEqual(key,buildExpandedStudy(codecs,key.cohorts,key.design),
  'Study key does not match the frozen codec pair and deterministic design');
 const manifest=buildAllocationManifest(key,{studyKeySha256:sha256(readFileSync(keyPath))});
 const result=writeAllocationBundle(key,manifest,outDir);
 console.log(JSON.stringify({...result,outputDirectory:outDir,
  warning:'Local coded participant packages created. No recruitment, consent, ethics approval or distribution is performed.'}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
