import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {knowledge,extract,assess,LABELS,TYPES,relation} from './narrative-relations.mjs';
import {render} from './relational-contrast-cases.mjs';
export const SPLITS=Object.freeze(['train','development','holdout']);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const key=x=>JSON.stringify([x.type,x.subject,x.object,x.positive]);
const checkRelation=r=>assert.deepEqual(r,relation(r.type,r.subject,r.object,r.positive));
export function validateCorpus(c){
 assert.equal(c.schema,'BFL-relational-paraphrase-corpus/1');assert.equal(c.license,'MIT');assert.equal(c.families.length,12);
 const ids=new Set(),claimIds=new Set(),texts=new Set(),counts={train:0,development:0,holdout:0};
 for(const f of c.families){
  assert.ok(!ids.has(f.id)&&SPLITS.includes(f.split)&&TYPES.includes(f.kind));ids.add(f.id);counts[f.split]++;
  assert.ok(f.context.length>=1&&f.context.length<=4&&f.facts.length>=1&&f.facts.length<=6);
  for(const t of f.context){assert.ok(typeof t==='string'&&t.length<=256&&t.trim().length>0);assert.ok(!texts.has(t.toLowerCase()));texts.add(t.toLowerCase());}
  for(const r of f.facts){checkRelation(r);assert.equal(r.type,f.kind);}
  assert.equal(new Set(f.facts.map(key)).size,f.facts.length);
  assert.equal(f.claims.length,3);assert.deepEqual(f.claims.map(q=>q.expected),LABELS);
  for(const q of f.claims){
   assert.ok(!claimIds.has(q.id)&&q.id.startsWith(f.id+':'));claimIds.add(q.id);
   assert.ok(typeof q.text==='string'&&q.text.length<=256&&q.text.trim().length>0&&!texts.has(q.text.toLowerCase()));texts.add(q.text.toLowerCase());
   assert.ok(typeof q.rationale==='string'&&q.rationale.length>0);checkRelation(q.query);assert.equal(q.query.type,f.kind);
  }
 }
 assert.deepEqual(counts,{train:6,development:3,holdout:3});
 for(const k of TYPES)for(const s of SPLITS)assert.equal(c.families.filter(f=>f.kind===k&&f.split===s).length,s==='train'?2:1);
 return {families:ids.size,cases:claimIds.size,bySplit:Object.fromEntries(SPLITS.map(s=>[s,counts[s]*3]))};
}
function exactFacts(a,b){
 return !a.includes(null)&&equal(a.map(key).sort(),b.map(key).sort());
}
export function evaluate(c){
 const counts=validateCorpus(c);
 const rows=c.families.flatMap(f=>f.claims.map(q=>{
  const oracle=knowledge(f.facts).classify(q.query);
  const canonical=assess(f.facts.map(r=>render(r,0)),render(q.query,1));
  const contextOnly=assess(f.context,render(q.query,1));
  const queryOnly=assess(f.facts.map(r=>render(r,0)),q.text);
  const authored=assess(f.context,q.text);
  return {id:q.id,family:f.id,kind:f.kind,split:f.split,expected:q.expected,oracle,canonical,contextOnly,queryOnly,authored,
    contextExact:exactFacts(authored.facts,f.facts),queryExact:equal(authored.query,q.query)};
 }));
 const stats=(rs,k)=>{
  const n=rs.length,evaluated=rs.filter(r=>r[k].status==='evaluated').length,correct=rs.filter(r=>r[k].label===r.expected).length;
  const confusion=Object.fromEntries(LABELS.map(l=>[l,Object.fromEntries([...LABELS,'unsupported','invalid-context'].map(x=>[x,0]))]));
  for(const r of rs)confusion[r.expected][r[k].label??r[k].status]++;
  return {n,evaluated,correct,coverage:n?evaluated/n:null,accuracy:evaluated?correct/evaluated:null,endToEndAccuracy:n?correct/n:null,confusion};
 };
 const summary=Object.fromEntries(['all',...SPLITS].map(s=>{
  const rs=rows.filter(r=>s==='all'||r.split===s);
  const summarize=xs=>({n:xs.length,structuredCorrect:xs.filter(r=>r.oracle===r.expected).length,contextExact:xs.filter(r=>r.contextExact).length,queryExact:xs.filter(r=>r.queryExact).length,
    ...Object.fromEntries(['canonical','contextOnly','queryOnly','authored'].map(k=>[k,stats(xs,k)]))});
  return [s,{overall:summarize(rs),byKind:Object.fromEntries(TYPES.map(k=>[k,summarize(rs.filter(r=>r.kind===k))]))}];
 }));
 return {counts,rows,summary};
}
