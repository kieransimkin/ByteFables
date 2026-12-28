// Public-only narrative review bridge. No calls to a model or participant.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,statSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {BANK_SHA,reviewDigest} from './audit-reviewed-paraphrases.mjs';
import {describeOrder} from './narrative-order-constraints.mjs';

const hash=s=>createHash('sha256').update(s).digest('hex');
const labels=['a_before_b','b_before_a','either','uncertain'];
const codecs=['compact23','control24'];
const canon=s=>s.toLowerCase().trim().replace(/\s+/g,' ');
const orderByHash=(xs,key)=>[...xs].sort((a,b)=>hash(key(a)).localeCompare(hash(key(b))));

export function prepareNarrativeOrder(bank,split){
 assert.ok(['screen','holdout'].includes(split));
 assert.equal(bank.schema,'BFL-paraphrase-bank/1');assert.equal(bank.sourceRun,51981473040);
 assert.equal(bank.groups.length,32);
 const items=[],records=[],excluded=[],ids=new Set(),counts={screen:0,holdout:0};
 for(const g of bank.groups){
  assert.ok(typeof g.groupId==='string'&&/^[a-f0-9]{24}$/.test(g.groupId)&&!ids.has(g.groupId));ids.add(g.groupId);
  assert.ok(Object.hasOwn(counts,g.split));counts[g.split]++;
  assert.deepEqual(g.stories.map(s=>s.codec).sort(),[...codecs].sort());
  if(g.split!==split)continue;
  for(const s of g.stories){
   const clauses=s.story.split('.').map(x=>x.trim()).filter(Boolean);
   assert.ok(clauses.length>=2&&clauses.length<=16&&clauses.every(c=>/^[A-Za-z]+(?: [A-Za-z]+)*$/.test(c)),'Unsupported public story format');
   // Equal textual clauses cannot be distinguished by a reviewer without
   // revealing positions. Exclude explicitly, never pretend they are distinct.
   if(new Set(clauses.map(canon)).size!==clauses.length){excluded.push({groupId:g.groupId,codec:s.codec,reason:'duplicate-clause'});continue;}
   const storyId=hash('BFL-order-review-story/1:'+g.groupId+':'+s.codec);
   const shuffled=orderByHash(clauses.map((text,i)=>({text,i})),x=>storyId+':'+x.i);
   const display=shuffled.map((x,i)=>({id:String.fromCharCode(65+i),text:x.text+'.'}));
   const original=clauses.map((_,i)=>shuffled.findIndex(x=>x.i===i));
   const pairs=[];
   for(let a=0;a<display.length;a++)for(let b=a+1;b<display.length;b++){
    const id=hash('BFL-order-review-pair/1:'+storyId+':'+a+':'+b);
    pairs.push({id,a:display[a].id,b:display[b].id});
   }
   const item={id:storyId,clauses:display,pairs:orderByHash(pairs,p=>p.id)};
   items.push(item);
   records.push({id:storyId,groupId:g.groupId,codec:s.codec,original});
  }
 }
 assert.deepEqual(counts,{screen:8,holdout:24});
 const packet={schema:'BFL-narrative-order-review/1',instructions:'The clauses are shuffled. For each pair, judge whether the stated events and their plausible shared context require A before B, B before A, permit either order, or are uncertain. Do not infer a hidden encoded order, and do not invent connecting events. If a causal or temporal relation is not supported, do not force one. Consider the other shuffled clauses only as context. Label: a_before_b, b_before_a, either, uncertain.',items:orderByHash(items,x=>x.id)};
 return {packet,privateIndex:{schema:'BFL-narrative-order-index/1',split,packetSha256:reviewDigest(packet),records,excluded}};
}

export function auditNarrativeOrder(bank,split,packet,reviews){
 const expected=prepareNarrativeOrder(bank,split),pin=expected.privateIndex.packetSha256;
 assert.equal(reviewDigest(packet),pin,'Packet is not the frozen split');
 assert.ok(Array.isArray(reviews)&&reviews.length>=2&&reviews.length<=16,'Require at least two declared independent reviewers');
 const pairs=new Set(packet.items.flatMap(s=>s.pairs.map(p=>p.id))),names=new Set(),votes=[];
 for(const r of reviews){
  assert.ok(typeof r.reviewerId==='string'&&r.reviewerId.trim()&&!names.has(r.reviewerId),'Duplicate reviewer');names.add(r.reviewerId);
  assert.equal(r.packetSha256,pin);
  assert.ok(Array.isArray(r.ratings)&&r.ratings.length<=pairs.size);
  const rows=new Map();
  for(const x of r.ratings){
   assert.ok(pairs.has(x.pairId)&&!rows.has(x.pairId)&&labels.includes(x.label),'Invalid rating');
   rows.set(x.pairId,x.label);
  }
  votes.push(rows);
 }
 const rec=new Map(expected.privateIndex.records.map(x=>[x.id,x]));
 const stories=packet.items.map(s=>{
  const row=rec.get(s.id),edges=[],counts={directional:0,either:0,uncertain:0,disagreement:0,missing:0};
  for(const p of s.pairs){
   const v=votes.map(x=>x.get(p.id));
   if(v.some(x=>x===undefined)){counts.missing++;continue;}
   if(new Set(v).size!==1){counts.disagreement++;continue;}
   if(v[0]==='uncertain'||v[0]==='either'){counts[v[0]]++;continue;}
   counts.directional++;
   const a=p.a.charCodeAt(0)-65,b=p.b.charCodeAt(0)-65;
   edges.push(v[0]==='a_before_b'?[a,b]:[b,a]);
  }
  const n=s.clauses.length,reverse=[...row.original].reverse(),shuffled=Array.from({length:n},(_,i)=>i);
  const result=describeOrder(n,edges,row.original);
  const controls={reversedCompatible:describeOrder(n,edges,reverse).compatible,shuffledCompatible:describeOrder(n,edges,shuffled).compatible};
  return {groupId:row.groupId,codec:row.codec,clauses:n,pairs:s.pairs.length,counts,...result,...controls};
 });
 const totals=Object.fromEntries(codecs.map(codec=>{
  const rows=stories.filter(s=>s.codec===codec),excluded=expected.privateIndex.excluded.filter(x=>x.codec===codec).length;
  const informative=rows.filter(s=>s.status==='acyclic'&&s.counts.directional>0);
  const full=rows.filter(s=>s.counts.missing+s.counts.disagreement+s.counts.uncertain===0);
  return [codec,{planned:rows.length+excluded,analysed:rows.length,excluded,
   fullyResolved:full.length,cyclic:rows.filter(s=>s.status==='cyclic').length,
   informative:informative.length,canonicalCompatible:informative.filter(s=>s.compatible).length,
   reversedCompatible:informative.filter(s=>s.reversedCompatible).length,shuffledCompatible:informative.filter(s=>s.shuffledCompatible).length,
   uniquelyConstrained:informative.filter(s=>s.compatible&&s.linearExtensions==='1').length,
   meanOrderBitsLostInformative:informative.length?informative.reduce((a,s)=>a+s.orderBitsLost,0)/informative.length:null}];
 }));
 return {schema:'BFL-narrative-order-audit/1',split,packetSha256:pin,declaredReviewers:names.size,totals,stories,
  exclusions:expected.privateIndex.excluded,
  limitations:'Only unanimous directional labels constrain the partial order; unresolved pairs remain unconstrained. Counts are conditional on reviewed edges, not human recall rates or global codec capacity. Cycles are conflicts. Declared reviewer independence is not authenticated. No model qualification or promotion.'};
}
function read(p){assert.ok(statSync(p).size<=64_000_000,'Input too large');return JSON.parse(readFileSync(p,'utf8'));}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [command,bankPath,split,packetPath,...rest]=process.argv.slice(2);
 assert.ok(bankPath&&packetPath&&['prepare','audit'].includes(command),'Usage: narrative-order-review.mjs prepare BANK screen|holdout PACKET PRIVATE | audit BANK screen|holdout PACKET REVIEW1 REVIEW2 [...]');
 const bytes=readFileSync(bankPath);assert.equal(hash(bytes),BANK_SHA,'Expected exact verified public bank');
 const bank=JSON.parse(bytes.toString('utf8'));
 if(command==='prepare'){
  assert.equal(rest.length,1);const {packet,privateIndex}=prepareNarrativeOrder(bank,split);
  writeFileSync(packetPath,JSON.stringify(packet,null,2)+'\n',{flag:'wx'});
  writeFileSync(rest[0],JSON.stringify(privateIndex,null,2)+'\n',{flag:'wx'});
 }else{
  assert.ok(rest.length>=2);
  console.log(JSON.stringify(auditNarrativeOrder(bank,split,read(packetPath),rest.map(read)),null,2));
 }
}
