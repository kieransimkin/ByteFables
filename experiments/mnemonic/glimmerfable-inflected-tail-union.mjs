// Independent grouped exact union census, before any new grammar is compiled.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {compileGenome} from './functional-genome.mjs';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {pairGraph} from './glimmerfable-parity-delimited-tails.mjs';
import {validateLexicon,tokenSet} from './glimmerfable-grounded-density.mjs';
import {validateActionAnchors,expandAnchors} from './glimmerfable-action-grounded-tails.mjs';
import {optimiseGates} from './glimmerfable-optimal-grounding-gates.mjs';
import {BASE_ID} from './checksum-width-ablation.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const DOMAIN='BFL-glimmerfable-inflected-tail-union/1';
export function unionMass(graph,groups,anchors){
 const compiled=compileCountedGrammar('union-census-base',graph);
 assert.equal(compiled.rows.length,1);assert.equal(compiled.rows[0].words,2);
 assert.ok(Array.isArray(groups)&&groups.length<=24);
 const roots=new Map(),suffixes=new Map(),ids=new Set();
 for(const edge of graph.nodes[graph.start].edges){
  const node=graph.nodes[edge.to];assert.equal(node.accept,false);
  const ws=node.edges.flatMap(e=>{assert.ok(graph.nodes[e.to].accept&&!graph.nodes[e.to].edges.length);return e.words;});
  suffixes.set(edge.to,ws);
  for(const w of edge.words){assert.ok(!roots.has(w));roots.set(w,{old:edge.to,groups:[]});}
 }
 for(const [i,g] of groups.entries()){
  assert.ok(typeof g.id==='string'&&!ids.has(g.id));ids.add(g.id);
  for(const list of [g.first,g.second])assert.ok(Array.isArray(list)&&list.length>0&&list.length<=6000&&new Set(list).size===list.length&&list.every(w=>typeof w==='string'&&/^[a-z]{1,64}$/.test(w)));
  for(const w of g.first){if(!roots.has(w))roots.set(w,{old:null,groups:[]});roots.get(w).groups.push(i);}
 }
 const memo=new Map(),fullRows=[],anchoredRows=[];
 for(const [word,p] of roots){
  const key=JSON.stringify([p.old,p.groups]);
  if(!memo.has(key)){
   const words=new Set([...(suffixes.get(p.old)??[]),...p.groups.flatMap(i=>groups[i].second)]);
   let anchored=0;for(const w of words)if(anchors.has(w))anchored++;
   memo.set(key,{full:BigInt(words.size),anchored:BigInt(anchored)});
  }
  const {full,anchored}=memo.get(key),a=anchors.has(word)?full:anchored;
  if(full)fullRows.push({word,pairs:full});
  if(a)anchoredRows.push({word,pairs:a});
 }
 const F=fullRows.reduce((n,r)=>n+r.pairs,0n),A=anchoredRows.reduce((n,r)=>n+r.pairs,0n);
 assert.ok(F>=compiled.rows[0].capacity);
 return {A,F,fullRows,anchoredRows,partitions:memo.size};
}
function main(){
 const [frozenPath,lexPath,anchorPath,extensionPath,parentReportPath,output]=process.argv.slice(2);assert.ok(output);
 const frozenRaw=readFileSync(frozenPath),frozen=JSON.parse(frozenRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);
 const graph=frozen.resources.sentences[0].graph,full=pairGraph(graph);
 const lex=JSON.parse(readFileSync(lexPath)),pack=JSON.parse(readFileSync(anchorPath));
 validateLexicon(lex,graph);validateActionAnchors(pack,graph);assert.equal(pack.baseSha256,sha(frozenRaw));
 const raw=readFileSync(extensionPath),ext=JSON.parse(raw),parentRaw=readFileSync(parentReportPath),parent=JSON.parse(parentRaw);
 assert.equal(ext.variant,'inflected-tail-v1');assert.equal(ext.parentReportSha256,sha(parentRaw));
 const anchors=expandAnchors(tokenSet(lex,255),pack,'troponym');
 assert.equal(parent.results.length,2);
 const rows=[];
 // Each cumulative prefix is measured independently, with no grammar
 // fanout/representation assumption. Record both anchor and full mass.
 let previous=null;
 for(let i=0;i<=ext.groups.length;i++){
  const u=unionMass(full,ext.groups.slice(0,i),anchors),gate=optimiseGates(u.fullRows,u.anchoredRows);
  const mass=[gate.A,gate.F,gate.H,gate.M].map(String);
  if(previous){assert.ok(gate.A>=BigInt(previous.mass[0]));assert.ok(gate.F>=BigInt(previous.mass[1]));}
  const row={groups:i,lastGroup:i?ext.groups[i-1].id:null,mass,partitions:u.partitions,additionalPairs:previous?String(gate.F-BigInt(previous.mass[1])):'0'};
  if(i===0)for(const r of parent.results)assert.deepEqual(mass,r.oldMass);
  if(i===5)for(const r of parent.results)assert.deepEqual(mass,r.expandedMass);
  rows.push(row);previous=row;
 }
 const report={schema:DOMAIN,extensionSha256:sha(raw),parentReportSha256:sha(parentRaw),rows,limitations:'Exact distinct pair and anchored mass census before syllable, frequency, resource and genome qualification. Cumulative increments depend on group order; not independent contributions.'};
 writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(report,null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
