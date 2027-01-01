// Public synthetic research only; no actual wallet entropy.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {compileGenome,SIZES,LARGE_SCHEMA} from './functional-genome.mjs';
import {makeExactLengthProgram} from './functional-founders.mjs';
import {verifyConstruction} from './functional-certificate.mjs';
import {canonicalJSON} from './functional-ir.mjs';
import {counts,traceFor} from './glimmerfable-bass-ben-stories.mjs';

const load=name=>JSON.parse(readFileSync(new URL('./'+name+'.json',import.meta.url)));
const sha=x=>createHash('sha256').update(x).digest('hex');
const subjectRaw=readFileSync(new URL('./bass-ben-density-subjects-v1.json',import.meta.url));
export const SUBJECTS=JSON.parse(subjectRaw);
export const PACK=load('bass-ben-universe-scenes-v1');
const signatures=load('bass-ben-signature-actions-v1');
const short=load('bass-ben-short-role-actions-v1');
const vivid=load('bass-ben-vivid-role-objects-v1');
export const BASE_ID='b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117';
export const WIDTHS=Object.freeze([8,16,24,32]);
export const TAILS=Object.freeze(['generic','hybrid','themed']);
export const DOMAIN='BFL-glimmerfable-density-frontier/1';
const sort=x=>[...x].sort();
const forms=mask=>['SV',...(mask&1?['SVO']:[]),...(mask&2?['SVA']:[]),...(mask&4?['ASV']:[])];
const node=(accept=false,edges=[])=>({accept,edges});
const edge=(words,to)=>({words:[...words],to});
const roots=g=>g.nodes[g.start].edges.flatMap(e=>e.words);
function tokens(xs,n){assert.ok(Array.isArray(xs)&&xs.length===n&&new Set(xs).size===n&&xs.every(w=>/^[a-z]{1,64}$/.test(w)));}
export function validateSubjects(pack=SUBJECTS){
 assert.equal(pack.schema,'BFL-bass-ben-density-subjects/1');
 assert.equal(pack.status,'authored-research-draft');
 assert.deepEqual(pack.scenes.map(s=>s.id),PACK.scenes.map(s=>s.id));
 const first=[];
 for(const s of pack.scenes){
  for(const [k,n] of Object.entries({subjects:16,intransitive:8,transitive:4,objects:8,adjectives:4,adverbs:4}))tokens(s[k],n);
  assert.ok(!s.intransitive.some(v=>s.transitive.includes(v)));
  first.push(...s.subjects,...s.adjectives);
 }
 const all=[...first,...Object.values(PACK.aliases)];
 assert.equal(new Set(all).size,all.length,'Setting/role roots must be disjoint');
 return true;
}
export function settingGraph(s,mask){
 assert.ok(Number.isInteger(mask)&&mask>=0&&mask<=7);
 const nodes={root:node(false,[edge(s.subjects,'verb')]),verb:node(false,[edge(s.intransitive,'intrans')]),intrans:node(true)};
 if(mask&1){nodes.verb.edges.push(edge(s.transitive,'object'));nodes.object=node(false,[edge(s.objects,'end')]);}
 if(mask&2)nodes.intrans.edges.push(edge(s.adverbs,'end'));
 if(mask&4){nodes.root.edges.push(edge(s.adjectives,'adjsubject'));nodes.adjsubject=node(false,[edge(s.subjects,'adjverb')]);nodes.adjverb=node(false,[edge(s.intransitive,'end')]);}
 if(mask)nodes.end=node(true);
 return {start:'root',nodes};
}
export function roleGraph(scene){
 const nodes={root:node(),end:node(true)};
 for(const [i,c] of scene.characters.entries()){
  const a=signatures.roles.find(x=>x.character===c),b=short.roles.find(x=>x.character===c),v=vivid.roles.find(x=>x.character===c);
  assert.ok(a&&b&&v);
  const verbs=[...a.verbs,...b.verbs];tokens(verbs,24);tokens(a.adverbs,8);
  const trans=v.frames.flatMap(x=>x.verbs);tokens(trans,16);assert.ok(!verbs.some(x=>trans.includes(x)));
  nodes.root.edges.push(edge([PACK.aliases[c]],'verb'+i));
  nodes['verb'+i]=node(false,[edge(verbs,'manner'+i)]);
  nodes['manner'+i]=node(true,[edge(a.adverbs,'end')]);
  for(const [j,f] of v.frames.entries()){
   const id='object'+i+'_'+j;
   nodes['verb'+i].edges.push(edge(f.verbs,id));nodes[id]=node(false,[edge(f.objects,'end')]);
  }
 }
 return {start:'root',nodes};
}
// Remove reserved leading tokens from the *research copy* of the dense
// grammar. Prune unreachable/dead nodes without changing surviving order.
export function denseGraph(graph,pack=SUBJECTS){
 validateSubjects(pack);
 const reserved=new Set([...pack.scenes.flatMap(s=>[...s.subjects,...s.adjectives]),...Object.values(PACK.aliases)]);
 const g=structuredClone(graph),start=g.start;
 g.nodes[start].edges=g.nodes[start].edges.map(e=>({...e,words:e.words.filter(w=>!reserved.has(w))})).filter(e=>e.words.length);
 const visited=new Set(),live=new Map();
 function walk(id){
  if(live.has(id))return live.get(id);
  const n=g.nodes[id];assert.ok(n);
  n.edges=n.edges.filter(e=>walk(e.to));
  const ok=n.accept||n.edges.length>0;live.set(id,ok);return ok;
 }
 assert.ok(walk(start),'No generic clauses after disjoint root filtering');
 function mark(id){if(visited.has(id))return;visited.add(id);for(const e of g.nodes[id].edges)mark(e.to);}
 mark(start);for(const id of Object.keys(g.nodes))if(!visited.has(id))delete g.nodes[id];
 const rows=compileCountedGrammar('dense',g).rows.filter(r=>r.words<=3);
 assert.ok(rows.some(r=>r.words===2)&&rows.some(r=>r.words===3)&&rows.every(r=>r.words>=2),'Expected dense two/three-word grammar');
 return g;
}
export function resources(graph,mask,tail,pack=SUBJECTS){
 validateSubjects(pack);assert.ok(TAILS.includes(tail));
 const sentences=[],states=[{accept:false,edges:[]}],n=pack.scenes.length;
 for(const s of pack.scenes){
  const scene=PACK.scenes.find(x=>x.id===s.id);
  sentences.push({id:s.id+'-setting',graph:settingGraph(s,mask)},{id:s.id+'-role',graph:roleGraph(scene)});
 }
 if(tail!=='themed')sentences.push({id:'dense',graph});
 const transition=(grammar,to)=>({grammar,to,maxWords:3});
 for(const [i,s] of pack.scenes.entries()){
  states[0].edges.push(transition(s.id+'-setting',i+1));
  states.push({accept:false,edges:[transition(s.id+'-role',i+n+1)]});
 }
 for(const [i,s] of pack.scenes.entries()){
  const at=i+n+1,edges=[];
  if(tail!=='generic')edges.push(transition(s.id+'-setting',at),transition(s.id+'-role',at));
  if(tail!=='themed')edges.push(transition('dense',at));
  states.push({accept:true,edges});
 }
 for(const s of states){
  const seen=new Set();
  for(const e of s.edges)for(const w of roots(sentences.find(g=>g.id===e.grammar).graph)){
   assert.ok(!seen.has(w),'Overlapping story roots');seen.add(w);
  }
 }
 return {sentences,stories:[{id:'story',states}]};
}
function add(a,b){return a.map((x,i)=>x+b[i]);}
const zero=()=>[0n,0n,0n,0n];
function polynomial(graph){
 const p=zero();
 for(const r of compileCountedGrammar('count',graph).rows)if(r.words<=3)p[r.words]=r.capacity;
 assert.equal(p[0]+p[1],0n);return p;
}
// Independent generating function: sum_s S_s R_s / (1 - T_s).
// Compute without repeatedly compiling the large generic source.
export function exactCounts(dense,mask,tail,maxWords=1024,pack=SUBJECTS){
 assert.ok(TAILS.includes(tail)&&Number.isInteger(mask)&&mask>=0&&mask<=7&&Number.isInteger(maxWords)&&maxWords>=0&&maxWords<=1024);
 validateSubjects(pack);assert.equal(dense.length,4);assert.equal(dense[0]+dense[1],0n);
 const out=Array(maxWords+1).fill(0n);
 for(const s of pack.scenes){
  const S=[0n,0n,BigInt(s.subjects.length*s.intransitive.length),BigInt((mask&1?s.subjects.length*s.transitive.length*s.objects.length:0)+(mask&2?s.subjects.length*s.intransitive.length*s.adverbs.length:0)+(mask&4?s.adjectives.length*s.subjects.length*s.intransitive.length:0))];
  const scene=PACK.scenes.find(x=>x.id===s.id);
  const R=[0n,0n,BigInt(scene.characters.length*24),BigInt(scene.characters.length*(24*8+16*8))];
  const theme=add(S,R),T=tail==='generic'?dense:tail==='hybrid'?add(dense,theme):theme;
  const d=[1n];
  for(let w=1;w<=maxWords;w++)d.push((d[w-2]??0n)*T[2]+(d[w-3]??0n)*T[3]);
  for(let w=4;w<=maxWords;w++)for(const a of [2,3])for(const b of [2,3])if(w>=a+b)out[w]+=S[a]*R[b]*d[w-a-b];
 }
 return out;
}
export function wordSchedule(dp,bits){
 assert.ok(WIDTHS.includes(bits));let prev=0;
 return SIZES.map(size=>{
  const target=1n<<BigInt(size*8+bits),w=dp.findIndex((n,i)=>i>prev&&n>=target);
  assert.ok(w>prev,'Insufficient capacity within bounded schedule');prev=w;return w;
 });
}
export function screen(dense,bits,pack=SUBJECTS){
 const candidates=[];
 for(const tail of TAILS)for(let mask=0;mask<8;mask++){
  const dp=exactCounts(dense,mask,tail,1024,pack),schedule=wordSchedule(dp,bits);
  candidates.push({tail,mask,forms:forms(mask),schedule,at30:dp[30].toString(),at31:dp[31].toString(),fits:schedule[0]<=30&&schedule[1]<=31});
 }
 return candidates;
}
// Controlled sensitivity: retain the full-form opening and character
// polynomials, vary only the per-setting two-word tail count. This is a
// capacity requirement, not a claim that such clauses already exist.
export function minimumThemedTailPairs(bits,words=30){
 assert.ok(WIDTHS.includes(bits)&&Number.isInteger(words)&&words>=6&&words<=30);
 const S=[0n,0n,128n,1536n],R=[0n,0n,96n,1280n],target=1n<<BigInt(256+bits);
 function capacity(pairs){
  const d=[1n];
  for(let w=1;w<=words;w++)d.push((d[w-2]??0n)*pairs+(d[w-3]??0n)*2816n);
  let n=0n;for(const a of [2,3])for(const b of [2,3])n+=8n*S[a]*R[b]*(d[words-a-b]??0n);
  return n;
 }
 let lo=224n,hi=lo;
 while(capacity(hi)<target)hi*=2n;
 while(lo<hi){const mid=(lo+hi)/2n;if(capacity(mid)>=target)hi=mid;else lo=mid+1n;}
 return lo;
}
function qualityOrder(a,b){return a.schedule[0]-b.schedule[0]||a.schedule[1]-b.schedule[1]||b.forms.length-a.forms.length||a.mask-b.mask;}
const sample=(size,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2);
function inspect(text,trace){
 const path=trace(text);assert.ok(path&&path.length>=2&&path[0].endsWith('-setting'));
 const setting=path[0].slice(0,-8),clauses=text.slice(0,-1).split('. '),character=Object.keys(PACK.aliases).find(k=>PACK.aliases[k]===clauses[1].split(' ')[0].toLowerCase());
 assert.ok(PACK.scenes.find(s=>s.id===setting).characters.includes(character));
 const role=path.filter(x=>x.endsWith('-role')).length,world=path.filter(x=>x.endsWith('-setting')).length,generic=path.filter(x=>x==='dense').length;
 return {setting,character,roleClauses:role,settingClauses:world,genericClauses:generic,words:text.split(' ').length};
}
function qualify(graph,candidate,bits,out){
 const resource=resources(graph,candidate.mask,candidate.tail),dp=counts(resource,Math.max(...candidate.schedule));
 const predicted=exactCounts(polynomial(graph),candidate.mask,candidate.tail,dp.length-1);
 assert.deepEqual(dp,predicted,'Generating function and independent compiled automaton disagree');
 const program=makeExactLengthProgram({wordSchedule:candidate.schedule,checkBytes:bits/8,multiplier:17,placement:'prefix',spread:true,capacities:candidate.schedule.map(w=>dp[w].toString())});
 const genome={schema:LARGE_SCHEMA,resources:resource,program},c=compileGenome(genome),cert=verifyConstruction(genome);
 assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,bits);
 assert.deepEqual(cert.sizes.map(s=>s.maxWords),candidate.schedule);
 const trace=traceFor(resource),rows=[];
 for(const size of SIZES){
  const fixtures=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?32:2},(_,i)=>sample(size,i))];
  for(const [index,x] of fixtures.entries()){
   const e=c.run('encode',[x]).value;assert.equal(e.tag,'some');assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:x});
   const stats=inspect(e.value,trace);assert.equal(stats.words,candidate.schedule[SIZES.indexOf(size)]);
   rows.push({size,index,...stats,textSha256:sha(e.value),...(size<=33&&index===2?{publicExample:e.value}:{})});
  }
 }
 const observed=[32,33].map(size=>{
  const g=rows.filter(x=>x.size===size);
  return {size,witnesses:g.length,settings:sort(new Set(g.map(x=>x.setting))),openingCharacters:sort(new Set(g.map(x=>x.character))),
   roleClauses:g.reduce((n,x)=>n+x.roleClauses,0),settingClauses:g.reduce((n,x)=>n+x.settingClauses,0),genericClauses:g.reduce((n,x)=>n+x.genericClauses,0)};
 });
 writeFileSync(join(out,candidate.tail+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
 return {...candidate,id:c.id,certificate:cert,observed,rows,roundtrips:rows.length,finalModelEligible:false};
}
function main(){
 const [input,out,width]=process.argv.slice(2),bits=Number(width);assert.ok(input&&out&&WIDTHS.includes(bits));
 const raw=readFileSync(input),frozen=JSON.parse(raw),before=canonicalJSON(frozen);
 const base=compileGenome(frozen),cert=verifyConstruction(frozen);
 assert.equal(base.id,BASE_ID);assert.equal(cert.status,'construction-verified');assert.equal(cert.checksumBits,32);
 assert.equal(frozen.resources.sentences.length,1);assert.equal(cert.shortWords,2);assert.equal(cert.longWords,3);
 const graph=denseGraph(frozen.resources.sentences[0].graph),dense=polynomial(graph),candidates=screen(dense,bits);
 assert.equal(canonicalJSON(frozen),before);mkdirSync(out,{recursive:true});
 const qualified=[],excluded=[];
 for(const tail of TAILS){
  const best=candidates.filter(x=>x.tail===tail).sort(qualityOrder)[0];
  if(!best.fits){excluded.push({...best,reason:'30/31-word gate failed'});continue;}
  qualified.push(qualify(graph,best,bits,out));
 }
 const report={schema:DOMAIN,checksumBits:bits,baseId:BASE_ID,baseSha256:sha(raw),subjectSha256:sha(subjectRaw),denseCounts:dense.map(String),requiredThemedTailPairsAt30:minimumThemedTailPairs(bits).toString(),candidates,qualified,excluded,productionApproved:false,finalModelEligible:false,limitations:'Exhaustive finite founder screen, not a genetic search yet. Generic clauses remain generic; repeated clauses and punctuation required. No human recall or verified canon claim.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...report,qualified:qualified.map(({rows,...x})=>x)},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
