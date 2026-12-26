// Lossless research transport for canonical BFL genomes.
// No new genome schema, rank ordering, checksum input or decoder primitive.
// The restored object is exactly the original canonical genome.
import { createHash } from 'node:crypto';
import { canonicalJSON } from './functional-ir.mjs';
import { compileGenome,EXPANDED_SCHEMA,EXPANDED_RESOURCE_LIMITS,LARGE_SCHEMA,LARGE_RESOURCE_LIMITS } from './functional-genome.mjs';
export const ARCHIVE_SCHEMA='BFL-genome-archive/1';
const MAX_ARCHIVE=32000000,MAX_LISTS=500000,MAX_WORDS=500000;
const hash=s=>createHash('sha256').update(s).digest('hex');
const token=w=>typeof w==='string'&&/^[a-z]{1,64}$/.test(w);
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const fail=m=>{throw Error('Invalid genome archive: '+m);};
function fields(x,ks){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==ks.length||ks.some(k=>!Object.hasOwn(x,k)))fail('unexpected fields '+ks.join(','));
}
function limit(schema){
 if(schema==='BFL/0')return 1000000;
 if(schema===EXPANDED_SCHEMA)return EXPANDED_RESOURCE_LIMITS.jsonChars;
 if(schema===LARGE_SCHEMA)return LARGE_RESOURCE_LIMITS.jsonChars;
 return fail('unknown genome schema');
}
// A nonnegative integer is a singleton dictionary ID. [start,count]
// denotes an ascending contiguous run of at least two dictionary IDs.
// This representation keeps arbitrary list permutations exactly.
function runs(ids){
 const out=[];
 for(let i=0;i<ids.length;){
  const start=ids[i];let j=i+1;
  while(j<ids.length&&ids[j]===start+j-i)j++;
  out.push(j-i===1?start:[start,j-i]);i=j;
 }
 return out;
}
export function packGenome(input){
 const raw=canonicalJSON(input);
 if(raw.length>limit(input?.schema))fail('original genome size');
 const genome=JSON.parse(raw);
 // Only losslessly supported graph shapes, never silently strip extra data.
 fields(genome,['schema','resources','program']);
 fields(genome.resources,['sentences','stories']);
 if(!Array.isArray(genome.resources.sentences)||genome.resources.sentences.length>16)fail('sentence count');
 compileGenome(genome);
 const vocabulary=new Set(),lists=[],listIds=new Map();
 for(const s of genome.resources.sentences){
  fields(s,['id','graph']);fields(s.graph,['start','nodes']);
  for(const n of Object.values(s.graph.nodes)){
   fields(n,['accept','edges']);
   for(const e of n.edges){
    fields(e,['words','to']);for(const w of e.words)vocabulary.add(w);
   }
  }
 }
 const words=[...vocabulary].sort();
 if(words.length>MAX_WORDS)fail('dictionary size');
 const wordIds=new Map(words.map((w,i)=>[w,i]));
 function intern(ws){
  const key=JSON.stringify(ws);
  if(!listIds.has(key)){listIds.set(key,lists.length);lists.push(runs(ws.map(w=>wordIds.get(w))));}
  return listIds.get(key);
 }
 const sentences=genome.resources.sentences.map(s=>({id:s.id,start:s.graph.start,
  nodes:Object.entries(s.graph.nodes).map(([id,n])=>({id,accept:n.accept,edges:n.edges.map(e=>({to:e.to,list:intern(e.words)}))}))}));
 const archive={schema:ARCHIVE_SCHEMA,genomeSchema:genome.schema,genomeSha256:hash(raw),genomeChars:raw.length,
  words,lists,sentences,stories:genome.resources.stories,program:genome.program};
 if(canonicalJSON(archive).length>(genome.schema===LARGE_SCHEMA?MAX_ARCHIVE:8000000))fail('packed size');
 return archive;
}
export function unpackGenome(input){
 // Input is data only, and callers reading disk should cap file bytes
 // before parsing. Enforce bounds before expanding any references.
 const serialized=canonicalJSON(input);
 if(serialized.length>MAX_ARCHIVE)fail('packed size');
 const a=JSON.parse(serialized);
 fields(a,['schema','genomeSchema','genomeSha256','genomeChars','words','lists','sentences','stories','program']);
 if(serialized.length>(a.genomeSchema===LARGE_SCHEMA?MAX_ARCHIVE:8000000))fail('packed size');
 if(a.schema!==ARCHIVE_SCHEMA||typeof a.genomeSha256!=='string'||!/^[0-9a-f]{64}$/.test(a.genomeSha256)||!integer(a.genomeChars,1,limit(a.genomeSchema)))fail('header');
 if(!Array.isArray(a.words)||!a.words.length||a.words.length>MAX_WORDS||a.words.some((w,i)=>!token(w)||i>0&&a.words[i-1]>=w))fail('dictionary');
 if(!Array.isArray(a.lists)||!a.lists.length||a.lists.length>MAX_LISTS||!Array.isArray(a.sentences)||!a.sentences.length||a.sentences.length>16)fail('resource count');
 // First validate run bounds and lengths. A short archive may refer to a
 // long list many times: charge the expanded length at EVERY edge.
 const tokenBudget=a.genomeSchema===LARGE_SCHEMA?LARGE_RESOURCE_LIMITS.tokenOccurrences:EXPANDED_RESOURCE_LIMITS.tokenOccurrences;
 const lengths=[],usedLists=new Set(),usedWords=new Set();
 let distinctTokens=0;
 for(const list of a.lists){
  if(!Array.isArray(list)||!list.length||list.length>65536)fail('list');
  let length=0;
  for(const run of list){
   if(Array.isArray(run)){
    if(run.length!==2||!integer(run[0],0,a.words.length-1)||!integer(run[1],2,a.words.length-run[0]))fail('dictionary run');
    length+=run[1];
   }else{if(!integer(run,0,a.words.length-1))fail('dictionary ID');length++;}
   if(length>65536)fail('edge size');
  }
  lengths.push(length);distinctTokens+=length;
  if(distinctTokens>tokenBudget)fail('stored token budget');
 }
 let occurrences=0;
 for(const s of a.sentences){
  fields(s,['id','start','nodes']);
  if(!Array.isArray(s.nodes)||!s.nodes.length||s.nodes.length>1024)fail('node count');
  const seen=new Set();
  for(const n of s.nodes){
   fields(n,['id','accept','edges']);
   if(typeof n.id!=='string'||!/^[a-zA-Z0-9_-]+$/.test(n.id)||['__proto__','constructor','prototype'].includes(n.id)||seen.has(n.id)||typeof n.accept!=='boolean'||!Array.isArray(n.edges)||n.edges.length>256)fail('node');
   seen.add(n.id);
   for(const e of n.edges){
    fields(e,['to','list']);
    if(typeof e.to!=='string'||!integer(e.list,0,a.lists.length-1))fail('edge reference');
    usedLists.add(e.list);occurrences+=lengths[e.list];
    if(occurrences>tokenBudget)fail('expanded token budget');
    // Each occurrence consumes at least a quoted one-letter JSON token.
    if(occurrences*3>a.genomeChars)fail('expanded size lower bound');
   }
  }
 }
 if(usedLists.size!==a.lists.length)fail('unused lists');
 const decoded=a.lists.map(list=>{
  const ws=[],seen=new Set();
  function add(i){if(seen.has(i))fail('duplicate token in list');seen.add(i);usedWords.add(i);ws.push(a.words[i]);}
  for(const r of list){if(Array.isArray(r))for(let i=r[0];i<r[0]+r[1];i++)add(i);else add(r);}
  return ws;
 });
 if(usedWords.size!==a.words.length)fail('unused dictionary entries');
 // Exact expanded string length contribution from word lists, before
 // constructing a potentially oversized restored genome.
 const listChars=decoded.map(ws=>JSON.stringify(ws).length);
 let chars=0;
 for(const s of a.sentences)for(const n of s.nodes)for(const e of n.edges){
  chars+=listChars[e.list];if(chars>a.genomeChars)fail('expanded size lower bound');
 }
 const sentences=a.sentences.map(s=>({id:s.id,graph:{start:s.start,nodes:Object.fromEntries(s.nodes.map(n=>[n.id,{accept:n.accept,edges:n.edges.map(e=>({to:e.to,words:[...decoded[e.list]]}))}]))}}));
 const genome={schema:a.genomeSchema,resources:{sentences,stories:a.stories},program:a.program};
 const raw=canonicalJSON(genome);
 if(raw.length!==a.genomeChars||hash(raw)!==a.genomeSha256)fail('restored genome digest or size mismatch');
 compileGenome(genome);
 return genome;
}
export function archiveStats(genome,archive=packGenome(genome)){
 const originalChars=canonicalJSON(genome).length,archiveChars=canonicalJSON(archive).length;
 const edges=genome.resources.sentences.flatMap(s=>Object.values(s.graph.nodes).flatMap(n=>n.edges));
 return {originalChars,archiveChars,ratio:archiveChars/originalChars,edgeCount:edges.length,
  tokenOccurrences:edges.reduce((n,e)=>n+e.words.length,0),dictionaryWords:archive.words.length,distinctOrderedLists:archive.lists.length,
  storedRuns:archive.lists.reduce((n,l)=>n+l.length,0)};
}
