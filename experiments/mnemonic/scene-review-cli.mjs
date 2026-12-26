// Offline blinded public sentence ratings. Never accept mnemonic payloads.
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';

export const REVIEW_CRITERIA=Object.freeze(['naturalness','vividness','distinctiveness']);
const hash=x=>createHash('sha256').update(x).digest('hex'),isDigest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const pseudonym=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/.test(x);
const read=p=>JSON.parse(readFileSync(p,'utf8'));
function ratingsValid(value,empty=false){
 return value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===[...REVIEW_CRITERIA].sort().join(',')&&
  REVIEW_CRITERIA.every(k=>value[k]===null||!empty&&Number.isInteger(value[k])&&value[k]>=0&&value[k]<=4);
}
export function validateTasks(tasks){
 if(tasks?.schema!=='BFL-scene-blind-review/0'||!isDigest(tasks.provenance?.packSha256)||typeof tasks.instructions!=='string'||!Array.isArray(tasks.rows)||!tasks.rows.length||tasks.rows.length>128)throw Error('Invalid blind scene task file');
 const ids=new Set(),texts=new Set();
 for(const r of tasks.rows){
  if(!r||typeof r.text!=='string'||!/^[A-Z][a-z]* [a-z]+\.$/.test(r.text)||r.text.length>130||r.id!==hash('BFL-scene-review-text-v0:'+r.text).slice(0,24)||ids.has(r.id)||texts.has(r.text)||!ratingsValid(r.ratings,true)||r.comment!=='')throw Error('Invalid blind scene task row');
  ids.add(r.id);texts.add(r.text);
 }
 return tasks;
}
export function createVotes(tasks,tasksSha256,rater){
 validateTasks(tasks);
 if(!isDigest(tasksSha256)||!pseudonym(rater))throw Error('Use a nonidentifying alphanumeric reviewer pseudonym');
 return {schema:'BFL-scene-votes/0',packSha256:tasks.provenance.packSha256,tasksSha256,rater,rows:[]};
}
export function validateVotes(votes,tasks,tasksSha256){
 validateTasks(tasks);
 if(votes?.schema!=='BFL-scene-votes/0'||!isDigest(tasksSha256)||votes.tasksSha256!==tasksSha256||votes.packSha256!==tasks.provenance.packSha256||!pseudonym(votes.rater)||!Array.isArray(votes.rows)||votes.rows.length>tasks.rows.length)throw Error('Vote/task provenance mismatch');
 const ids=new Set(tasks.rows.map(r=>r.id)),seen=new Set();
 for(const r of votes.rows){
  if(!r||!ids.has(r.id)||seen.has(r.id)||!ratingsValid(r.ratings)||typeof r.comment!=='string'||r.comment.length>1000)throw Error('Invalid scene vote');
  seen.add(r.id);
 }
 return votes;
}
export function parseRatings(text){
 const s=text.trim().toLowerCase();
 if(s==='s')return Object.fromEntries(REVIEW_CRITERIA.map(k=>[k,null]));
 if(s==='q')return null;
 const ws=s.split(/\s+/);
 if(ws.length!==3||ws.some(w=>!/^[0-4?]$/.test(w)))throw Error('Enter three scores (0–4 or ?), s to skip, or q to save and quit');
 return Object.fromEntries(REVIEW_CRITERIA.map((k,i)=>[k,ws[i]==='?'?null:Number(ws[i])]));
}
export function summarizeVotes(tasks,tasksSha256,key,files){
 validateTasks(tasks);
 if(key?.schema!=='BFL-scene-review-key/0'||key.provenance?.tasksSha256!==tasksSha256||key.provenance.packSha256!==tasks.provenance.packSha256||key.provenance.perProfile!==16||!Array.isArray(key.rows)||key.rows.length!==tasks.rows.length)throw Error('Review key/task provenance mismatch');
 const ids=new Set(tasks.rows.map(r=>r.id)),seen=new Set(),profiles=new Map();
 for(const r of key.rows){
  if(!ids.has(r.id)||seen.has(r.id)||!Array.isArray(r.assignments)||!r.assignments.length||r.assignments.length>8)throw Error('Invalid review key row');
  seen.add(r.id);const assigned=new Set();
  for(const a of r.assignments){
   if(!/^corpus-absurd-valency-compact-[a-z0-9-]+$/.test(a.profile)||typeof a.rank!=='string'||!/^(?:0|[1-9][0-9]*)$/.test(a.rank)||assigned.has(a.profile))throw Error('Invalid review assignment');
   assigned.add(a.profile);if(!profiles.has(a.profile))profiles.set(a.profile,new Map());
   const m=profiles.get(a.profile);if(m.has(a.rank))throw Error('Duplicate sampled rank');m.set(a.rank,r.id);
  }
 }
 if(profiles.size!==8||[...profiles.values()].some(m=>m.size!==16))throw Error('Incomplete balanced review key');
 if(!Array.isArray(files)||!files.length||files.length>1000)throw Error('Expected 1–1000 vote files');
 const raters=new Set(),perText=new Map(tasks.rows.map(r=>[r.id,Object.fromEntries(REVIEW_CRITERIA.map(k=>[k,[]]))]));
 for(const file of files){
  validateVotes(file,tasks,tasksSha256);
  if(raters.has(file.rater))throw Error('Duplicate reviewer pseudonym');
  raters.add(file.rater);
  for(const r of file.rows)for(const k of REVIEW_CRITERIA)if(r.ratings[k]!==null)perText.get(r.id)[k].push(r.ratings[k]);
 }
 const result=[];
 for(const [profile,ranks] of [...profiles].sort(([a],[b])=>a.localeCompare(b))){
  const criteria={};
  for(const k of REVIEW_CRITERIA){
   const votes=[...ranks.values()].map(id=>perText.get(id)[k]).filter(xs=>xs.length);
   const means=votes.map(xs=>xs.reduce((a,b)=>a+b,0)/xs.length);
   criteria[k]={ratedClauses:means.length,ratings:votes.reduce((n,x)=>n+x.length,0),meanOfClauseMeans:means.length?means.reduce((a,b)=>a+b,0)/means.length:null};
  }
  result.push({profile,sampledClauses:ranks.size,criteria});
 }
 return {schema:'BFL-scene-review-summary/0',packSha256:tasks.provenance.packSha256,tasksSha256,reviewers:raters.size,profiles:result,
  warning:'Subjective ordinal ratings, not memory outcomes. Equal weight per rated clause; cross-profile duplicates and repeated raters are dependent. No significance or generalisation claim.'};
}
async function main(){
 const [mode,taskPath,filePath,...rest]=process.argv.slice(2);
 if(!['label','summary'].includes(mode)||!taskPath||!filePath||!rest.length)throw Error('Usage: scene-review-cli.mjs label TASKS VOTES PSEUDONYM | summary TASKS KEY VOTES [VOTES...]');
 const raw=readFileSync(taskPath),digest=hash(raw),tasks=validateTasks(JSON.parse(raw.toString('utf8')));
 if(mode==='summary'){
  console.log(JSON.stringify(summarizeVotes(tasks,digest,read(filePath),rest.map(read)),null,2));return;
 }
 if(rest.length!==1||resolve(taskPath)===resolve(filePath))throw Error('Use a separate vote filename and one pseudonym');
 const rater=rest[0],votes=existsSync(filePath)?validateVotes(read(filePath),tasks,digest):createVotes(tasks,digest,rater);
 if(votes.rater!==rater)throw Error('Vote reviewer mismatch');
 if(!existsSync(filePath))atomicWriteJSON(filePath,votes);
 const done=new Set(votes.rows.map(r=>r.id));
 const rl=createInterface({input:process.stdin,output:process.stdout});
 try{
  console.log(tasks.instructions);console.log('Use a pseudonym only. Avoid private information in comments. Ratings: naturalness vividness distinctiveness. Example: 4 3 2. ? = unsure, s = skip, q = save and quit.');
  for(const task of tasks.rows){
   if(done.has(task.id))continue;
   console.log('\n'+(votes.rows.length+1)+'/'+tasks.rows.length+': '+task.text);
   let ratings;
   while(true){const answer=await rl.question('Ratings: ');try{ratings=parseRatings(answer);break;}catch(e){console.log(e.message);}}
   if(ratings===null)break;
   const comment=ratings&&REVIEW_CRITERIA.every(k=>ratings[k]===null)?'':(await rl.question('Optional comment: ')).slice(0,1000);
   votes.rows.push({id:task.id,ratings,comment});
   validateVotes(votes,tasks,digest);atomicWriteJSON(filePath,votes);
  }
  console.log('Saved '+votes.rows.length+' of '+tasks.rows.length+' review rows.');
 }finally{rl.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
