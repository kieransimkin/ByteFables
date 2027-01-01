// BFL genome compiler and exact story-DFA primitives. Public/synthetic only.
import { createHash } from 'node:crypto';
import { compileCountedGrammar } from './counted-grammar.mjs';
import { rankMachineStory, unrankMachineStory } from './alternating.mjs';
import { CandidateFault, canonicalJSON, compileProgram } from './functional-ir.mjs';
const fault=(code,message)=>{throw new CandidateFault(code,message);};
const hash=s=>createHash('sha256').update(s).digest('hex');
const ID=/^[a-z][a-z0-9-]{0,63}$/;
export const SIZES=Object.freeze([32,33,256,264]);
export const EXPANDED_SCHEMA='BFL/0-expanded';
export const LARGE_SCHEMA='BFL/0-large';
// New immutable resource tier; legacy schemas and limits remain unchanged.
export const XL_SCHEMA='BFL/0-xl';
export const XL_RESOURCE_LIMITS=Object.freeze({jsonChars:64000000,tokenOccurrences:4000000});
export const LARGE_RESOURCE_LIMITS=Object.freeze({jsonChars:32000000,tokenOccurrences:2000000});
export const EXPANDED_RESOURCE_LIMITS=Object.freeze({jsonChars:8000000,tokenOccurrences:500000});
export const canonicalSentence=s=>typeof s==='string'&&/^[A-Z][a-z]*(?: [a-z]+)*\.(?: [A-Z][a-z]*(?: [a-z]+)*\.)*$/.test(s)&&!s.endsWith('\n');
const none=()=>Object.freeze({tag:'none'}),some=value=>Object.freeze({tag:'some',value});
function fields(x,keys){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==keys.length||keys.some(k=>!Object.hasOwn(x,k)))fault('schema','Expected '+keys.join(','));
}
function resources(spec,resourceLimits=null){
 const sentenceLimit=(resourceLimits===LARGE_RESOURCE_LIMITS||resourceLimits===XL_RESOURCE_LIMITS)?160:16;
 const stateLimit=(resourceLimits===LARGE_RESOURCE_LIMITS||resourceLimits===XL_RESOURCE_LIMITS)?160:16;
 let tokenOccurrences=0;
 fields(spec,['sentences','stories']);
 if(!Array.isArray(spec.sentences)||!Array.isArray(spec.stories)||spec.sentences.length>sentenceLimit||spec.stories.length>16)fault('schema','Resource count exceeded');
 const grammars=new Map(),stories=new Map();
 for(const g of spec.sentences){
  fields(g,['id','graph']);
  if(!ID.test(g.id)||grammars.has(g.id))fault('schema','Invalid grammar ID');
  if(resourceLimits){
   for(const n of Object.values(g.graph?.nodes??{}))for(const e of Array.isArray(n?.edges)?n.edges:[]){
    if(Array.isArray(e?.words))tokenOccurrences+=e.words.length;
    if(tokenOccurrences>resourceLimits.tokenOccurrences)fault('resource','Expanded grammar token occurrence budget exceeded');
   }
  }
  let pack;try{pack=compileCountedGrammar(g.id,g.graph);}catch(e){fault('grammar',e.message);}
  const roots=new Set(g.graph.nodes[g.graph.start].edges.flatMap(e=>e.words));
  grammars.set(g.id,{pack,roots});
 }
 for(const s of spec.stories){
  fields(s,['id','states']);
  if(!ID.test(s.id)||stories.has(s.id)||!Array.isArray(s.states)||!s.states.length||s.states.length>stateLimit)fault('grammar','Invalid story automaton');
  const machine=s.states.map(state=>{
   fields(state,['accept','edges']);
   if(typeof state.accept!=='boolean'||!Array.isArray(state.edges)||state.edges.length>16)fault('grammar','Invalid story state');
   const seen=new Set(),edges=[];
   for(const e of state.edges){
    fields(e,['grammar','to','maxWords']);
    const g=grammars.get(e.grammar);
    if(!g||!Number.isSafeInteger(e.to)||e.to<0||e.to>=s.states.length||!Number.isSafeInteger(e.maxWords)||e.maxWords<1||e.maxWords>64)fault('grammar','Invalid story transition');
    // Conservative sufficient condition for disjoint outgoing sentence languages.
    for(const w of g.roots){if(seen.has(w))fault('grammar','Ambiguous story transition');seen.add(w);}
    const rows=g.pack.rows.filter(r=>r.words<=e.maxWords);
    if(!rows.length)fault('grammar','Transition has no sentence');
    for(const row of rows)edges.push({row,to:e.to});
   }
   return {accept:state.accept,edges};
  });
  const reachable=new Set([0]),live=new Set(machine.flatMap((s,i)=>s.accept?[i]:[]));
  for(let i=0;i<machine.length;i++){
   for(const n of [...reachable])for(const e of machine[n].edges)reachable.add(e.to);
   for(let n=0;n<machine.length;n++)if(machine[n].edges.some(e=>live.has(e.to)))live.add(n);
  }
  if(reachable.size!==machine.length||live.size!==machine.length||!machine[0].edges.length)fault('grammar','Unreachable or nonproductive story state');
  stories.set(s.id,{id:s.id,machine});
 }
 return stories;
}
function rankPlan(pack,limit,spend){
 if(typeof limit!=='bigint'||limit<1n||limit>(1n<<2304n))fault('domain','Invalid capacity limit');
 const byState=pack.machine.map(s=>[s.accept?1n:0n]);let capacity=0n,work=0;
 for(let w=1;w<=1024;w++){
  for(let s=0;s<pack.machine.length;s++){
   let c=0n;
   for(const {row,to} of pack.machine[s].edges){
    work++;spend(1);
    if(row.words<=w)c+=row.capacity*byState[to][w-row.words];
   }
   byState[s].push(c);
  }
  capacity+=byState[0][w];
  if(capacity>=limit)return {pack,byState,counts:byState[0],maxWords:w,capacity,work};
 }
 return fault('capacity','Insufficient story capacity');
}
// Exact word-length plans use the same canonical rank order as cumulative plans.
function exactPlan(pack,words,spend){
 if(typeof words!=='bigint'||words<1n||words>1024n)fault('domain','Invalid exact word count');
 const W=Number(words),byState=pack.machine.map(s=>[s.accept?1n:0n]);
 let capacity=0n,work=0;
 for(let w=1;w<=W;w++){
  for(let s=0;s<pack.machine.length;s++){
   let c=0n;
   for(const {row,to} of pack.machine[s].edges){
    work++;spend(1);if(row.words<=w)c+=row.capacity*byState[to][w-row.words];
   }
   byState[s].push(c);
  }
  capacity+=byState[0][w];
 }
 const exact=byState[0][W];return {pack,byState,counts:byState[0],maxWords:W,capacity,exact,offset:capacity-exact,work};
}
export function compileGenome(input,limits={}){
 const json=canonicalJSON(input);
 const resourceLimits=input?.schema===XL_SCHEMA?XL_RESOURCE_LIMITS:input?.schema===LARGE_SCHEMA?LARGE_RESOURCE_LIMITS:input?.schema===EXPANDED_SCHEMA?EXPANDED_RESOURCE_LIMITS:null;
 if(json.length>(resourceLimits?.jsonChars??1000000))fault('resource',input?.schema===XL_SCHEMA?'XL genome exceeds 64 MB':input?.schema===LARGE_SCHEMA?'Large genome exceeds 32 MB':resourceLimits?'Expanded genome exceeds 8 MB':'Genome exceeds 1 MB');
 const genome=JSON.parse(json);
 fields(genome,['schema','resources','program']);
 if(!['BFL/0',EXPANDED_SCHEMA,LARGE_SCHEMA,XL_SCHEMA].includes(genome.schema))fault('schema','Unknown genome version');
 const id=hash(json),stories=resources(genome.resources,resourceLimits),cache=new Map();
 const host={id,sha256:x=>createHash('sha256').update(Buffer.from(x,'hex')).digest('hex'),story(name,[storyId,limit,arg],spend){
  const pack=stories.get(storyId);if(!pack)fault('domain','Unknown story resource');
  const exact=name.startsWith('storyExact'),key=storyId+':'+(exact?'exact:':'cumulative:')+limit;let p=cache.get(key);
  if(!p){p=exact?exactPlan(pack,limit,spend):rankPlan(pack,limit,spend);if(cache.size<8)cache.set(key,p);}
  else spend(p.work); // cache cannot change the candidate's fuel semantics
  if(name==='storyCapacity')return p.capacity;
  if(name==='storyExactCapacity')return p.exact;
  spend(p.maxWords*Math.max(...pack.machine.map(s=>s.edges.length)));
  if(name==='storyExactUnrank'){
   if(arg<0n||arg>=p.exact)return none();
   return some(unrankMachineStory(p,p.offset+arg));
  }
  if(name==='storyExactRank'){
   if(!canonicalSentence(arg)||arg.split(' ').length!==p.maxWords)return none();
   try{const r=rankMachineStory(p,arg);return r>=p.offset&&r<p.capacity?some(r-p.offset):none();}catch{return none();}
  }
  if(name==='storyUnrank'){
   if(arg<0n||arg>=p.capacity)return none();
   return some(unrankMachineStory(p,arg));
  }
  if(name==='storyRank'){
   if(!canonicalSentence(arg))return none();
   try{return some(rankMachineStory(p,arg));}catch{return none();}
  }
  return fault('type','Unknown story primitive');
 }};
 const vm=compileProgram(genome.program,host,limits);
 if(vm.signatures.encode!==JSON.stringify([['bytes'],['option','text']])||vm.signatures.decode!==JSON.stringify([['text'],['option','bytes']]))fault('contract','Required encode(bytes)->option<text>, decode(text)->option<bytes>');
 function storyBounds(storyId,limit){
  const pack=stories.get(storyId);if(!pack)fault('domain','Unknown story resource');
  const p=rankPlan(pack,limit,()=>{});
  let longest=0;
  for(const s of genome.resources.sentences)for(const n of Object.values(s.graph.nodes))for(const e of n.edges)for(const w of e.words)longest=Math.max(longest,w.length);
  return {maxWords:p.maxWords,maxChars:p.maxWords*(longest+2),capacity:p.capacity};
 }
 // Host-side seed construction only; no candidate can call this helper.
 function exactSchedule(storyId,targets){
  const pack=stories.get(storyId);if(!pack||!Array.isArray(targets)||!targets.length||targets.length>16||targets.some(t=>typeof t!=='bigint'||t<1n||t>(1n<<2304n)))fault('domain','Invalid exact schedule');
  const byState=pack.machine.map(s=>[s.accept?1n:0n]),rows=[];
  for(let w=1;w<=1024;w++){
   for(let s=0;s<pack.machine.length;s++){
    let c=0n;for(const {row,to} of pack.machine[s].edges)if(row.words<=w)c+=row.capacity*byState[to][w-row.words];
    byState[s].push(c);
   }
   if(byState[0][w]>=targets[rows.length]){
    rows.push({words:w,capacity:byState[0][w]});
    if(rows.length===targets.length)return rows;
   }
  }
  return fault('capacity','No exact-length schedule');
 }
 function exactBounds(storyId,words){
  const pack=stories.get(storyId);if(!pack)fault('domain','Unknown story resource');
  const p=exactPlan(pack,words,()=>{});
  let longest=0;
  for(const s of genome.resources.sentences)for(const n of Object.values(s.graph.nodes))for(const e of n.edges)for(const w of e.words)longest=Math.max(longest,w.length);
  return {maxWords:p.maxWords,maxChars:p.maxWords*(longest+2),capacity:p.exact};
 }
 return Object.freeze({id,run:vm.run,nodeCount:vm.nodeCount,storyBounds,exactSchedule,exactBounds});
}
export function syntheticFixtures(samples=4,seed=0x5eed){
 if(!Number.isSafeInteger(samples)||samples<0||samples>64||!Number.isSafeInteger(seed))fault('schema','Invalid fixture configuration');
 let state=seed>>>0;const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>24).toString(16).padStart(2,'0');};
 const rows=[];
 for(const n of SIZES){
  rows.push('00'.repeat(n),'ff'.repeat(n),Array.from({length:n},(_,i)=>(i%256).toString(16).padStart(2,'0')).join(''));
  for(let j=0;j<samples;j++)rows.push(Array.from({length:n},next).join(''));
 }
 return [...new Set(rows)];
}
export function validateCandidate(genome,{samples=4,seed=0x5eed,limits={},fixtures=null,validateStory=null}={}){
 let count=0,fuel=0,maxWords=0,chars=0,words=0;const bySize={},seen=new Map(),encoded=[];
 try{
  const c=compileGenome(genome,limits);
  const call=(name,value)=>{const r=c.run(name,[value]);fuel+=r.fuelUsed;return r.value;};
  const inputs=fixtures??syntheticFixtures(samples,seed);
  const required=syntheticFixtures(0);
  if(!Array.isArray(inputs)||inputs.length>268||new Set(inputs).size!==inputs.length||!required.every(x=>inputs.includes(x)))fault('contract','Validation must include every fixed boundary fixture, without duplicates');
  for(const x of inputs){
   if(typeof x!=='string'||!/^(?:[0-9a-f]{2})+$/.test(x)||!SIZES.includes(x.length/2))fault('contract','Invalid synthetic fixture');
   const out=call('encode',x);
   if(out.tag!=='some'||!canonicalSentence(out.value))fault('output','Invalid canonical sentence');
   const s=out.value;
   if(validateStory&&!validateStory(s))fault('language','Encoded story outside declared reference language');
   if(seen.has(s)&&seen.get(s)!==x)fault('collision','Observed collision');
   seen.set(s,x);
   const again=call('encode',x);if(again.tag!=='some'||again.value!==s)fault('determinism','Non-deterministic encoding');
   const back=call('decode',s);
   if(back.tag!=='some'||back.value!==x)fault('roundtrip','Byte recovery failed');
   const n=s.split(' ').length,sz=x.length/2;maxWords=Math.max(maxWords,n);words+=n;chars+=s.length;
   bySize[sz]??={n:0,maxWords:0,totalWords:0,totalChars:0};
   const stat=bySize[sz];stat.n++;stat.maxWords=Math.max(stat.maxWords,n);stat.totalWords+=n;stat.totalChars+=s.length;
   count++;encoded.push(s);
  }
  for(const s of ['', 'Not a sentence', 'lowercase words.', 'A  double space.', 'A word.\n','123.']){
   if(call('decode',s).tag!=='none')fault('canonical','Malformed input accepted');
  }
  for(const n of [0,1,31,34,255,257,263,265]){
   if(call('encode','00'.repeat(n)).tag!=='none')fault('contract','Unsupported byte length accepted');
  }
  let mutations=0,mutationAccepts=0;
  for(let i=0;i<encoded.length;i++){
   const s=encoded[i],sentences=s.slice(0,-1).split('. '),tokens=sentences[0].toLowerCase().split(' ');
   const donor=encoded[(i+1)%encoded.length].match(/^[A-Z][a-z]*/)[0].toLowerCase();
   const rebuild=words=>{
    if(!words.length)return sentences.slice(1).join('. ')+(sentences.length>1?'.':'');
    const first=words.join(' ');return [first[0].toUpperCase()+first.slice(1),...sentences.slice(1)].join('. ')+'.';
   };
   const swapped=[...tokens];if(swapped.length>1)[swapped[0],swapped[1]]=[swapped[1],swapped[0]];
   const changedSet=new Set([s.slice(0,-1),s+' ',s.replace(/^[A-Z][a-z]*/, 'Unallocatedword'),rebuild([donor,...tokens.slice(1)]),rebuild(tokens.slice(1)),rebuild([donor,...tokens]),rebuild(swapped)]);
   if(sentences.length>1)changedSet.add([...sentences.slice(1),sentences[0]].join('. ')+'.');
   for(const changed of changedSet){
    if(changed===s)continue;mutations++;
    const r=call('decode',changed);
    if(r.tag==='some'){
     if(!canonicalSentence(changed)||!SIZES.includes(r.value.length/2))fault('canonical','Noncanonical or wrong-sized decoded data');
     if(validateStory&&!validateStory(changed))fault('language','Accepted mutated story outside declared reference language');
     const rec=call('encode',r.value);
     if(rec.tag!=='some'||rec.value!==changed)fault('canonical','Decoder accepted text outside encoder image');
     mutationAccepts++;
    }
   }
  }
  return {status:'tested',id:c.id,tests:count,fuelUsed:fuel,nodeCount:c.nodeCount,maxWords,meanWords:words/count,meanChars:chars/count,bySize,mutations,mutationAccepts};
 }catch(e){
  return {status:'rejected',tests:count,code:e instanceof CandidateFault?e.code:'implementation',reason:String(e.message).slice(0,240)};
 }
}
