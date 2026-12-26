import test from 'node:test';
import assert from 'node:assert/strict';
import { compileCountedGrammar } from '../experiments/mnemonic/counted-grammar.mjs';
import { CONDITIONAL_PACK_IDS, graphDefinition, lexicalAnnotations } from '../experiments/mnemonic/conditional-profiles.mjs';
import { encodeSyntheticMnemonic, decodeSyntheticMnemonic, getPack, plan, rankStory, unrankStory, encodeRank, decodeRank, SIZES } from '../experiments/mnemonic/candidate.mjs';
const E=(words,to)=>({words,to});
const N=(accept,edges=[])=>({accept,edges});
test('counts unequal continuation sizes and length buckets exactly',()=>{
 const p=compileCountedGrammar('tiny',{start:'a',nodes:{
  a:N(false,[E(['cats','dogs'],'b'),E(['owls'],'c')]),
  b:N(false,[E(['slept','ran'],'end')]),
  c:N(false,[E(['flew'],'end'),E(['watched'],'d')]),
  d:N(false,[E(['mice','birds','foxes'],'end')]),end:N(true)
 }});
 assert.deepEqual(p.rows.map(r=>[r.words,r.capacity]),[[2,5n],[3,3n]]);
 const actual=[];
 for(const row of p.rows)for(let r=0n;r<row.capacity;r++){
  const words=row.unrankWords(r);
  assert.equal(row.rankWords(words),r);actual.push(words.join(' '));
 }
 assert.deepEqual(actual,['cats slept','cats ran','dogs slept','dogs ran','owls flew','owls watched mice','owls watched birds','owls watched foxes']);
 assert.equal(p.rows[0].rankWords(['cats','flew']),null);
 assert.equal(p.rows[1].rankWords(['dogs','watched','mice']),null);
 const q=plan(p,5);
 for(let r=0n;r<q.capacity;r++)assert.equal(rankStory(q,unrankStory(q,r)),r);
});
test('rejects ambiguous edges, cycles, dead nodes, empty sentences and unreachable nodes',()=>{
 const compile=nodes=>compileCountedGrammar('bad',{start:'a',nodes});
 assert.throws(()=>compile({a:N(false,[E(['cats'],'b'),E(['cats'],'c')]),b:N(true),c:N(true)}),/Overlapping/);
 assert.throws(()=>compile({a:N(false,[E(['cats'],'a')])}),/cycle/);
 assert.throws(()=>compile({a:N(false,[E(['cats'],'b')]),b:N(false)}),/Dead/);
 assert.throws(()=>compile({a:N(true)}),/Empty/);
 assert.throws(()=>compile({a:N(false,[E(['cats'],'b')]),b:N(true),c:N(true)}),/Unreachable/);
});
test('conditional grammar actually excludes incompatible words',()=>{
 const p=getPack('diligent-conditional-en-gb');
 const row=p.rows.find(r=>r.words===3);
 assert.notEqual(row.rankWords(['technicians','calibrated','instruments']),null);
 assert.notEqual(row.rankWords(['archivists','catalogued','documents']),null);
 assert.equal(row.rankWords(['archivists','calibrated','instruments']),null);
 assert.equal(row.rankWords(['technicians','calibrated','vouchers']),null);
 const a=getPack('absurd-conditional-en-gb').rows.find(r=>r.words===3);
 assert.notEqual(a.rankWords(['toasters','interrogated','judges']),null);
 assert.equal(a.rankWords(['technicians','calibrated','instruments']),null);
});
test('every supported size and all conditional profiles preserve fixed-length bytes',()=>{
 for(const id of CONDITIONAL_PACK_IDS)for(const size of SIZES){
  const p=plan(getPack(id),size*8+32);
  for(const x of [0n,1n,p.target/3n,p.target-1n])assert.equal(decodeRank(p,encodeRank(p,x)),x);
  const bytes=Uint8Array.from({length:size},(_,i)=>i%256);
  const text=encodeSyntheticMnemonic(bytes,id);
  assert.deepEqual(decodeSyntheticMnemonic(text),bytes);
  assert.equal(encodeSyntheticMnemonic(bytes,id),text);
  assert.throws(()=>decodeSyntheticMnemonic(text.replace(id,'missing-en-gb')));
 }
});
test('annotation tags and graph source are reproducible independent copies',()=>{
 const a=lexicalAnnotations(),b=lexicalAnnotations();assert.deepEqual(a,b);
 assert.ok(a.length>500);
 assert.ok(a.some(r=>r.word==='calibrated'&&r.role==='verbs'&&r.tags.some(t=>t.endsWith(':transitive'))));
 a[0].tags.push('mutation');assert.notDeepEqual(a,b);
 const g=graphDefinition(CONDITIONAL_PACK_IDS[0]);g.nodes[g.start].edges.length=0;
 assert.ok(graphDefinition(CONDITIONAL_PACK_IDS[0]).nodes[g.start].edges.length);
});

test('compiled grammar does not retain mutable graph source',()=>{
 const spec={start:'a',nodes:{a:N(false,[E(['cats'],'end')]),end:N(true)}};
 const pack=compileCountedGrammar('copy',spec);const row=pack.rows[0];
 spec.start='end';spec.nodes.a.edges[0].words[0]='dogs';
 assert.deepEqual(row.unrankWords(0n),['cats']);
 assert.equal(row.rankWords(['cats']),0n);
 assert.equal(row.rankWords(['dogs']),null);
});
