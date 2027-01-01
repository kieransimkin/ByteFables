// Density-first research; no secrets, no automatic codec promotion.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,LARGE_SCHEMA,SIZES} from './functional-genome.mjs';
import {makeSeed} from './functional-seeds.mjs';
import {makeFixedSeed} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';
import {minimumSchedule,WIDTHS,BASE_ID} from './checksum-width-ablation.mjs';
import {SUBJECTS} from './glimmerfable-density-first.mjs';
import {PACK} from './glimmerfable-vivid-role-objects.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const DOMAIN='BFL-glimmerfable-grounded-density/1';
const OPEN_VERBS=['welcomed','greeted','surprised','enchanted'];
const uniq=xs=>[...new Set(xs)].sort();
export function openingGraph(){
 const nodes={root:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 for(const [i,g] of SUBJECTS.groups.entries()){
  const scene=PACK.scenes.find(s=>s.id===g.setting),v='verb'+i,c='cast'+i;
  nodes.root.edges.push({words:[g.cue],to:v});
  nodes[v]={accept:false,edges:[{words:OPEN_VERBS,to:c}]};
  nodes[c]={accept:false,edges:[{words:scene.characters.map(x=>PACK.aliases[x]),to:'end'}]};
 }
 return {start:'root',nodes};
}
export const OPEN_COUNT=128n;
export function validateLexicon(lex,graph){
 assert.equal(lex.schema,'BFL-glimmerfable-grounded-lexicon/1');assert.equal(lex.baseId,BASE_ID);assert.equal(lex.wordnetVersion,'3.0');
 assert.equal(lex.wordnetZipSha256,'cbda5ea6eef7f36a97a43d4a75f85e07fccbb4f23657d27b4ccbc93e2646ab59');
 const vocab=new Set(Object.values(graph.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
 assert.equal(lex.vocabulary,vocab.size);assert.deepEqual(lex.groups.map(g=>g.setting),SUBJECTS.groups.map(g=>g.setting));
 for(const g of lex.groups){
  for(const key of ['strict','broad','seed']){
   assert.ok(Array.isArray(g[key])&&new Set(g[key]).size===g[key].length&&g[key].every(w=>vocab.has(w)));
  }
  assert.ok(g.strict.every(w=>g.broad.includes(w))&&g.seed.every(w=>g.strict.includes(w)));
  assert.ok(g.strict.length>0&&Object.values(g.roots).some(x=>typeof x==='string'));
 }
}
export function tokenSet(lex,mask){
 assert.ok(Number.isInteger(mask)&&mask>=0&&mask<256);
 return new Set(lex.groups.flatMap((g,i)=>mask&(1<<i)?g.broad:g.strict));
}
// Independent direct count: all accepted paths minus paths avoiding all
// selected surface tokens. No materialisation of clauses or ranking.
export function anchoredCounts(graph,tokens){
 const memo=new Map();
 function count(id,w,exclude){
  const key=id+':'+w+':'+exclude;if(memo.has(key))return memo.get(key);
  const n=graph.nodes[id];let value=w===0?(n.accept?1n:0n):0n;
  if(w>0)for(const e of n.edges){
   const m=exclude?e.words.reduce((s,x)=>s+Number(!tokens.has(x)),0):e.words.length;
   if(m)value+=BigInt(m)*count(e.to,w-1,exclude);
  }
  memo.set(key,value);return value;
 }
 return [2,3].map(w=>count(graph.start,w,false)-count(graph.start,w,true));
}
// Product of source DAG with anchor-hit flag and remaining length; intern
// equivalent suffixes, merge disjoint edge word lists by destination.
export function anchoredGraph(graph,tokens,mode='both'){
 assert.ok(['pairs','triples','both'].includes(mode));
 const widths=mode==='pairs'?[2]:mode==='triples'?[3]:[2,3];
 const nodes={},intern=new Map(),memo=new Map();
 function visit(id,depth,hit){
  const key=id+':'+depth+':'+Number(hit);if(memo.has(key))return memo.get(key);
  const n=graph.nodes[id],accept=hit&&n.accept&&widths.includes(depth),groups=new Map();
  if(depth<Math.max(...widths))for(const e of n.edges){
   const yes=[],no=[];for(const w of e.words)(hit||tokens.has(w)?yes:no).push(w);
   for(const [words,seen] of [[yes,true],[no,false]])if(words.length){
    const to=visit(e.to,depth+1,seen);
    if(to!==null){if(!groups.has(to))groups.set(to,[]);groups.get(to).push(...words);}
   }
  }
  if(!accept&&!groups.size){memo.set(key,null);return null;}
  const edges=[...groups].map(([to,words])=>({to,words})),signature=JSON.stringify({accept,edges});
  let out=intern.get(signature);
  if(out===undefined){out='n'+intern.size;intern.set(signature,out);nodes[out]={accept,edges};}
  memo.set(key,out);return out;
 }
 const start=visit(graph.start,0,false);assert.notEqual(start,null,'No grounded clauses');
 const used=new Set();function walk(id){if(used.has(id))return;used.add(id);for(const e of nodes[id].edges)walk(e.to);}walk(start);
 const out={start,nodes:Object.fromEntries(Object.entries(nodes).filter(([id])=>used.has(id)))};
 compileCountedGrammar('grounded',out);return out;
}
export function recurrence(a,b,max=1024){
 assert.ok(a>=0n&&b>=0n&&a+b>0n);
 const c=[1n];for(let w=1;w<=max;w++)c.push(a*(c[w-2]??0n)+b*(c[w-3]??0n));
 return c.map((_,w)=>OPEN_COUNT*(c[w-3]??0n));
}
const popcount=n=>n.toString(2).replaceAll('0','').length;
const compare=(a,b)=>a.schedule[0]-b.schedule[0]||a.schedule[1]-b.schedule[1]||a.broadGroups-b.broadGroups||b.structures-a.structures||a.mask-b.mask||a.mode.localeCompare(b.mode);
export function dominates(a,b){
 const x=[a.schedule[0],a.schedule[1],a.broadGroups,-a.structures],y=[b.schedule[0],b.schedule[1],b.broadGroups,-b.structures];
 return x.every((v,i)=>v<=y[i])&&x.some((v,i)=>v<y[i]);
}
export function frontier(rows){return rows.filter(a=>!rows.some(b=>dominates(b,a))).sort(compare);}
export function evolve(evaluate,{seed=0x5eed,rounds=8,population=12}={}){
 assert.ok(Number.isInteger(rounds)&&rounds>=1&&rounds<=12&&Number.isInteger(population)&&population>=6&&population<=24);
 let state=seed>>>0;const rand=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n;};
 const modes=['pairs','triples','both'],cache=new Map();
 const score=(mask,mode)=>{
  const key=mask+':'+mode;
  if(!cache.has(key))cache.set(key,{mask,mode,broadGroups:popcount(mask),structures:mode==='both'?2:1,...evaluate(mask,mode)});
  return cache.get(key);
 };
 let pool=[...modes.map(m=>score(0,m)),...modes.map(m=>score(255,m))];
 for(let i=pool.length;i<population;i++)pool.push(score(rand(256),modes[rand(3)]));
 const history=[];
 for(let round=0;round<rounds;round++){
  const front=frontier([...cache.values()]);history.push({round,evaluated:cache.size,front:front.map(x=>[x.mask,x.mode])});
  const elite=front.slice(0,Math.max(2,population>>1)),next=[...elite];
  while(next.length<population){
   const a=pool[rand(pool.length)],b=elite[rand(elite.length)];
   const split=rand(256),mask=((a.mask&split)|(b.mask&(~split&255)))^(1<<rand(8));
   const mode=rand(4)===0?modes[rand(3)]:rand(2)?a.mode:b.mode;
   next.push(score(mask,mode));
  }
  pool=next;
 }
 const all=[...cache.values()].sort(compare);return {seed,rounds,population,history,all,front:frontier(all)};
}
function qualify(graph,lex,row,bits){
 const tokens=tokenSet(lex,row.mask),tail=anchoredGraph(graph,tokens,row.mode);
 const rows=compileCountedGrammar('grounded',tail).rows,expected=[2,3].map(w=>row.radices[w-2]);
 assert.deepEqual([2,3].map(w=>String(rows.find(x=>x.words===w)?.capacity??0n)),expected);
 const resource={sentences:[{id:'opening',graph:openingGraph()},{id:'grounded',graph:tail}],stories:[{id:'story',states:[{accept:false,edges:[{grammar:'opening',to:1,maxWords:3}]},{accept:true,edges:[{grammar:'grounded',to:1,maxWords:3}]}]}]};
 const dp=recurrence(...expected.map(BigInt));assert.deepEqual(counts(resource,512),dp.slice(0,513));
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const c=compileGenome(genome),cert=verifyConstruction(genome);assert.equal(cert.status,'construction-verified',JSON.stringify(cert));
 assert.equal(cert.checksumBits,bits);assert.deepEqual(cert.sizes.map(x=>x.maxWords),row.schedule);
 const trace=traceFor(resource),witnesses=[],roles=new Map(Object.entries(PACK.aliases).map(([k,v])=>[v,k]));
 for(const size of SIZES){
  const payloads=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [i,payload] of payloads.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');assert.equal(e.value.split(' ').length,row.schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});const path=trace(e.value);assert.ok(path&&path[0]==='opening'&&path.slice(1).every(x=>x==='grounded'));
   const clauses=e.value.slice(0,-1).toLowerCase().split('. ').map(x=>x.split(' '));
   const g=SUBJECTS.groups.find(g=>g.cue===clauses[0][0]),role=roles.get(clauses[0][2]);assert.ok(g&&PACK.scenes.find(s=>s.id===g.setting).characters.includes(role));
   assert.ok(clauses.slice(1).every(ws=>ws.some(w=>tokens.has(w))));
   if(size<=33&&i>=2)witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),setting:g.setting,character:role,clauses:clauses.length});
  }
 }
 const observed=[32,33].map(size=>{const g=witnesses.filter(x=>x.size===size);assert.equal(g.length,64);return {size,witnesses:g.length,characters:uniq(g.map(x=>x.character)),settings:uniq(g.map(x=>x.setting)),groundedTailClauses:g.reduce((n,x)=>n+x.clauses-1,0)};});
 return {genome,id:c.id,certificate:cert,observed,witnesses,nearBip39:row.schedule[0]<=30&&row.schedule[1]<=31};
}
function main(){
 const [input,lexPath,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&out&&WIDTHS.includes(bits));
 const raw=readFileSync(input),frozen=JSON.parse(raw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);
 const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 const cache=new Map(),search=evolve((mask,mode)=>{
  if(!cache.has(mask)){const tokens=tokenSet(lex,mask);cache.set(mask,{tokens:tokens.size,counts:anchoredCounts(graph,tokens)});}
  const {tokens,counts:radix}=cache.get(mask),[a,b]=radix.map((v,i)=>mode==='pairs'&&i===1||mode==='triples'&&i===0?0n:v);
  const dp=recurrence(a,b);
  return {tokens,radices:[String(a),String(b)],schedule:minimumSchedule(w=>dp[w]??0n,bits)};
 });
 const strict=search.all.find(x=>x.mask===0&&x.mode==='both'),broad=search.all.find(x=>x.mask===255&&x.mode==='both');
 const best=search.front[0],balanced=search.front.filter(x=>x.schedule[0]<=30&&x.schedule[1]<=31).sort((a,b)=>a.broadGroups-b.broadGroups||compare(a,b))[0]??best;
 const finalists=[...new Map([strict,broad,balanced].map(x=>[x.mask+':'+x.mode,x])).values()];
 mkdirSync(out,{recursive:true});const results=[];
 for(const row of finalists){
  try{const {genome,...record}=qualify(graph,lex,row,bits);results.push({...row,...record,status:'canonical-roundtrips-passed'});writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});}
  catch(e){results.push({...row,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),search,results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Surface noun-category grounding, not sense or narrative proof. Global scene-related vocabulary, not fixed-scene consistency. Punctuation-free recovery not qualified.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,evaluated:search.all.length,front:search.front,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-roundtrips-passed'),'Inspect rejected finalists');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
