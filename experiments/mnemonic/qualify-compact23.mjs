// Frozen public-test qualification; never supply wallet or secret data.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {compileGenome,SIZES} from './functional-genome.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {createMixedWordLayout} from './mixed-word-layout.mjs';
import {storyStructure} from './structured-layout.mjs';
import {unpackGenome} from './genome-archive.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
import {trainDefaultQuality,scoreGenomeQuality} from './quality-fitness.mjs';

const ID='b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117';
const RUN=51981473040, SHARDS=20, PER=50000, OTHER_PER=100;
const bounds=[23,24,163,168];
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const sample=(domain,size,i)=>Buffer.concat(Array.from({length:Math.ceil(size/32)},(_,j)=>Buffer.from(hash('BFL-compact23-qualification/1:'+domain+':'+size+':'+i+':'+j),'hex'))).subarray(0,size).toString('hex');
const flatten=t=>t.toLowerCase().replaceAll('.','');
function canonical(clauses){return clauses.map(s=>s[0].toUpperCase()+s.slice(1)+'.').join(' ');}
function mutations(text,other){
 const clauses=text.slice(0,-1).toLowerCase().split('. ').map(s=>s.split(' '));
 const words=clauses.flat(), replacement=flatten(other).split(' ').find(w=>w!==words[0]);
 const changed=clauses.map(c=>[...c]);changed[0][0]=replacement;
 const flat=words.join(' ');
 const i=words.findIndex((w,i)=>i>0&&w!==words[i-1]);assert.ok(i>0);
 const swapped=[...words];[swapped[i-1],swapped[i]]=[swapped[i],swapped[i-1]];
 const clauseSwap=[...clauses];[clauseSwap[0],clauseSwap[1]]=[clauseSwap[1],clauseSwap[0]];
 return [
  ['substitute-canonical',canonical(changed.map(c=>c.join(' '))),false],
  ['transpose-clauses',canonical(clauseSwap.map(c=>c.join(' '))),false],
  ['substitute-word-only',[replacement,...words.slice(1)].join(' '),true],
  ['omit-word-only',words.slice(1).join(' '),true],
  ['insert-word-only',[words[0],...words].join(' '),true],
  ['transpose-word-only',swapped.join(' '),true]
 ].filter(([,t,f])=>t!==(f?flat:text));
}
const [mode,input,out,shardArg]=process.argv.slice(2);
if(!input||!out||!['shard','aggregate'].includes(mode))throw Error('Usage: qualify-compact23.mjs shard INPUT_ARTIFACT OUT SHARD | aggregate REPORT_DIR OUT');
mkdirSync(out,{recursive:true});
if(mode==='aggregate'){
 const reports=readdirSync(input).filter(x=>x.startsWith('compact23-shard-')).map(x=>read(join(input,x,'report.json')));
 assert.equal(reports.length,SHARDS);
 reports.sort((a,b)=>a.shard-b.shard);
 const golden=reports[0].goldenSha256;
 const totals={primary:0,other:0,unique:0,ambiguous:0,mutations:0,acceptedWrong:0,acceptedSame:0};
 for(const [i,r] of reports.entries()){
  assert.equal(r.shard,i);assert.equal(r.status,'passed');assert.equal(r.id,ID);assert.equal(r.sourceRun,RUN);
  assert.equal(r.primaryStart,i*PER);assert.equal(r.primaryEnd,(i+1)*PER);assert.equal(r.primary,PER);
  assert.equal(r.other,OTHER_PER*3);assert.equal(r.goldenSha256,golden);
  assert.equal(r.unique+r.ambiguous,r.primary+r.other+r.boundary+r.bitFlips);
  assert.equal(r.acceptedWrong+r.acceptedSame,0);
  for(const k of Object.keys(totals))totals[k]+=r[k];
 }
 assert.equal(totals.primary,1000000);
 assert.equal(reports[0].bitFlips,SIZES.reduce((a,b)=>a+8*b,0));
 const summary={schema:'BFL-compact23-summary/1',status:'passed',id:ID,sourceRun:RUN,goldenSha256:golden,totals,
  ambiguityRate:totals.ambiguous/(totals.unique+totals.ambiguous),shards:reports,
  caveat:'Empirical synthetic test coverage only; no universal punctuation-free guarantee, human recall result, authentication or secret-backup approval.'};
 atomicWriteJSON(join(out,'summary.json'),summary);console.log(JSON.stringify({status:summary.status,totals,goldenSha256:golden}));
}else{
 const shard=Number(shardArg);assert.ok(Number.isInteger(shard)&&shard>=0&&shard<SHARDS);
 const report={schema:'BFL-compact23-shard/1',status:'running',id:ID,sourceRun:RUN,shard,node:process.version,platform:process.platform,arch:process.arch,
  primaryStart:shard*PER,primaryEnd:(shard+1)*PER,primary:0,other:0,boundary:0,bitFlips:0,unique:0,ambiguous:0,mutations:0,acceptedWrong:0,acceptedSame:0,
  bySize:{},mutationTypes:{},timingMs:{encode:0,decode:0,inspect:0,wordDecode:0},peakRssBytes:0};
 let current=null;
 function save(){report.peakRssBytes=process.resourceUsage().maxRSS*1024;atomicWriteJSON(join(out,'report.json'),report);}
 function timed(k,fn){const t=performance.now();try{return fn();}finally{report.timingMs[k]+=performance.now()-t;}}
 save();
 try{
  const prior=read(join(input,'report.json')),genome=read(join(input,'minimized-mixed.genome.json'));
  const selected=prior.candidates.find(x=>x.name==='minimized-mixed');
  assert.equal(selected.id,ID);assert.equal(selected.qualification.status,'reference-qualified');assert.equal(prior.failures.length,0);
  const c=compileGenome(genome),cert=verifyConstruction(genome),layout=createMixedWordLayout(genome);
  assert.equal(c.id,ID);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);
  assert.equal(cert.scheme,'mixed-width-distinct-permutation+spread');
  assert.deepEqual(cert.sizes.map(s=>s.size),SIZES);assert.deepEqual(cert.sizes.map(s=>s.maxWords),bounds);
  report.genomeSha256=hash(canonicalJSON(genome));report.packSha256=prior.provenance.packSha256;
  report.certificate=cert;
  const archive=read(join(input,'minimized-mixed.archive.json'));
  assert.equal(canonicalJSON(unpackGenome(archive)),canonicalJSON(genome));
  function encode(x){const r=c.run('encode',[x]).value;assert.equal(r.tag,'some');return r.value;}
  function decode(t){return c.run('decode',[t]).value;}
  function check(x,kind){
   current={kind,payload:x};
   const text=timed('encode',()=>encode(x));current.text=text;
   assert.deepEqual(timed('decode',()=>decode(text)),{tag:'some',value:x});
   const s=storyStructure(text),size=x.length/2;
   assert.equal(s.words,bounds[SIZES.indexOf(size)]);assert.equal(s.duplicateClauseFraction,0);
   const flat=flatten(text),r=timed('inspect',()=>layout.inspect(flat));
   const d=timed('wordDecode',()=>layout.decode(flat));
   const stats=report.bySize[size]??={count:0,unique:0,ambiguous:0,distinctWordSum:0,charactersSum:0};
   if(r.status==='unique'){
    assert.equal(r.canonical,text);assert.deepEqual(d,{tag:'some',value:x});report.unique++;stats.unique++;
   }else{
    assert.equal(r.status,'ambiguous');assert.equal(d.tag,'none');report.ambiguous++;stats.ambiguous++;
   }
   stats.count++;stats.distinctWordSum+=s.distinctWordFraction;stats.charactersSum+=s.characters;
   report[kind]++;return text;
  }
  // Identical golden-vector corpus on every independent process, including
  // different Node versions in CI. This is reproducibility, not an independent implementation.
  const vectors=SIZES.flatMap(size=>['00'.repeat(size),'ff'.repeat(size),sample('golden',size,0)].map(payload=>{
   const text=encode(payload);assert.deepEqual(decode(text),{tag:'some',value:payload});return {size,payload,text};
  }));
  report.goldenSha256=hash(canonicalJSON(vectors));atomicWriteJSON(join(out,'vectors.json'),{id:ID,vectors});
  if(shard===0){
   for(const size of SIZES){
    for(const x of ['00','ff','aa','55'].map(b=>b.repeat(size)))check(x,'boundary');
    const base=Buffer.from(sample('bitflip',size,0),'hex'),original=encode(base.toString('hex'));
    for(let bit=0;bit<size*8;bit++){
     const b=Buffer.from(base);b[bit>>3]^=1<<(bit%8);
     assert.notEqual(check(b.toString('hex'),'bitFlips'),original);
    }
   }
  }
  for(let i=report.primaryStart;i<report.primaryEnd;i++){
   const x=sample('primary',32,i),t=check(x,'primary');
   if(i%50===0){
    const other=encode(sample('mutation-donor',32,i));
    for(const [type,mutated,flat] of mutations(t,other)){
     current={kind:'mutation',type,payload:x,text:t,mutated};
     const r=flat?layout.decode(mutated):decode(mutated);
     const m=report.mutationTypes[type]??={count:0,rejected:0,acceptedWrong:0,acceptedSame:0};
     m.count++;report.mutations++;
     if(r.tag==='none')m.rejected++;
     else if(r.value===x){m.acceptedSame++;report.acceptedSame++;}
     else{m.acceptedWrong++;report.acceptedWrong++;}
     assert.equal(r.tag,'none','Unexpected acceptance of edited text');
    }
   }
   if(report.primary%1000===0){save();console.log(JSON.stringify({shard,primary:report.primary,unique:report.unique,ambiguous:report.ambiguous}));}
  }
  for(const size of SIZES.slice(1))for(let i=0;i<OTHER_PER;i++)check(sample('other',size,shard*OTHER_PER+i),'other');
  if(shard===0){
   const fixtures=Array.from({length:128},(_,i)=>sample('quality',i%2?33:32,i));
   const tasks=fixtures.map((x,i)=>({id:hash('BFL-compact23-review:'+i).slice(0,24),text:encode(x),ratings:{coherence:null,familiarity:null,vividness:null,recall:null}}));
   atomicWriteJSON(join(out,'blind-review.json'),{instructions:'Rate coherence, familiarity and vividness independently. Actual delayed recall requires a separately administered blinded experiment; leave recall null until measured. Public synthetic stories only.',rows:tasks});
   const {model,datasetSha256}=trainDefaultQuality();
   model.lexicalEvidence=read(join(input,'compound-evidence.json'));
   report.quality={datasetSha256,evidenceSha256:hash(readFileSync(join(input,'compound-evidence.json'))),proxyOnly:true,
    ...scoreGenomeQuality(genome,model,fixtures,['coherent','familiarity','vivid'])};
  }
  report.status='passed';current=null;save();
 }catch(e){report.status='failed';report.failure={message:String(e.stack??e),fixture:current};save();throw e;}
}
