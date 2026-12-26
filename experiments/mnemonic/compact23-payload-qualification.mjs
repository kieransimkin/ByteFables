import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {compileGenome} from './functional-genome.mjs';
import {createMixedWordLayout} from './mixed-word-layout.mjs';
import {createPayloadUniqueWordLayout,resolvePayloads} from './payload-unique-word-layout.mjs';

const ID='b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117';
const hash=x=>createHash('sha256').update(x).digest('hex');
const sample=(domain,i)=>hash('BFL-compact23-qualification/1:'+domain+':32:'+i+':0');
function sampleBytes(domain,size,i){let hex='';for(let j=0;j<Math.ceil(size/32);j++)hex+=hash('BFL-compact23-qualification/1:'+domain+':'+size+':'+i+':'+j);return hex.slice(0,size*2);}
const flatten=t=>t.toLowerCase().replaceAll('.','');
const rows=[2,3].map(words=>({words,rankWords:()=>0n}));
const toy='a b c d e'.split(' ');
const valid='A b. C d e.';
assert.equal(resolvePayloads(toy,rows,()=>({tag:'none'})).status,'no-valid-payload');
assert.deepEqual(resolvePayloads(toy,rows,t=>t===valid?{tag:'some',value:'aa'}:{tag:'none'}),{status:'unique-payload',parseCount:2,validParses:1,distinctPayloads:1,payload:'aa'});
assert.equal(resolvePayloads(toy,rows,()=>({tag:'some',value:'aa'})).status,'unique-payload');
assert.equal(resolvePayloads(toy,rows,t=>({tag:'some',value:t===valid?'aa':'bb'})).status,'payload-ambiguous');
let invoked=0;
assert.equal(resolvePayloads(toy,rows,()=>{invoked++;return {tag:'some',value:'aa'};},{maxParses:1}).status,'budget');
assert.equal(invoked,0);

const [genomePath,auditPath,out]=process.argv.slice(2);
if(!out)throw Error('Usage: compact23-payload-qualification.mjs GENOME AUDIT OUTPUT');
const g=JSON.parse(readFileSync(genomePath,'utf8')),c=compileGenome(g),strict=createMixedWordLayout(g),layout=createPayloadUniqueWordLayout(g);
const auditRaw=readFileSync(auditPath),audit=JSON.parse(auditRaw);
assert.equal(c.id,ID);assert.equal(audit.id,ID);assert.equal(audit.stressRun,51983096891);assert.equal(audit.cases.length,284);
const witnesses=new Set();
for(const row of audit.cases){
 const t=flatten(row.canonical);assert.equal(strict.inspect(t).status,'ambiguous');
 assert.deepEqual(c.run('encode',[row.payload]).value,{tag:'some',value:row.canonical});
 assert.deepEqual(layout.inspect(t),{status:'unique-payload',parseCount:2,validParses:1,distinctPayloads:1,payload:row.payload});
 assert.deepEqual(layout.decode(t),{tag:'some',value:row.payload});
 const key=row.kind+':'+row.size+':'+row.index;assert.ok(!witnesses.has(key));witnesses.add(key);
}
function compositionCount(n){const d=Array(n+1).fill(0);d[0]=1;for(let i=1;i<=n;i++)d[i]=(i>=2?d[i-2]:0)+(i>=3?d[i-3]:0);return d[n];}
assert.equal(compositionCount(23),265);
assert.equal(compositionCount(24),351);
const extendedWidths={};
for(const size of [32,33,256,264]){
 const words={32:23,33:24,256:163,264:168}[size];
 const report={payloadBytes:size,wordCount:words,samples:2000,uniqueGrammar:0,ambiguousGrammar:0,uniquePayload:0,parseBudget:0,zeroPayload:0,multiplePayloads:0,maxParses:0};
 for(let i=0;i<report.samples;i++){
  const payload=sampleBytes('payload-unique-width-'+size,size,i);
  const encoded=c.run('encode',[payload]).value;
  assert.equal(encoded.tag,'some');
  const flat=flatten(encoded.value),old=strict.inspect(flat),fresh=layout.inspect(flat);
  if(old.status==='unique')report.uniqueGrammar++;
  else if(old.status==='ambiguous')report.ambiguousGrammar++;
  else throw Error('Valid encoded payload had invalid grammar');
  report.maxParses=Math.max(report.maxParses,fresh.parseCount??fresh.parseCountLowerBound??0);
  if(fresh.status==='unique-payload'){
   assert.equal(fresh.payload,payload);report.uniquePayload++;
  }else if(fresh.status==='budget')report.parseBudget++;
  else if(fresh.status==='no-valid-payload')report.zeroPayload++;
  else if(fresh.status==='payload-ambiguous')report.multiplePayloads++;
  else throw Error('Valid payload did not resolve: '+fresh.status);
 }
 assert.equal(report.uniquePayload,report.samples);
 assert.equal(report.parseBudget+report.zeroPayload+report.multiplePayloads,0);
 extendedWidths[size]=report;
}
const counts={};
function measure(type,t,flat,original){
 const a=flat?strict.decode(t):c.run('decode',[t]).value;
 const b=flat?layout.decode(t):a;
 const row=counts[type]??={count:0,oldAccepted:0,newAccepted:0,acceptedSame:0,acceptedWrong:0,newlyAccepted:0};
 row.count++;
 if(a.tag==='some')row.oldAccepted++;
 if(b.tag==='some'){
  row.newAccepted++;if(b.value===original)row.acceptedSame++;else row.acceptedWrong++;
  if(a.tag==='none')row.newlyAccepted++;
 }
 if(a.tag==='some')assert.deepEqual(b,a);
}
function canonical(clauses){return clauses.map(s=>s[0].toUpperCase()+s.slice(1)+'.').join(' ');}
for(let i=0;i<1000000;i+=50){
 const payload=sample('primary',i),text=c.run('encode',[payload]).value.value;
 const donor=c.run('encode',[sample('mutation-donor',i)]).value.value;
 const clauses=text.slice(0,-1).toLowerCase().split('. ').map(s=>s.split(' ')),words=clauses.flat();
 const replacement=flatten(donor).split(' ').find(w=>w!==words[0]);
 const changed=clauses.map(c=>[...c]);changed[0][0]=replacement;
 const j=words.findIndex((w,j)=>j>0&&w!==words[j-1]);assert.ok(j>0);
 const swapped=[...words];[swapped[j-1],swapped[j]]=[swapped[j],swapped[j-1]];
 const cs=[...clauses];[cs[0],cs[1]]=[cs[1],cs[0]];
 const tests=[
 ['substitute-canonical',canonical(changed.map(c=>c.join(' '))),false],
 ['transpose-clauses',canonical(cs.map(c=>c.join(' '))),false],
 ['substitute-word-only',[replacement,...words.slice(1)].join(' '),true],
 ['omit-word-only',words.slice(1).join(' '),true],
 ['insert-word-only',[words[0],...words].join(' '),true],
 ['transpose-word-only',swapped.join(' '),true]];
 for(const [type,t,flat] of tests)if(t!==(flat?words.join(' '):text))measure(type,t,flat,payload);
}
const sum=k=>Object.values(counts).reduce((a,r)=>a+r[k],0);
assert.equal(sum('count'),120000);assert.equal(sum('oldAccepted'),0);
const result={schema:'BFL-compact23-payload-qualification/1',id:ID,sourceRun:51985811234,auditSha256:hash(auditRaw),
 ambiguousCases:284,recoveredOriginal:284,competingPayloads:0,extendedWidths,mutationCounts:counts,
 maximumGrammarParses:{23:265,24:351},mutations:sum('count'),acceptedSame:sum('acceptedSame'),acceptedWrong:sum('acceptedWrong'),newlyAccepted:sum('newlyAccepted'),
 caveat:'Finite public fixture qualification; not global injectivity, arbitrary-error probability, or secret backup approval.'};
writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
if(result.acceptedWrong||result.acceptedSame)process.exitCode=1;
