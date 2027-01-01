// Construct new research-only genomes from declared subject–verb–object
// reference languages. No changes to the frozen codecs or arbitrary input.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,syntheticFixtures,validateCandidate,canonicalSentence,SIZES} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {qualifyLanguage,unionLanguage} from './grammar-language-policy.mjs';
import {reviewedAbsurdGraph,reviewedDiligentGraph} from './reviewed-source.mjs';
import {canonicalJSON} from './functional-ir.mjs';

export const DOMAIN='BFL-glimmerfable-reviewed-clauses/1';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const VARIANTS=Object.freeze(['absurd','diligent','mixed'].flatMap(style=>['triples','modified'].map(form=>style+'-'+form)));

// Exact number of sequences of complete sentences of total word count w.
// Canonical punctuation preserves sentence boundaries, so the convolution
// counts different segmentations separately. BigInt, never float capacity.
export function storyCounts(rows,maxWords){
 assert.ok(Number.isSafeInteger(maxWords)&&maxWords>=0&&maxWords<=1024);
 assert.ok(rows.length&&new Set(rows.map(r=>r.words)).size===rows.length);
 for(const r of rows)assert.ok(Number.isInteger(r.words)&&r.words>=3&&r.words<=5&&typeof r.capacity==='bigint'&&r.capacity>0n);
 const out=[1n];
 for(let w=1;w<=maxWords;w++)out.push(rows.reduce((s,r)=>s+(r.words<=w?r.capacity*out[w-r.words]:0n),0n));
 return out;
}
export function graphFor(name){
 assert.ok(VARIANTS.includes(name),'Unknown clause variant');
 const [style,form]=name.split('-'),options={triplesOnly:form==='triples'};
 if(style==='absurd')return reviewedAbsurdGraph(options);
 if(style==='diligent')return reviewedDiligentGraph(options);
 // Product union removes duplicate accepted sentences and overlapping
 // outgoing words; never simply add the two language cardinalities.
 return unionLanguage(reviewedAbsurdGraph(options),reviewedDiligentGraph(options));
}
export function storyAccepted(text,rows){
 return canonicalSentence(text)&&text.slice(0,-1).split('. ').every(s=>{
  const ws=s.toLowerCase().split(' ');
  const r=rows.find(r=>r.words===ws.length);
  return r!==undefined&&r.rankWords(ws)!==null;
 });
}
export function transferFixtures(){
 return [32,33].flatMap(bytes=>Array.from({length:8},(_,index)=>{
  const d=DOMAIN+':'+bytes+':'+index;
  return {bytes,index,payload:(sha(d)+sha(d+':extra')).slice(0,bytes*2)};
 }));
}
export function candidate(name){
 const graph=graphFor(name),rows=compileCountedGrammar('reviewed-clause',graph).rows;
 assert.ok(rows.every(r=>r.words>=3&&r.words<=5),'Unexpected short clause');
 const source=makeSeed({mode:'absurd',checkBytes:4});
 // A single repeating grammar ensures unambiguous sentence resource
 // routing, including for the mixed union.
 source.resources={sentences:[{id:'reviewed-clause',graph}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'reviewed-clause',to:0,maxWords:5}]}]}]};
 const genome=makeFixedSeed({source,checkBytes:4,placement:'prefix',multiplier:17,spread:true});
 const c=compileGenome(genome),certificate=verifyConstruction(genome);
 const counts=storyCounts(rows,Math.max(64,...SIZES.map(size=>Number(c.run('wordsFor',[BigInt(size)]).value))));
 const capacity=Object.fromEntries(SIZES.map(size=>{
  const w=Number(c.run('wordsFor',[BigInt(size)]).value),target=1n<<BigInt(8*(size+4));
  return [size,{words:w,target:target.toString(),exactCapacity:counts[w].toString()}];
 }));
 let priorWords=0;
 for(const size of SIZES){
  const r=capacity[size],target=BigInt(r.target);
  assert.ok(counts[r.words]>=target,'Exact schedule insufficient');
  assert.ok(counts.slice(priorWords+1,r.words).every(n=>n<target),'Not shortest distinct schedule');
  assert.equal(c.exactBounds('story',BigInt(r.words)).capacity,counts[r.words]);
  priorWords=r.words;
 }
 const budgets=[23,24,30,36,48,64].map(words=>({words,exactCapacity:counts[words].toString(),
   enough256:counts[words]>=(1n<<288n),enough264:counts[words]>=(1n<<296n)}));
 return {genome,c,rows,certificate,capacity,budgets};
}
export function evaluate(name){
 const {genome,c,rows,certificate,capacity,budgets}=candidate(name);
 const language=qualifyLanguage(genome,'reference');
 const base={name,id:c.id,grammarSha256:sha(canonicalJSON(genome.resources)),
  clauseCounts:rows.map(r=>({words:r.words,capacity:r.capacity.toString()})),
  capacity,budgets,certificate,language,qualifies23:capacity[32].words<=23,
  qualifies24:capacity[33].words<=24};
 if(certificate.status!=='construction-verified'||certificate.checksumBits!==32||language.status!=='reference-qualified')
  return {record:{...base,status:'rejected-before-sampling'},genome:null};
 const fixtures=[...new Set([...syntheticFixtures(0),...transferFixtures().map(f=>f.payload)])];
 const validation=validateCandidate(genome,{fixtures,validateStory:text=>storyAccepted(text,rows)});
 if(validation.status!=='tested'||validation.mutationAccepts!==0)
  return {record:{...base,status:'rejected-validation',validation},genome:null};
 const examples=transferFixtures().map(f=>{
  const encoded=c.run('encode',[f.payload]).value;
  assert.equal(encoded.tag,'some');
  assert.ok(storyAccepted(encoded.value,rows));
  assert.deepEqual(c.run('decode',[encoded.value]).value,{tag:'some',value:f.payload});
  const clauses=encoded.value.slice(0,-1).split('. ').map(s=>s.split(' ').length);
  assert.equal(clauses.reduce((a,b)=>a+b,0),capacity[f.bytes].words);
  return {bytes:f.bytes,index:f.index,text:encoded.value,textSha256:sha(encoded.value),clauses};
 });
 return {record:{...base,status:'research-qualified',validation,examples},genome};
}
function main(){
 const [out]=process.argv.slice(2);
 assert.ok(out&&process.argv.length===3,'Usage: glimmerfable-reviewed-clauses.mjs OUTPUT_DIRECTORY');
 mkdirSync(out);
 const records=[];
 for(const name of VARIANTS){
  // Record genuine failures instead of discarding unfavorable variants.
  let result;
  try{result=evaluate(name);}catch(e){result={record:{name,status:'construction-error',reason:String(e.message).slice(0,240)},genome:null};}
  records.push(result.record);
  if(result.genome)writeFileSync(join(out,result.record.id+'.genome.json'),JSON.stringify(result.genome,null,2)+'\n',{flag:'wx'});
 }
 const report={schema:DOMAIN,variants:VARIANTS,records,selectedModel:null,
  humanAcceptabilityMeasured:false,humanMemorabilityMeasured:false,
  limitations:'Declared reference-language membership, not proof of English grammaticality, narrative continuity or human memorability. New immutable experimental IDs only; no frozen codec changes.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 assert.ok(records.some(r=>r.status==='research-qualified'),'No variant qualified; inspect report');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
