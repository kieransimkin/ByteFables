import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {buildExpandedStudy} from '../experiments/mnemonic/compact23-recall.mjs';
import {buildAllocationManifest,validateAllocationManifest,writeAllocationBundle} from '../experiments/mnemonic/compact23-recall-allocate.mjs';

const some=value=>({tag:'some',value}),none={tag:'none'};
function fakeCodec(prefix){
 const map=new Map(),flatMap=new Map();
 return {
  encode(payload){const text=prefix+' '+[...payload].map(c=>String.fromCharCode(97+parseInt(c,16))).join('')+'.';map.set(text,payload);flatMap.set(text.toLowerCase().replaceAll('.',''),payload);return text;},
  decode(text){return map.has(text)?some(map.get(text)):none;},
  decodeFlat(text){return flatMap.has(text)?some(flatMap.get(text)):none;}
 };
}
const codecs={compact23:fakeCodec('Blue'),control24:fakeCodec('Red')};
const key=buildExpandedStudy(codecs,2,{itemCount:8,itemsPerParticipant:8});
function makeManifest(){
 let code=0;
 return buildAllocationManifest(key,{
  createdAt:'2026-12-26T20:00:00.000Z',studyKeySha256:'a'.repeat(64),
  codeFactory:()=> (++code).toString(16).toUpperCase().padStart(32,'0'),
  randomIntFn:max=>0
 });
}

test('allocation creates unique opaque tokens and a complete permutation of balanced slots',()=>{
 const result=makeManifest();
 assert.equal(result.participantCount,16);assert.equal(result.cohortCount,2);
 assert.equal(result.assignments.length,16);
 assert.equal(new Set(result.assignments.map(x=>x.participantCode)).size,16);
 assert.equal(new Set(result.assignments.map(x=>x.slot)).size,16);
 assert.deepEqual(result.assignments.reduce((a,x)=>(a[x.cohort]=(a[x.cohort]??0)+1,a),{}),{0:8,1:8});
 assert.match(result.allocationSha256,/^[a-f0-9]{64}$/);
 assert.equal(validateAllocationManifest(key,result),true);
 assert.ok(!JSON.stringify(result).includes('payload'));
 assert.ok(!JSON.stringify(result).includes('text'));
 assert.ok(!JSON.stringify(result).includes('codec'));
});

test('allocation bundle separates researcher mapping from participant packets and refuses overwrite',()=>{
 const root=mkdtempSync(join(tmpdir(),'bytefables-allocation-')),out=join(root,'bundle');
 try{
  const result=makeManifest(),written=writeAllocationBundle(key,result,out);
  assert.equal(written.participantCount,16);
  const stored=JSON.parse(readFileSync(join(out,'researcher-only','allocation-manifest.json'),'utf8'));
  assert.equal(stored.allocationSha256,result.allocationSha256);
  const codes=readdirSync(join(out,'participants'));assert.equal(codes.length,16);
  const code=codes[0],directory=join(out,'participants',code);
  assert.ok(readFileSync(join(directory,'participant-code.txt'),'utf8').includes(code));
  const learning=JSON.parse(readFileSync(join(directory,'learning.json'),'utf8'));
  const recall=JSON.parse(readFileSync(join(directory,'recall.json'),'utf8'));
  assert.equal(learning.items.length,8);assert.equal(recall.items.length,8);
  assert.ok(learning.items.every(x=>typeof x.text==='string'&&!('codec' in x)&&!('payload' in x)));
  assert.ok(recall.items.every(x=>!('text' in x)&&!('codec' in x)&&!('payload' in x)));
  assert.throws(()=>writeAllocationBundle(key,result,out),/overwrite/);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('allocation validator rejects duplicated or altered mappings',()=>{
 const result=makeManifest(),duplicate={...result,assignments:result.assignments.map(x=>({...x}))};
 duplicate.assignments[1].slot=duplicate.assignments[0].slot;
 assert.throws(()=>validateAllocationManifest(key,duplicate));
 assert.throws(()=>validateAllocationManifest(key,{...result,cohortCount:99}));
});
