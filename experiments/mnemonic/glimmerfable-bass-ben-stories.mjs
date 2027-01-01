// Authored fictional source language, not an existing reference-qualified corpus.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,SIZES,syntheticFixtures,validateCandidate,canonicalSentence} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {unionLanguage,qualifyLanguage} from './grammar-language-policy.mjs';
import {canonicalJSON} from './functional-ir.mjs';

export const DOMAIN='BFL-glimmerfable-bass-ben-stories/1';
export const MODES=Object.freeze(['free','staged']);
export const STAGES=Object.freeze(['opening','middle','ending']);
const sha=x=>createHash('sha256').update(x).digest('hex');
const raw=readFileSync(new URL('./bass-ben-story-sources-v1.json',import.meta.url));
export const SOURCE=JSON.parse(raw);
const word=w=>typeof w==='string'&&/^[a-z]+$/.test(w);
export function stageGraph(stage){
 assert.ok(word(stage.subject)&&Array.isArray(stage.frames)&&stage.frames.length);
 const nodes={root:{accept:false,edges:[{words:[stage.subject],to:'action'}]},action:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 const used=new Set();
 for(const [i,f] of stage.frames.entries()){
  for(const list of [f.verbs,f.objects,f.modifiers])assert.ok(Array.isArray(list)&&list.length&&list.every(word)&&new Set(list).size===list.length);
  assert.ok(!f.objects.some(w=>f.modifiers.includes(w)));
  for(const v of f.verbs){assert.ok(!used.has(v));used.add(v);}
  const target='target'+i,modified='modified'+i;
  nodes.action.edges.push({words:f.verbs,to:target});
  nodes[target]={accept:false,edges:[{words:f.objects,to:'end'},{words:f.modifiers,to:modified}]};
  nodes[modified]={accept:false,edges:[{words:f.objects,to:'end'}]};
 }
 const graph={start:'root',nodes};compileCountedGrammar('stage',graph);return graph;
}
export function resources(mode,source=SOURCE){
 assert.ok(MODES.includes(mode));
 assert.equal(source.schema,'BFL-bass-ben-story-sources/1');
 assert.equal(source.status,'authored-research-draft');
 const cast=source.cast.map(c=>c.token);
 assert.deepEqual(cast,['ben','carlos','snail']);
 assert.deepEqual(source.themes.map(t=>t.id),['adventure','music','racing']);
 assert.equal(new Set(source.themes.map(t=>t.opening.subject)).size,3);
 const sentences=[];
 for(const t of source.themes){
  assert.deepEqual(STAGES.map(k=>t[k].subject).sort(),[...cast].sort());
  for(const k of STAGES)sentences.push({id:t.id+'-'+k,graph:stageGraph(t[k])});
 }
 if(mode==='free'){
  const graph=sentences.map(s=>s.graph).reduce((a,b)=>unionLanguage(a,b));
  return {sentences:[{id:'cast-free',graph}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'cast-free',to:0,maxWords:4}]}]}]};
 }
 // Each opening identifies its theme. At least one companion clause, then
 // a distinct closing character. No extra surface tag or punctuation.
 const states=[{accept:false,edges:[]}],done=7;
 for(const [i,t] of source.themes.entries()){
  const required=1+2*i,loop=required+1;
  states[0].edges.push({grammar:t.id+'-opening',to:required,maxWords:4});
  states.push({accept:false,edges:[{grammar:t.id+'-middle',to:loop,maxWords:4}]});
  states.push({accept:false,edges:[{grammar:t.id+'-middle',to:loop,maxWords:4},{grammar:t.id+'-ending',to:done,maxWords:4}]});
 }
 states.push({accept:true,edges:[]});return {sentences,stories:[{id:'story',states}]};
}
export function counts(resource,maxWords){
 assert.ok(Number.isInteger(maxWords)&&maxWords>=0&&maxWords<=1024);
 const grammars=new Map(resource.sentences.map(s=>[s.id,compileCountedGrammar(s.id,s.graph).rows]));
 const states=resource.stories[0].states,dp=states.map(s=>[s.accept?1n:0n]);
 for(let w=1;w<=maxWords;w++)for(const [i,s] of states.entries()){
  let n=0n;
  for(const e of s.edges)for(const r of grammars.get(e.grammar))if(r.words<=e.maxWords&&r.words<=w)n+=r.capacity*dp[e.to][w-r.words];
  dp[i].push(n);
 }
 return dp[0];
}
export function traceFor(resource){
 const grammars=new Map(resource.sentences.map(s=>[s.id,compileCountedGrammar(s.id,s.graph).rows]));
 const states=resource.stories[0].states;
 return text=>{
  if(!canonicalSentence(text))return null;
  let state=0;const path=[];
  for(const c of text.slice(0,-1).split('. ')){
   const ws=c.toLowerCase().split(' ');
   const matches=states[state].edges.filter(e=>{
    const r=grammars.get(e.grammar).find(r=>r.words===ws.length);
    return ws.length<=e.maxWords&&r&&r.rankWords(ws)!==null;
   });
   if(matches.length!==1)return null;
   const e=matches[0];path.push(e.grammar);state=e.to;
  }
  return states[state].accept?path:null;
 };
}
export function fixtures(){
 return [32,33].flatMap(bytes=>Array.from({length:8},(_,index)=>{
  const d=DOMAIN+':'+bytes+':'+index;
  return {bytes,index,payload:(sha(d)+sha(d+':extra')).slice(0,bytes*2)};
 }));
}
export function evaluate(mode){return evaluateResource(mode,resources(mode));}
// Shared qualification path; callers must provide a separately audited resource.
export function evaluateResource(mode,resource,{schema,literalCapacity=false}={}){
 const genome=makeFixedSeed({source:{...makeSeed({checkBytes:4}),...(schema?{schema}:{}),resources:resource},checkBytes:4,placement:'prefix',multiplier:17,spread:true,literalCapacity});
 const c=compileGenome(genome),certificate=verifyConstruction(genome),language=qualifyLanguage(genome,'open');
 const schedule=SIZES.map(size=>Number(c.run('wordsFor',[BigInt(size)]).value));
 const dp=counts(resource,Math.max(64,...schedule));let prev=0;
 const capacity=SIZES.map((size,i)=>{
  const words=schedule[i],target=1n<<BigInt(8*(size+4));
  assert.ok(dp[words]>=target&&dp.slice(prev+1,words).every(n=>n<target));
  assert.equal(c.exactBounds('story',BigInt(words)).capacity,dp[words]);prev=words;
  return {size,words,target:target.toString(),exactCapacity:dp[words].toString()};
 });
 const base={mode,id:c.id,sourceSha256:sha(raw),certificate,language,capacity};
 if(certificate.status!=='construction-verified'||certificate.checksumBits!==32||language.status!=='open-research')return {record:{...base,status:'rejected-before-sampling'},genome:null};
 const trace=traceFor(resource);
 const validation=validateCandidate(genome,{fixtures:[...new Set([...syntheticFixtures(0),...fixtures().map(f=>f.payload)])],validateStory:t=>trace(t)!==null});
 if(validation.status!=='tested'||validation.mutationAccepts!==0)return {record:{...base,status:'rejected-validation',validation},genome:null};
 const examples=fixtures().map(f=>{
  const out=c.run('encode',[f.payload]).value;assert.equal(out.tag,'some');
  const text=out.value,path=trace(text);assert.ok(path);
  assert.deepEqual(c.run('decode',[text]).value,{tag:'some',value:f.payload});
  assert.equal(text.split(' ').length,capacity.find(r=>r.size===f.bytes).words);
  return {bytes:f.bytes,index:f.index,text,textSha256:sha(text),path};
 });
 return {record:{...base,status:'research-qualified',validation,examples},genome};
}
function main(){
 const [out]=process.argv.slice(2);assert.ok(out&&process.argv.length===3,'Usage: glimmerfable-bass-ben-stories.mjs OUTPUT');
 mkdirSync(out);const records=[];
 for(const mode of MODES){
  let result;try{result=evaluate(mode);}catch(e){result={record:{mode,status:'construction-error',reason:String(e.message).slice(0,240)},genome:null};}
  records.push(result.record);
  if(result.genome)writeFileSync(join(out,result.record.id+'.genome.json'),JSON.stringify(result.genome,null,2)+'\n',{flag:'wx'});
 }
 writeFileSync(join(out,'report.json'),JSON.stringify({schema:DOMAIN,sourceSha256:sha(raw),records,selectedModel:null,humanMemorabilityMeasured:false,
 limitations:'Authored fictional draft, open-research language policy, finite staged structure only; not canon verification, grammaticality or human narrative/recall evidence.'},null,2)+'\n',{flag:'wx'});
 assert.ok(records.every(r=>r.status==='research-qualified'),'Inspect rejected variants');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
