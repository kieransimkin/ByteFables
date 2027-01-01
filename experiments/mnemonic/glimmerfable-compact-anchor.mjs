// Public synthetic fixture research. Never submit real wallet entropy.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileGenome} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {counts} from './glimmerfable-bass-ben-stories.mjs';
import {sceneResources,PACK,fixture} from './glimmerfable-vivid-role-objects.mjs';

const hash=x=>createHash('sha256').update(x).digest('hex');
const raw=readFileSync(new URL('./bass-ben-compact-anchors-v1.json',import.meta.url));
export const ANCHORS=JSON.parse(raw);
export const BASE_ID='b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117';
export const DOMAIN='BFL-glimmerfable-compact-anchor/1';
export const BUDGET=Object.freeze({32:30,33:31});
export const TARGET=Object.freeze({32:24,33:25});
const validPayload=x=>typeof x==='string'&&/^[0-9a-f]+$/.test(x)&&[64,66].includes(x.length);
const cap=words=>words[0][0].toUpperCase()+words[0].slice(1)+' '+words.slice(1).join(' ')+'.';
export function validateAnchors(pack=ANCHORS){
 assert.equal(pack.schema,DOMAIN);assert.equal(pack.status,'authored-research-control');
 assert.equal(pack.baseGenomeId,BASE_ID);assert.equal(pack.source,'bass-ben-universe-scenes-v1.json');
 assert.equal(pack.anchors.length,32);
 assert.deepEqual(pack.anchors.map(x=>[x.setting,x.character]),PACK.scenes.flatMap(s=>s.characters.map(c=>[s.id,c])));
 assert.equal(new Set(pack.anchors.map(a=>a.words.join(' '))).size,32);
 for(const a of pack.anchors){
  const s=PACK.scenes.find(s=>s.id===a.setting);
  assert.equal(a.words.length,3);assert.ok(a.words.every(w=>/^[a-z]+$/.test(w)));
  assert.equal(a.words[0],PACK.aliases[a.character]);assert.ok(s.verbs.includes(a.words[1])&&s.objects.includes(a.words[2]));
 }
 return true;
}
export function anchorFor(payload){
 assert.ok(validPayload(payload));return ANCHORS.anchors[Number.parseInt(payload.slice(0,2),16)>>3];
}
// The cue redundantly identifies five payload bits. It is not a new
// checksum, not independent entropy and not a change to the frozen codec.
export function createAnchorCodec(genome){
 validateAnchors();
 const base=compileGenome(genome),cert=verifyConstruction(genome);
 assert.equal(base.id,BASE_ID);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);
 assert.deepEqual(cert.sizes.slice(0,2).map(s=>[s.size,s.maxWords]),[[32,23],[33,24]]);
 const id=hash(DOMAIN+':'+BASE_ID+':'+hash(raw));
 function encode(payload){
  if(!validPayload(payload))return null;
  const out=base.run('encode',[payload]).value;
  if(out.tag!=='some')return null;
  const text=cap(anchorFor(payload).words)+' '+out.value;
  assert.equal(text.split(' ').length,payload.length===64?26:27);
  return text;
 }
 function decode(text){
  if(typeof text!=='string'||text.length>4096)return null;
  const i=text.indexOf('. ');if(i<0)return null;
  const prefix=text.slice(0,i+1),tail=text.slice(i+2);
  if(!ANCHORS.anchors.some(a=>cap(a.words)===prefix))return null;
  const result=base.run('decode',[tail]).value;
  if(result.tag!=='some'||!validPayload(result.value))return null;
  if(prefix!==cap(anchorFor(result.value).words)||encode(result.value)!==text)return null;
  return result.value;
 }
 return Object.freeze({id,encode,decode});
}
export function densityAudit(){
 const dp=counts(sceneResources(),85);
 return [32,33].map(bytes=>{
  const target=1n<<BigInt(8*(bytes+4)),minimum=dp.findIndex((n,i)=>i>=(bytes===32?1:84)&&n>=target);
  return {bytes,frameBits:8*(bytes+4),targetWords:TARGET[bytes],ceiling:BUDGET[bytes],adventureMinimumWords:minimum,
   adventureCapacityAtCeiling:dp[BUDGET[bytes]].toString(),adventureMeetsCeiling:dp[BUDGET[bytes]]>=target,
   anchorControlWords:bytes===32?26:27,anchorControlMeetsCeiling:true,finalModelEligible:false};
 });
}
function main(){
 const [input,out]=process.argv.slice(2);assert.ok(input&&out&&process.argv.length===4);
 const codec=createAnchorCodec(JSON.parse(readFileSync(input,'utf8')));
 const rows=[];
 for(const bytes of [32,33])for(let index=0;index<64;index++){
  // Cycle every cue twice at each width, with independent public fixture tails.
  const original=fixture(bytes,index),payload=((index%32)*8+(parseInt(original.slice(0,2),16)&7)).toString(16).padStart(2,'0')+original.slice(2);
  const text=codec.encode(payload),a=anchorFor(payload);assert.equal(codec.decode(text),payload);
  const tail=text.slice(text.indexOf('. ')+2),other=ANCHORS.anchors[(index+1)%32];
  assert.equal(codec.decode(tail),null);assert.equal(codec.decode(cap(other.words)+' '+tail),null);
  rows.push({bytes,index,words:text.split(' ').length,setting:a.setting,character:a.character,textSha256:hash(text)});
 }
 const observed=[32,33].map(bytes=>{
  const g=rows.filter(x=>x.bytes===bytes);
  return {bytes,witnesses:g.length,words:g[0].words,characters:new Set(g.map(x=>x.character)).size,settings:new Set(g.map(x=>x.setting)).size,anchors:new Set(g.map(x=>x.character+'@'+x.setting)).size};
 });
 assert.ok(observed.every(x=>x.witnesses===64&&x.characters===10&&x.settings===8&&x.anchors===32));
 const report={schema:DOMAIN,id:codec.id,baseId:BASE_ID,anchorSha256:hash(raw),density:densityAudit(),observed,rows,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Redundant three-word cue plus unchanged generic frozen tail. Punctuation required in this control. No full-story theme, no additional entropy, no new security or recall claim.'};
 mkdirSync(out);writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({density:report.density,observed},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
