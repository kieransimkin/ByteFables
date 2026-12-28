// Offline import of trusted local Potbot blinded reviews of public synthetic fixtures.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadCodecs} from './compact23-recall.mjs';
import {buildParaphraseBank} from './compact23-paraphrase-bank.mjs';

export const BANK_SHA='ebdc4d78c1cd2eddc8be15e52eaa581b752437660c3b3b872e2b35601482b13c';
const SUITE='potbot-bytefables-diversity-v1';
const relations=['equivalent','forward_only','reverse_only','contradiction','neither','uncertain'];
const codecs=['compact23','control24'];
const hex=(s,n=64)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const sha=b=>createHash('sha256').update(b).digest('hex');
// Potbot's digest uses UTF-8 sorted-key compact JSON. The interoperable
// fields here are strings, arrays, booleans, null and ASCII object keys.
function sorted(value){
 if(Array.isArray(value))return value.map(sorted);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,sorted(value[k])]));
 return value;
}
export const reviewDigest=v=>sha(JSON.stringify(sorted(v)));
const normalize=s=>s.toLowerCase().trim().replace(/\s+/g,' ').replace(/\.$/,'');
const tokenise=s=>s.toLowerCase().match(/[a-z]+/g)??[];
const clauses=s=>s.split('.').map(tokenise).filter(w=>w.length);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function createClauseChecker(genome){
 const graphs=genome.resources.sentences.map(({graph})=>({
  start:graph.start,nodes:new Map(Object.entries(graph.nodes).map(([id,n])=>[id,{
   accept:n.accept,next:new Map(n.edges.flatMap(e=>e.words.map(w=>[w,e.to])))
  }]))
 }));
 function accepts(g,words){
  let at=g.start;
  for(const w of words){at=g.nodes.get(at)?.next.get(w);if(at===undefined)return false;}
  return g.nodes.get(at)?.accept===true;
 }
 return (a,b)=>graphs.some(g=>accepts(g,a)&&accepts(g,b));
}

export function classifyAccepted(source,candidate,sameGrammar){
 // Do not silently delete numbers, apostrophes, hyphens, Unicode or other
 // punctuation to manufacture a lexical match. Such rewrites remain other.
 if(!/^[A-Za-z. \t\r\n]+$/.test(source)||!/^[A-Za-z. \t\r\n]+$/.test(candidate))return 'otherRewrite';
 const a=clauses(source),b=clauses(candidate);
 if(same(a.flat(),b.flat()))return 'sameWords';
 if(a.length!==b.length||a.some((w,i)=>w.length!==b[i].length))return 'otherRewrite';
 const changes=[];
 for(let i=0;i<a.length;i++)for(let j=0;j<a[i].length;j++)if(a[i][j]!==b[i][j])changes.push([i,j]);
 if(changes.length!==1)return 'otherRewrite';
 const [i]=changes[0];
 return sameGrammar(a[i],b[i])?'singleWordSameGrammar':'singleWordOutsideGrammar';
}

function expectedCases(bank,split,unit){
 const expected=new Map();
 assert.equal(bank.schema,'BFL-paraphrase-bank/1');assert.equal(bank.sourceRun,51981473040);
 assert.equal(bank.groups.length,32);
 const counts={screen:0,holdout:0},seen=new Set();
 for(const group of bank.groups){
  assert.ok(hex(group.groupId,24)&&!seen.has(group.groupId));
  seen.add(group.groupId);assert.ok(Object.hasOwn(counts,group.split));counts[group.split]++;
  assert.equal(group.stories.length,2);
  assert.deepEqual(group.stories.map(s=>s.codec).sort(),[...codecs].sort());
  if(group.split!==(split==='screen'?'screen':'holdout'))continue;
  for(const s of group.stories){
   const source=s[unit];assert.ok(typeof source==='string'&&source.length>0&&source.length<=2048);
   for(let j=0;j<3;j++)expected.set('bf-'+group.groupId+'-'+s.codec+'-'+unit+'-'+j,{
    groupId:group.groupId,codec:s.codec,source
   });
  }
 }
 assert.deepEqual(counts,{screen:8,holdout:24});
 return expected;
}

function reviewRows(packet,index,reviews){
 assert.equal(packet.schema,'potbot-blind-paraphrase-review-v1');
 assert.equal(index.schema,'potbot-blind-paraphrase-index-v1');
 assert.equal(reviewDigest(packet),index.packet_sha256,'Packet digest mismatch');
 assert.ok(Array.isArray(packet.items)&&packet.items.length<=20000);
 const items=new Map();
 for(const x of packet.items){
  assert.ok(typeof x.source==='string'&&x.source.length<=2048&&typeof x.candidate==='string'&&x.candidate.length>0&&x.candidate.length<=512);
  assert.equal(x.review_id,reviewDigest([x.source,x.candidate]),'Invalid review item digest');
  assert.ok(!items.has(x.review_id),'Duplicate review item');
  items.set(x.review_id,x);
 }
 assert.ok(Array.isArray(reviews)&&reviews.length>=2&&reviews.length<=16,'Require at least two declared independent reviewers');
 const names=new Set(),votes=[],calibration=[];
 for(const review of reviews){
  assert.ok(typeof review.reviewer_id==='string'&&review.reviewer_id.trim()&&!names.has(review.reviewer_id),'Duplicate or invalid reviewer');
  names.add(review.reviewer_id);assert.equal(review.packet_sha256,index.packet_sha256);
  const rows=new Map();
  assert.ok(Array.isArray(review.ratings)&&review.ratings.length<=items.size);
  for(const row of review.ratings){
   assert.ok(items.has(row.review_id)&&!rows.has(row.review_id)&&relations.includes(row.relation)&&typeof row.fluent==='boolean','Invalid or duplicate rating');
   rows.set(row.review_id,row);
  }
  votes.push(rows);
  const control=Object.fromEntries(relations.slice(0,-1).map(r=>[r,{planned:0,rated:0,correct:0}]));
  for(const [id,gold] of Object.entries(index.controls)){
   assert.ok(items.has(id)&&Object.hasOwn(control,gold),'Invalid control');
   const c=control[gold],rating=rows.get(id);
   c.planned++;if(rating){c.rated++;c.correct+=Number(rating.relation===gold);}
  }
  calibration.push({reviewerId:review.reviewer_id,classes:control});
 }
 function consensus(id){
  const ratings=votes.map(v=>v.get(id));
  if(ratings.some(r=>!r))return 'unreviewed';
  const first=ratings[0];
  if(first.relation==='uncertain'||ratings.some(r=>r.relation!==first.relation||r.fluent!==first.fluent))return 'unresolved';
  if(first.relation!=='equivalent')return 'meaningChanged';
  return first.fluent?'accepted':'nonfluent';
 }
 return {items,consensus,calibration,names};
}
const states=['unscored','invalidFormat','copied','unreviewed','unresolved','meaningChanged','nonfluent','accepted'];
const shapes=['sameWords','singleWordSameGrammar','singleWordOutsideGrammar','otherRewrite'];
const tally=()=>({planned:0,outcomes:Object.fromEntries(states.map(k=>[k,0])),acceptedShapes:Object.fromEntries(shapes.map(k=>[k,0]))});
const statusNames={unscored:'unscored',invalid_format:'invalidFormat',copied:'copied'};

export function auditReviewedParaphrases(bank,packet,index,reviews,checkers,{unit}={}){
 assert.ok(['clause','story'].includes(unit),'Explicit clause/story unit required');
 assert.ok(Array.isArray(index.fixture)&&index.fixture.length===4&&index.fixture[0]===SUITE&&index.fixture[1]==='standard'&&['screen','extended'].includes(index.fixture[2])&&hex(index.fixture[3]),'Only original diversity v1 reviews supported');
 const split=index.fixture[2],expected=expectedCases(bank,split,unit);
 const {items,consensus,calibration,names}=reviewRows(packet,index,reviews);
 assert.ok(Array.isArray(index.runs)&&index.runs.length>=1&&index.runs.length<=128);
 const ids=new Set(),runs=[];
 for(const run of index.runs){
  assert.ok(hex(run.identity)&&!ids.has(run.identity),'Invalid or duplicate run identity');
  ids.add(run.identity);
  assert.ok(run.target&&typeof run.target.id==='string'&&typeof run.target.model==='string'&&typeof run.target.revision==='string'&&typeof run.profile==='string');
  assert.ok(!names.has(run.target.id)&&!names.has(run.target.model),'Declared reviewer matches generator identity');
  assert.ok(Array.isArray(run.attempts)&&run.attempts.length===expected.size,'Incomplete attempt index');
  const seen=new Set(),groups=new Map(),totals=Object.fromEntries(codecs.map(k=>[k,tally()]));
  for(const a of run.attempts){
   const ref=expected.get(a.case_id);
   assert.ok(ref&&!seen.has(a.case_id),'Unexpected or duplicate case ID');
   seen.add(a.case_id);assert.equal(a.source_id,reviewDigest(ref.source),'Mismatched public source digest');
   let status,shape=null;
   if(a.status==='review'){
    const item=items.get(a.review_id);
    assert.ok(item&&item.source===ref.source&&!Object.hasOwn(index.controls,a.review_id),'Review not bound to expected public source or overlaps control');
    assert.notEqual(normalize(item.candidate),normalize(item.source),'Copied answer marked for review');
    status=consensus(a.review_id);
    if(status==='accepted')shape=classifyAccepted(item.source,item.candidate,checkers[ref.codec]);
   }else{
    assert.ok(Object.hasOwn(statusNames,a.status)&&a.review_id===null,'Invalid attempt state');
    status=statusNames[a.status];
   }
   if(!groups.has(ref.groupId))groups.set(ref.groupId,Object.fromEntries(codecs.map(k=>[k,tally()])));
   for(const t of [totals[ref.codec],groups.get(ref.groupId)[ref.codec]]){
    t.planned++;t.outcomes[status]++;if(shape)t.acceptedShapes[shape]++;
   }
  }
  for(const row of groups.values())for(const t of Object.values(row))assert.equal(t.planned,3);
  for(const t of Object.values(totals)){
   assert.equal(Object.values(t.outcomes).reduce((a,b)=>a+b,0),t.planned);
   assert.equal(Object.values(t.acceptedShapes).reduce((a,b)=>a+b,0),t.outcomes.accepted);
   const unresolved=t.outcomes.unscored+t.outcomes.unreviewed+t.outcomes.unresolved;
   t.acceptedFractionBounds=[t.outcomes.accepted/t.planned,(t.outcomes.accepted+unresolved)/t.planned];
  }
  runs.push({identity:run.identity,target:{id:run.target.id,model:run.target.model,revision:run.target.revision},profile:run.profile,totals,
   pairedGroups:[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([groupId,counts])=>({groupId,counts}))});
 }
 return {schema:'BFL-reviewed-paraphrase-audit/1',fixture:index.fixture,packetSha256:index.packet_sha256,unit,split,reviewerCalibration:calibration,runs,
  limitations:'Trusted local review records, not cryptographic model or reviewer authentication. All assigned attempts retained. Same-clause grammar feasibility is not full story rank-image reachability, payload recovery, human error probability or automatic model qualification. No raw candidate text retained.'};
}

function read(path){
 assert.ok(statSync(path).size<=64_000_000,'Review file too large');
 return JSON.parse(readFileSync(path,'utf8'));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input,bankPath,unit,packetPath,indexPath,...reviewPaths]=process.argv.slice(2);
 assert.ok(input&&bankPath&&packetPath&&indexPath&&reviewPaths.length>=2,
  'Usage: audit-reviewed-paraphrases.mjs frozen-input paraphrase-bank.json clause|story blind.json private.json review-a.json review-b.json [...]');
 const raw=readFileSync(bankPath);assert.equal(sha(raw),BANK_SHA,'Use the verified public bank from run 52210374377');
 const bank=JSON.parse(raw.toString('utf8'));
 const rebuilt=buildParaphraseBank(loadCodecs(input));
 assert.equal(reviewDigest(rebuilt.groups),reviewDigest(bank.groups),'Bank does not match frozen codecs');
 const files={compact23:'minimized-mixed.genome.json',control24:'baseline.genome.json'};
 const checkers=Object.fromEntries(Object.entries(files).map(([k,f])=>{
  const bytes=readFileSync(join(input,f));assert.equal(sha(bytes),bank.sourceFileSha256[f],'Frozen file mismatch');
  return [k,createClauseChecker(JSON.parse(bytes.toString('utf8')))];
 }));
 const result=auditReviewedParaphrases(bank,read(packetPath),read(indexPath),reviewPaths.map(read),checkers,{unit});
 console.log(JSON.stringify({...result,bankSha256:BANK_SHA},null,2));
}
