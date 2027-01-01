// Research-only persistent grammatical subject constructions.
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

export const SUBJECTS=Object.freeze([
 ['records','accountants'],['records','archivists'],
 ['inspection','engineers'],['inspection','mechanics'],
 ['laboratory','biologists'],['laboratory','chemists']
].map(Object.freeze));
export const FORMS=Object.freeze(['triples','modified']);
export const DOMAIN='BFL-glimmerfable-subject-continuity/1';
const sha=x=>createHash('sha256').update(x).digest('hex');
const ledger=()=>JSON.parse(readFileSync(new URL('../../docs/research-paper/glimmerfable-theme-continuity-hosted-v1.json',import.meta.url)));

export function subjectGraph(graph,theme,subject){
 const copy=JSON.parse(JSON.stringify(graph));
 const action=theme+'-action';
 let restricted=0;
 for(const state of [copy.start,'actor']){
  if(!copy.nodes[state])continue;
  for(const edge of copy.nodes[state].edges)if(edge.to===action){
   assert.ok(edge.words.includes(subject),'Subject missing from source edge');
   edge.words=[subject];restricted++;
  }
 }
 assert.ok(restricted>=1);
 compileCountedGrammar('subject',copy);
 return copy;
}
export function resources(parent){
 const source=new Map(parent.sentences.map(s=>[s.id,s.graph]));
 const sentences=[],states=[{accept:false,edges:[]}];
 for(const [i,[theme,subject]] of SUBJECTS.entries()){
  const first=subject+'-first',tail=subject+'-tail';
  sentences.push({id:first,graph:subjectGraph(source.get(theme+'-first'),theme,subject)},
                 {id:tail,graph:subjectGraph(source.get(theme+'-tail'),theme,subject)});
  states[0].edges.push({grammar:first,to:i+1,maxWords:3});
  states.push({accept:true,edges:[{grammar:tail,to:i+1,maxWords:5}]});
 }
 assert.ok(sentences.length<=16&&states.length<=16);
 const roots=sentences.filter(s=>s.id.endsWith('-first')).map(s=>s.graph.nodes[s.graph.start].edges.flatMap(e=>e.words));
 assert.equal(new Set(roots.flat()).size,SUBJECTS.length);
 assert.ok(roots.every(r=>r.length===1));
 return {sentences,stories:[{id:'story',states}]};
}
const rows=s=>compileCountedGrammar(s.id,s.graph).rows;
export function subjectCounts(resource,maxWords){
 assert.ok(Number.isSafeInteger(maxWords)&&maxWords>=0&&maxWords<=1024);
 const counts=Array(maxWords+1).fill(0n),bySubject={};
 for(const [theme,subject] of SUBJECTS){
  const first=rows(resource.sentences.find(s=>s.id===subject+'-first'));
  const tail=rows(resource.sentences.find(s=>s.id===subject+'-tail'));
  assert.ok(first.length===1&&first[0].words===3&&tail.every(r=>r.words>=3&&r.words<=5));
  const dp=[1n];
  for(let w=1;w<=maxWords;w++)dp.push(tail.reduce((s,r)=>s+(r.words<=w?r.capacity*dp[w-r.words]:0n),0n));
  for(let w=3;w<=maxWords;w++)counts[w]+=first[0].capacity*dp[w-3];
  const entries=rs=>rs.map(r=>({words:r.words,capacity:r.capacity.toString()}));
  bySubject[subject]={theme,first:entries(first),tail:entries(tail)};
 }
 return {counts,bySubject};
}
export function traceFor(resource){
 const grammars=new Map(resource.sentences.map(s=>[s.id,rows(s)]));
 const match=(id,ws)=>{const r=grammars.get(id).find(r=>r.words===ws.length);return Boolean(r&&r.rankWords(ws)!==null);};
 return text=>{
  if(!canonicalSentence(text))return null;
  const clauses=text.slice(0,-1).split('. ').map(c=>c.toLowerCase().split(' '));
  const possible=SUBJECTS.filter(([,s])=>match(s+'-first',clauses[0]));
  if(possible.length!==1)return null;
  const [theme,subject]=possible[0];
  return clauses.slice(1).every(ws=>match(subject+'-tail',ws))?{theme,subject}:null;
 };
}
export function fixtures(){
 return [32,33].flatMap(bytes=>Array.from({length:8},(_,index)=>{
  const d=DOMAIN+':'+bytes+':'+index;
  return {bytes,index,payload:(sha(d)+sha(d+':extra')).slice(0,bytes*2)};
 }));
}
export function evaluate(source,form){
 assert.ok(FORMS.includes(form));
 const parent=ledger().variants.find(v=>v.form===form);
 const raw=readFileSync(join(source,parent.id+'.genome.json'));assert.equal(sha(raw),parent.fileSha256);
 const g=JSON.parse(raw);assert.equal(sha(canonicalJSON(g)),parent.id);
 const resource=resources(g.resources);
 const genome=makeFixedSeed({source:{...g,resources:resource},checkBytes:4,placement:'prefix',multiplier:17,spread:true});
 const c=compileGenome(genome),certificate=verifyConstruction(genome),language=qualifyLanguage(genome,'reference');
 const schedule=SIZES.map(size=>Number(c.run('wordsFor',[BigInt(size)]).value));
 const {counts,bySubject}=subjectCounts(resource,Math.max(64,...schedule));
 let prev=0;
 const capacity=SIZES.map((size,i)=>{
  const words=schedule[i],target=1n<<BigInt(8*(size+4));
  assert.ok(counts[words]>=target&&counts.slice(prev+1,words).every(n=>n<target));
  assert.equal(c.exactBounds('story',BigInt(words)).capacity,counts[words]);prev=words;
  return {size,words,parentWords:parent.words[i],extraWords:words-parent.words[i],exactCapacity:counts[words].toString(),target:target.toString()};
 });
 const base={form,id:c.id,sourceId:parent.id,bySubject,capacity,certificate,language};
 if(certificate.status!=='construction-verified'||certificate.checksumBits!==32||language.status!=='reference-qualified')
  return {record:{...base,status:'rejected-before-sampling'},genome:null};
 const trace=traceFor(resource);
 const validation=validateCandidate(genome,{fixtures:[...new Set([...syntheticFixtures(0),...fixtures().map(f=>f.payload)])],validateStory:t=>trace(t)!==null});
 if(validation.status!=='tested'||validation.mutationAccepts!==0)return {record:{...base,status:'rejected-validation',validation},genome:null};
 const examples=fixtures().map(f=>{
  const result=c.run('encode',[f.payload]).value;assert.equal(result.tag,'some');
  const text=result.value,continuity=trace(text);assert.ok(continuity);
  assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:f.payload});
  assert.equal(text.split(' ').length,capacity.find(r=>r.size===f.bytes).words);
  return {bytes:f.bytes,index:f.index,...continuity,text,textSha256:sha(text)};
 });
 return {record:{...base,status:'research-qualified',validation,examples},genome};
}
function main(){
 const [source,out]=process.argv.slice(2);assert.ok(source&&out&&process.argv.length===4,'Usage: glimmerfable-subject-continuity.mjs THEME_ARTIFACT OUTPUT');
 mkdirSync(out);const records=[];
 for(const form of FORMS){
  let result;
  try{result=evaluate(source,form);}catch(e){result={record:{form,status:'construction-error',reason:String(e.message).slice(0,240)},genome:null};}
  records.push(result.record);
  if(result.genome)writeFileSync(join(out,result.record.id+'.genome.json'),JSON.stringify(result.genome,null,2)+'\n',{flag:'wx'});
 }
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,subjects:SUBJECTS,records,selectedModel:null,humanMemorabilityMeasured:false,
 limitations:'Repeated grammatical subject role and domain, not proof of shared real-world referents, event causality, narrative quality or human recall.'},null,2)+'\n',{flag:'wx'});
 assert.ok(records.every(r=>r.status==='research-qualified'),'Inspect rejected subject variants');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
