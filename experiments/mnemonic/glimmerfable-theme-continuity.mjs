// New research-only theme-locked languages; frozen genomes remain unchanged.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,SIZES,syntheticFixtures,validateCandidate,canonicalSentence} from './functional-genome.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {qualifyLanguage} from './grammar-language-policy.mjs';
import {canonicalJSON} from './functional-ir.mjs';

export const THEMES=Object.freeze(['records','inspection','laboratory']);
export const FORMS=Object.freeze(['triples','modified']);
export const DOMAIN='BFL-glimmerfable-theme-continuity/1';
const sha=x=>createHash('sha256').update(x).digest('hex');
const ledger=()=>JSON.parse(readFileSync(new URL('../../docs/research-paper/glimmerfable-reviewed-clauses-hosted-v1.json',import.meta.url)));
export function themeGraph(graph,theme){
 assert.ok(THEMES.includes(theme));
 const copy=JSON.parse(JSON.stringify(graph)),nodes=copy.nodes;
 const dest=theme+'-action';
 nodes[copy.start].edges=nodes[copy.start].edges.filter(e=>e.to===dest||e.to==='actor');
 if(nodes.actor)nodes.actor.edges=nodes.actor.edges.filter(e=>e.to===dest);
 assert.ok(nodes[copy.start].edges.some(e=>e.to===dest),'Theme not found');
 const reached=new Set();
 function walk(id){if(reached.has(id))return;reached.add(id);for(const e of nodes[id].edges)walk(e.to);}
 walk(copy.start);
 for(const id of Object.keys(nodes))if(!reached.has(id))delete nodes[id];
 compileCountedGrammar('theme',copy);
 return copy;
}
export function resources(first,tail){
 const sentences=[],states=[{accept:false,edges:[]}];
 for(const [i,theme] of THEMES.entries()){
  const a=theme+'-first',b=theme+'-tail';
  sentences.push({id:a,graph:themeGraph(first,theme)},{id:b,graph:themeGraph(tail,theme)});
  states[0].edges.push({grammar:a,to:i+1,maxWords:3});
  states.push({accept:true,edges:[{grammar:b,to:i+1,maxWords:5}]});
 }
 const roots=new Set();
 for(const s of sentences.filter(s=>s.id.endsWith('-first'))){
  for(const e of s.graph.nodes[s.graph.start].edges)for(const w of e.words){
   assert.ok(!roots.has(w),'Overlapping theme-opening tokens');roots.add(w);
  }
 }
 return {sentences,stories:[{id:'story',states}]};
}
function compiledRows(resource){return compileCountedGrammar(resource.id,resource.graph).rows;}
export function themeCounts(resource,maxWords){
 assert.ok(Number.isSafeInteger(maxWords)&&maxWords>=0&&maxWords<=1024);
 const counts=Array(maxWords+1).fill(0n),byTheme={};
 for(const theme of THEMES){
  const first=compiledRows(resource.sentences.find(s=>s.id===theme+'-first'));
  const tail=compiledRows(resource.sentences.find(s=>s.id===theme+'-tail'));
  assert.ok(first.length===1&&first[0].words===3&&tail.every(r=>r.words>=3&&r.words<=5));
  const c=[1n];
  for(let w=1;w<=maxWords;w++)c.push(tail.reduce((s,r)=>s+(r.words<=w?r.capacity*c[w-r.words]:0n),0n));
  for(let w=3;w<=maxWords;w++)counts[w]+=first[0].capacity*c[w-3];
  byTheme[theme]={first:first.map(r=>({words:r.words,capacity:r.capacity.toString()})),tail:tail.map(r=>({words:r.words,capacity:r.capacity.toString()}))};
 }
 return {counts,byTheme};
}
export function makeTrace(resource){
 const graphs=new Map(resource.sentences.map(s=>[s.id,compiledRows(s)]));
 function matches(id,words){const r=graphs.get(id).find(r=>r.words===words.length);return r&&r.rankWords(words)!==null;}
 return text=>{
  if(!canonicalSentence(text))return null;
  const clauses=text.slice(0,-1).split('. ').map(s=>s.toLowerCase().split(' '));
  const possible=THEMES.filter(t=>matches(t+'-first',clauses[0]));
  if(possible.length!==1)return null;
  return clauses.slice(1).every(ws=>matches(possible[0]+'-tail',ws))?possible[0]:null;
 };
}
export function fixtures(){
 return [32,33].flatMap(bytes=>Array.from({length:8},(_,index)=>{
  const d=DOMAIN+':'+bytes+':'+index;
  return {bytes,index,payload:(sha(d)+sha(d+':extra')).slice(0,bytes*2)};
 }));
}
function load(source,name){
 const r=ledger().variants.find(v=>v.name===name);
 const raw=readFileSync(join(source,r.id+'.genome.json'));
 assert.equal(sha(raw),r.fileSha256);
 const g=JSON.parse(raw);assert.equal(sha(canonicalJSON(g)),r.id);
 return {g,r,graph:g.resources.sentences[0].graph};
}
export function evaluate(source,form){
 assert.ok(FORMS.includes(form));
 const opening=load(source,'diligent-triples'),control=load(source,'diligent-'+form);
 const resource=resources(opening.graph,control.graph);
 const genome=makeFixedSeed({source:{...control.g,resources:resource},checkBytes:4,placement:'prefix',multiplier:17,spread:true});
 const c=compileGenome(genome),certificate=verifyConstruction(genome),language=qualifyLanguage(genome,'reference');
 const schedule=SIZES.map(size=>Number(c.run('wordsFor',[BigInt(size)]).value));
 const {counts,byTheme}=themeCounts(resource,Math.max(64,...schedule));
 let prior=0;
 const capacity=SIZES.map((size,i)=>{
  const words=schedule[i],target=1n<<BigInt(8*(size+4));
  assert.ok(counts[words]>=target&&counts.slice(prior+1,words).every(n=>n<target));
  assert.equal(c.exactBounds('story',BigInt(words)).capacity,counts[words]);prior=words;
  return {size,words,controlWords:control.r.words[i],extraWords:words-control.r.words[i],exactCapacity:counts[words].toString(),target:target.toString()};
 });
 const record={form,id:c.id,sourceOpeningId:opening.r.id,sourceControlId:control.r.id,byTheme,capacity,certificate,language};
 if(certificate.status!=='construction-verified'||certificate.checksumBits!==32||language.status!=='reference-qualified')
  return {record:{...record,status:'rejected-before-sampling'},genome:null};
 const trace=makeTrace(resource);
 const validation=validateCandidate(genome,{fixtures:[...new Set([...syntheticFixtures(0),...fixtures().map(f=>f.payload)])],validateStory:t=>trace(t)!==null});
 if(validation.status!=='tested'||validation.mutationAccepts!==0)return {record:{...record,status:'rejected-validation',validation},genome:null};
 const examples=fixtures().map(f=>{
  const result=c.run('encode',[f.payload]).value;assert.equal(result.tag,'some');
  const text=result.value,theme=trace(text);assert.ok(theme);
  assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:f.payload});
  assert.equal(text.split(' ').length,capacity.find(r=>r.size===f.bytes).words);
  return {bytes:f.bytes,index:f.index,theme,text,textSha256:sha(text)};
 });
 return {record:{...record,status:'research-qualified',validation,examples},genome};
}
function main(){
 const [source,out]=process.argv.slice(2);assert.ok(source&&out,'Usage: glimmerfable-theme-continuity.mjs REVIEWED_ARTIFACT OUTPUT');
 mkdirSync(out);
 const records=[];
 for(const form of FORMS){
  let result;
  try{result=evaluate(source,form);}catch(e){result={record:{form,status:'construction-error',reason:String(e.message).slice(0,240)},genome:null};}
  records.push(result.record);
  if(result.genome)writeFileSync(join(out,result.record.id+'.genome.json'),JSON.stringify(result.genome,null,2)+'\n',{flag:'wx'});
 }
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,records,selectedModel:null,humanMemorabilityMeasured:false,
  limitations:'Shared declared lexical domain only; does not prove event continuity, shared entities, English grammaticality or human recall.'},null,2)+'\n',{flag:'wx'});
 assert.ok(records.every(r=>r.status==='research-qualified'),'Inspect rejected theme variants');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
