// Local, atomic, digest-checked research checkpoints. No secret inputs.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, openSync, writeFileSync, fsyncSync, closeSync, renameSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const hash=s=>createHash('sha256').update(s).digest('hex');
const MAX_BYTES=128*1024*1024;
export function engineFingerprint(){
 const dir=dirname(fileURLToPath(import.meta.url)),h=createHash('sha256');
 // Bind all experiment modules and data; deliberately fail closed after code
 // changes. Training model bytes are additionally bound in session state.
 for(const name of readdirSync(dir).filter(n=>/\.(mjs|json)$/.test(n)).sort()){
  const b=readFileSync(join(dir,name));h.update(name+'\0'+b.length+'\0').update(b);
 }
 return h.digest('hex');
}
export function checkpointEnvelope(state,fingerprint=engineFingerprint()){
 const payload=JSON.stringify(state);
 return {schema:'BFL-checkpoint-envelope/1',engine:fingerprint,sha256:hash(payload),state};
}
export function parseCheckpoint(raw,fingerprint=engineFingerprint()){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>MAX_BYTES)throw Error('Checkpoint exceeds size limit');
 const data=JSON.parse(raw);
 if(data?.schema!=='BFL-checkpoint-envelope/1'||data.engine!==fingerprint)throw Error('Checkpoint engine version mismatch');
 if(data.sha256!==hash(JSON.stringify(data.state)))throw Error('Checkpoint checksum mismatch');
 return data.state;
}
export function loadCheckpoint(path){
 if(statSync(path).size>MAX_BYTES)throw Error('Checkpoint exceeds size limit');
 return parseCheckpoint(readFileSync(path,'utf8'));
}
export function saveCheckpoint(path,state,fingerprint=engineFingerprint()){
 const raw=JSON.stringify(checkpointEnvelope(state,fingerprint))+'\n';
 if(Buffer.byteLength(raw)>MAX_BYTES)throw Error('Checkpoint exceeds size limit');
 const temp=path+'.tmp-'+process.pid+'-'+Date.now();let fd;
 try{
  fd=openSync(temp,'wx',0o600);writeFileSync(fd,raw,'utf8');fsyncSync(fd);closeSync(fd);fd=undefined;
  renameSync(temp,path);
 }catch(e){
  if(fd!==undefined)closeSync(fd);
  try{unlinkSync(temp);}catch{}
  throw e;
 }
}
