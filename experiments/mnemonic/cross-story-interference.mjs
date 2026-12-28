// Surface overlap diagnostics and possible-source attribution. Research only.
import assert from 'node:assert/strict';

const CODECS=['compact23','control24'];
const supported=s=>typeof s==='string'&&s.length<=4096&&/^[A-Za-z. \t\r\n]*$/.test(s);
function parse(text){
 assert.ok(supported(text),'Unsupported text; do not silently remove characters');
 const clauses=text.toLowerCase().split('.').map(s=>s.trim().split(/\s+/).filter(Boolean)).filter(c=>c.length);
 const words=clauses.flat();
 assert.ok(words.length<=1024,'Text exceeds research token limit');
 return {clauses,words,wordSet:new Set(words),clauseSet:new Set(clauses.map(c=>c.join(' ')))};
}
const common=(a,b)=>[...a].filter(x=>b.has(x)).length;
function overlap(a,b){
 let oneWordClausePairs=0;
 for(const x of a.clauses)for(const y of b.clauses){
  if(x.length!==y.length)continue;
  let changes=0;
  for(let i=0;i<x.length&&changes<=1;i++)changes+=Number(x[i]!==y[i]);
  if(changes===1)oneWordClausePairs++;
 }
 return {sharedWordTypes:common(a.wordSet,b.wordSet),sharedClauseTypes:common(a.clauseSet,b.clauseSet),oneWordClausePairs,
  wordOverlapFraction:(a.words.filter(w=>b.wordSet.has(w)).length/a.words.length+b.words.filter(w=>a.wordSet.has(w)).length/b.words.length)/2};
}
export function compareStories(a,b){
 const x=parse(a),y=parse(b);
 assert.ok(x.words.length&&y.words.length,'Expected nonempty stories');
 return overlap(x,y);
}
const keys=['sharedWordTypes','sharedClauseTypes','oneWordClausePairs'];
function tally(){return {pairs:0,positive:[0,0,0],total:[0,0,0],max:[0,0,0],sumWordOverlapFraction:0};}
function add(t,o){
 t.pairs++;keys.forEach((k,i)=>{t.positive[i]+=Number(o[k]>0);t.total[i]+=o[k];t.max[i]=Math.max(t.max[i],o[k]);});
 t.sumWordOverlapFraction+=o.wordOverlapFraction;
}
function finish(t){
 const {sumWordOverlapFraction,...rest}=t;
 return {...rest,meanWordOverlapFraction:t.pairs?sumWordOverlapFraction/t.pairs:null,
  surfaceDistinctiveness:t.pairs?1-sumWordOverlapFraction/t.pairs:null};
}
export function auditPublicBank(bank){
 assert.equal(bank.schema,'BFL-paraphrase-bank/1');assert.equal(bank.sourceRun,51981473040);
 assert.equal(bank.groups.length,32);
 const ids=new Set(),groups={screen:[],holdout:[]};
 for(const g of bank.groups){
  assert.ok(typeof g.groupId==='string'&&/^[a-f0-9]{24}$/.test(g.groupId)&&!ids.has(g.groupId));
  ids.add(g.groupId);assert.ok(Object.hasOwn(groups,g.split));
  assert.equal(g.stories.length,2);assert.deepEqual(g.stories.map(x=>x.codec).sort(),[...CODECS].sort());
  const row={};
  for(const s of g.stories){
   const p=parse(s.story);assert.equal(p.words.length,s.codec==='compact23'?23:24);row[s.codec]=p;
  }
  groups[g.split].push(row);
 }
 assert.equal(groups.screen.length,8);assert.equal(groups.holdout.length,24);
 const results={};
 for(const [split,rows] of Object.entries(groups)){
  const t={compact23:tally(),control24:tally(),mixed:tally()};
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
   for(const c of CODECS)add(t[c],overlap(rows[i][c],rows[j][c]));
   add(t.mixed,overlap(rows[i].compact23,rows[j].control24));
   add(t.mixed,overlap(rows[i].control24,rows[j].compact23));
  }
  results[split]=Object.fromEntries(Object.entries(t).map(([k,v])=>[k,finish(v)]));
 }
 return {schema:'BFL-cross-story-bank-census/1',columns:keys,results,
  limitations:'Different public payload groups only; screen and holdout never mixed. Pair observations share stimuli; not independent human outcomes.'};
}
function parseForm(items){
 assert.ok(Array.isArray(items)&&items.length>=2&&items.length<=16);
 const ids=new Set();
 return items.map((x,i)=>{
  assert.ok(typeof x.id==='string'&&x.id.length>0&&!ids.has(x.id),'Invalid or duplicate item');
  ids.add(x.id);assert.equal(x.position,i+1,'Expected learning order');
  assert.ok(CODECS.includes(x.codec),'Unknown codec');
  const p=parse(x.text);assert.ok(p.words.length);
  return {...p,id:x.id,position:x.position,codec:x.codec};
 });
}
// Count repeated learning exposures (not independent observations). No
// participant outcomes, form IDs, words or payloads retained in this report.
export function auditStudyForms(slots){
 assert.ok(Array.isArray(slots)&&slots.length>=1&&slots.length<=800);
 const byCodec={compact23:tally(),control24:tally(),mixed:tally()};
 const byLag={};
 for(const slot of slots){
  const items=parseForm(slot.items);
  for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
   const a=items[i],b=items[j],key=a.codec===b.codec?a.codec:'mixed',lag=j-i,o=overlap(a,b);
   add(byCodec[key],o);add(byLag[lag]??=tally(),o);
  }
 }
 return {schema:'BFL-cross-story-form-census/1',forms:slots.length,columns:keys,
  byCodec:Object.fromEntries(Object.entries(byCodec).map(([k,t])=>[k,finish(t)])),
  byLearningLag:Object.fromEntries(Object.entries(byLag).map(([k,t])=>[k,finish(t)])),
  limitations:'Repeated public planned exposures, not independent story pairs, enrolled participants or measured recall.'};
}
// This is conservative surface membership, not edit alignment or inferred
// memory provenance. Any target word/segment takes precedence over donors.
export function possibleIntrusions(items,targetId,response){
 const form=parseForm(items),target=form.find(x=>x.id===targetId);
 assert.ok(target,'Unknown target');
 if(response===null)return {status:'skipped'};
 if(!supported(response))return {status:'unsupported'};
 const p=parse(response);
 if(!p.words.length)return {status:'blank'};
 const others=form.filter(x=>x!==target);
 function classify(tokens,field){
  const counts={target:0,earlierOnly:0,laterOnly:0,bothDirections:0,notInForm:0,uniqueDonor:0,multipleDonors:0};
  for(const token of tokens){
   if(target[field].has(token)){counts.target++;continue;}
   const donors=others.filter(x=>x[field].has(token));
   if(!donors.length){counts.notInForm++;continue;}
   const earlier=donors.some(x=>x.position<target.position),later=donors.some(x=>x.position>target.position);
   counts[earlier&&later?'bothDirections':earlier?'earlierOnly':'laterOnly']++;
   counts[donors.length===1?'uniqueDonor':'multipleDonors']++;
  }
  return counts;
 }
 return {status:'observed',wordOccurrences:p.words.length,segments:p.clauses.length,
  words:classify(p.words,'wordSet'),segmentsByPeriod:classify(p.clauses.map(x=>x.join(' ')),'clauseSet')};
}
