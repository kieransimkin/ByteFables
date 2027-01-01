// Equal scene-language mass; synthetic public qualification only.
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
import {validateLexicon} from './glimmerfable-grounded-density.mjs';
import {makeResources,branchCounts,sumCounts,shares,inspectStory,POLICIES,DOMAIN as PARENT_DOMAIN} from './glimmerfable-local-scene-density.mjs';

export const DOMAIN='BFL-glimmerfable-balanced-scene-density/1';
export const MODES=Object.freeze(['local','local-first']);
export const STRATEGIES=Object.freeze(['prefix','proportional']);
const sha=x=>createHash('sha256').update(x).digest('hex');
const min=(a,b)=>a<b?a:b;
const clamp=(n,max)=>n<0n?0n:min(n,max);
const sorted=xs=>[...new Set(xs)].sort();
const radix=g=>{const rows=compileCountedGrammar('quota',g).rows;return [2,3].map(w=>rows.find(r=>r.words===w)?.capacity??0n);};

// Keep the first q2 and q3 ranks in the original edge/word/suffix order.
// Split contiguous word blocks only at quota boundaries, never enumerate
// the potentially hundreds of millions of accepted sentences.
export function quotaGraph(graph,quotas,strategy='prefix'){
 assert.ok(STRATEGIES.includes(strategy));
 const capacities=radix(graph);
 assert.ok(Array.isArray(quotas)&&quotas.length===2&&quotas.every((q,i)=>typeof q==='bigint'&&q>=0n&&q<=capacities[i])&&quotas.some(q=>q>0n));
 const memoCount=new Map();
 function count(id,w){
  const k=id+':'+w;if(memoCount.has(k))return memoCount.get(k);
  const n=graph.nodes[id],v=w===0?BigInt(n.accept):n.edges.reduce((s,e)=>s+BigInt(e.words.length)*count(e.to,w-1),0n);
  memoCount.set(k,v);return v;
 }
 const nodes={},memo=new Map(),intern=new Map();
 function visit(id,budget){
  while(budget.length>1&&budget.at(-1)===0n)budget.pop();
  if(!budget.some(q=>q>0n))return null;
  const k=id+':'+budget.join(',');if(memo.has(k))return memo.get(k);
  const n=graph.nodes[id],accept=budget[0]>0n,edges=[],left=budget.slice(1);
  assert.ok(!accept||n.accept);
  if(strategy==='proportional'){
   // Each outgoing token is a stratum with a known exact suffix count.
   // Cumulative integer rounding allocates the entire quota, without
   // overflowing any stratum. Recurse on each assigned suffix budget.
   const totals=left.map((_,i)=>count(id,i+1)),offset=left.map(()=>0n),groups=new Map();
   for(const e of n.edges){
    const per=left.map((_,i)=>count(e.to,i));
    for(const word of e.words){
     const allocation=per.map((c,i)=>{
      const old=offset[i];offset[i]+=c;
      return totals[i]===0n?0n:offset[i]*left[i]/totals[i]-old*left[i]/totals[i];
     });
     const child=visit(e.to,allocation);
     if(child!==null){
      if(!groups.has(child))groups.set(child,[]);
      groups.get(child).push(word);
     }
    }
   }
   assert.deepEqual(offset,totals);
   for(const [to,words] of groups)edges.push({words,to});
   left.fill(0n);
  }else for(const e of n.edges){
   const per=left.map((_,i)=>count(e.to,i)),length=e.words.length;
   const take=left.map((q,i)=>min(q,BigInt(length)*per[i]));
   for(let i=0;i<left.length;i++)left[i]-=take[i];
   const cuts=new Set([0,length]);
   for(let i=0;i<per.length;i++)if(per[i]){
    const full=Number(take[i]/per[i]);cuts.add(full);
    if(take[i]%per[i])cuts.add(full+1);
   }
   const stops=[...cuts].sort((a,b)=>a-b);
   for(let i=0;i<stops.length-1;i++){
    const start=stops[i],end=stops[i+1];
    const child=visit(e.to,per.map((c,j)=>clamp(take[j]-BigInt(start)*c,c)));
    if(child!==null){
     const last=edges.at(-1),words=e.words.slice(start,end);
     if(last&&last.to===child)last.words.push(...words);
     else edges.push({words,to:child});
    }
   }
  }
  assert.ok(left.every(x=>x===0n));
  const signature=JSON.stringify({accept,edges});let out=intern.get(signature);
  if(out===undefined){out='q'+intern.size;intern.set(signature,out);nodes[out]={accept,edges};}
  memo.set(k,out);return out;
 }
 const start=visit(graph.start,[0n,0n,...quotas]);assert.notEqual(start,null);
 const result={start,nodes};
 assert.deepEqual(radix(result),quotas);
 return result;
}
export function balanceResources(graph,lex,policy,mode,strategy='prefix'){
 assert.ok(STRATEGIES.includes(strategy));
 assert.ok(MODES.includes(mode));
 const original=makeResources(graph,lex,policy,mode),{resource,globalRadices}=original;
 const quotas=[0,1].map(i=>original.branches.map(b=>b.radices[i]).reduce(min));
 assert.ok(quotas.some(q=>q>0n),'No shared clause capacity');
 const byId=new Map(resource.sentences.map(s=>[s.id,s.graph])),clipped=new Map(),added=[];
 const branches=original.branches.map(b=>{
  if(!clipped.has(b.tailId)){
   const id='balanced-'+clipped.size;clipped.set(b.tailId,id);
   added.push({id,graph:quotaGraph(byId.get(b.tailId),quotas,strategy)});
  }
  return {...b,tailId:clipped.get(b.tailId),radices:quotas,originalRadices:b.radices};
 });
 // Do not replace a shared global grammar: only scene state edges are changed.
 const states=resource.stories[0].states.map((s,i)=>i>=1&&i<=branches.length?
  {...s,edges:s.edges.map(e=>({...e,grammar:branches[i-1].tailId}))}:s);
 const used=new Set(states.flatMap(s=>s.edges.map(e=>e.grammar)));
 const sentences=[...resource.sentences,...added].filter(s=>used.has(s.id));
 const balanced={sentences,stories:[{id:'story',states}]};
 const stats={grammars:sentences.length,states:states.length,tokenOccurrences:sentences.reduce((n,s)=>n+Object.values(s.graph.nodes).reduce((m,v)=>m+v.edges.reduce((k,e)=>k+e.words.length,0),0),0)};
 const selected=new Map(added.map(s=>[s.id,s.graph]));
 const coverage=branches.map((b,i)=>({setting:b.setting,source:positionCoverage(byId.get(original.branches[i].tailId)),retained:positionCoverage(selected.get(b.tailId))}));
 return {...original,resource:balanced,branches,quotas,globalRadices,stats,coverage,strategy};
}
// Count distinct reachable tokens by clause length and position, not just
// tokens occurring somewhere in the raw graph (which may have other widths).
export function positionCoverage(graph){
 const memo=new Map();
 function count(id,w){
  const k=id+':'+w;if(memo.has(k))return memo.get(k);
  const n=graph.nodes[id],v=w===0?BigInt(n.accept):n.edges.reduce((s,e)=>s+BigInt(e.words.length)*count(e.to,w-1),0n);
  memo.set(k,v);return v;
 }
 return [2,3].map(words=>{
  const sets=Array.from({length:words},()=>new Set());let layer=new Set([graph.start]);
  for(let i=0;i<words;i++){
   const next=new Set();
   for(const id of layer)for(const e of graph.nodes[id].edges)if(count(e.to,words-i-1)>0n){
    for(const w of e.words)sets[i].add(w);
    next.add(e.to);
   }
   layer=next;
  }
  return {words,positions:sets.map(s=>s.size),distinct:new Set(sets.flatMap(s=>[...s])).size};
 });
}
export function audit(graph,lex,policy,mode,bits,strategy='prefix'){
 assert.ok(WIDTHS.includes(bits));
 const built=balanceResources(graph,lex,policy,mode,strategy),{resource,branches,globalRadices}=built;
 const byBranch=branchCounts(branches.map(b=>b.radices),globalRadices),total=sumCounts(byBranch);
 assert.ok(byBranch.every(b=>b.every((n,w)=>n===byBranch[0][w])));
 assert.deepEqual(counts(resource,512),total);
 const schedule=minimumSchedule(w=>total[w]??0n,bits);
 const before=sumCounts(branchCounts(branches.map(b=>b.originalRadices),globalRadices));
 const unbalancedSchedule=minimumSchedule(w=>before[w]??0n,bits);
 assert.ok(schedule.every((w,i)=>w>=unbalancedSchedule[i]));
 const distribution=[32,33].map((size,i)=>({size,words:schedule[i],total:total[schedule[i]].toString(),settings:shares(byBranch,schedule[i]).map((s,j)=>({setting:branches[j].setting,...s}))}));
 assert.ok(distribution.every(d=>d.settings.every(s=>s.ppm===125000)));
 return {...built,schedule,unbalancedSchedule,distribution};
}
function qualify(graph,lex,policy,mode,bits,strategy){
 const built=audit(graph,lex,policy,mode,bits,strategy),{resource,schedule,unbalancedSchedule,distribution,stats,quotas,branches,coverage}=built;
 const genome=makeFixedSeed({source:{...makeSeed(),schema:LARGE_SCHEMA,resources:resource},checkBytes:bits/8,placement:'prefix',multiplier:17,spread:true,literalCapacity:true});
 const cert=verifyConstruction(genome);assert.equal(cert.status,'construction-verified',JSON.stringify(cert));assert.equal(cert.checksumBits,bits);assert.deepEqual(cert.sizes.map(x=>x.maxWords),schedule);
 const c=compileGenome(genome),trace=traceFor(resource),witnesses=[];
 for(const size of SIZES){
  const payloads=['00'.repeat(size),'ff'.repeat(size),...Array.from({length:size<=33?64:1},(_,i)=>Array.from({length:Math.ceil(size/32)},(_,j)=>sha(PARENT_DOMAIN+':'+size+':'+i+':'+j)).join('').slice(0,size*2))];
  for(const [i,payload] of payloads.entries()){
   const e=c.run('encode',[payload]).value;assert.equal(e.tag,'some');
   assert.equal(e.value.split(' ').length,schedule[SIZES.indexOf(size)]);
   assert.deepEqual(c.run('decode',[e.value]).value,{tag:'some',value:payload});
   const row=inspectStory(e.value,built,mode,trace);
   if(size<=33&&i>=2)witnesses.push({size,index:i-2,text:e.value,textSha256:sha(e.value),...row});
  }
 }
 const observed=[32,33].map(size=>{const rows=witnesses.filter(x=>x.size===size);assert.equal(rows.length,64);return {size,witnesses:rows.length,characters:sorted(rows.map(x=>x.character)),settings:sorted(rows.map(x=>x.setting)),settingCounts:Object.fromEntries(branches.map(b=>[b.setting,rows.filter(x=>x.setting===b.setting).length])),localClauses:rows.reduce((n,x)=>n+x.localClauses,0),tailClauses:rows.reduce((n,x)=>n+x.tailClauses,0)};});
 return {genome,id:c.id,certificate:cert,schedule,unbalancedSchedule,distribution,stats,coverage,quotas:quotas.map(String),originalRadices:branches.map(b=>({setting:b.setting,radices:b.originalRadices.map(String)})),observed,witnesses,nearBip39:schedule[0]<=30&&schedule[1]<=31};
}
function main(){
 const [input,lexPath,out,width,strategy='prefix']=process.argv.slice(2),bits=Number(width);assert.ok(input&&lexPath&&out&&WIDTHS.includes(bits)&&STRATEGIES.includes(strategy));
 const raw=readFileSync(input),frozen=JSON.parse(raw),lexRaw=readFileSync(lexPath),lex=JSON.parse(lexRaw);
 assert.equal(compileGenome(frozen).id,BASE_ID);
 const graph=frozen.resources.sentences[0].graph;validateLexicon(lex,graph);
 mkdirSync(out,{recursive:true});const results=[];
 for(const mode of MODES)for(const policy of POLICIES){
  try{
   const {genome,...record}=qualify(graph,lex,policy,mode,bits,strategy);
   writeFileSync(join(out,record.id+'.genome.json'),JSON.stringify(genome)+'\n',{flag:'wx'});
   results.push({mode,policy,status:'canonical-roundtrips-passed',...record});
  }catch(e){results.push({mode,policy,status:'rejected',reason:String(e.message).slice(0,500)});}
 }
 const report={schema:DOMAIN,bits,strategy,baseId:BASE_ID,baseSha256:sha(raw),lexiconSha256:sha(lexRaw),results,selectedModel:null,finalModelEligible:false,humanMemorabilityMeasured:false,limitations:'Equal grammar mass, not guaranteed uniform payload distribution. Both deterministic allocation strategies may bias vocabulary; position coverage is not human evidence. Surface anchors are not sense disambiguation or coherent narrative. Canonical recovery only.'};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({bits,strategy,results:results.map(({witnesses,certificate,...r})=>r)},null,2));
 assert.ok(results.every(r=>r.status==='canonical-roundtrips-passed'),'Inspect rejected balanced arms');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
