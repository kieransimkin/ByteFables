// Matched multi-word reciprocal exchanges. No change to codec program.
import assert from 'node:assert/strict';
import {canonicalJSON} from './functional-ir.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {clauseResources,exactExposure,positionKey} from './mutation-exposure.mjs';
export const DOMAIN='BFL-coordinated-exchange/1';
export const SEEDS=Object.freeze(Array.from({length:8},(_,i)=>0x4d464901+i));
export const STRENGTHS=Object.freeze([64,256]);
export const ARMS=Object.freeze(['random','semantic']);
export const WIDTHS=Object.freeze([32,33]);
export const N=64;
const draw=(rng,n)=>{const i=rng(n);assert.ok(Number.isSafeInteger(i)&&i>=0&&i<n);return i;};
function sample(xs,n,rng){
 assert.ok(n<=xs.length);const a=[...xs];for(let i=0;i<n;i++){const j=i+draw(rng,a.length-i);[a[i],a[j]]=[a[j],a[i]];}return a.slice(0,n);
}
export function fixtures(seed,split,n,hash){
 assert.ok(SEEDS.includes(seed)&&['gate','assessment'].includes(split));
 return WIDTHS.flatMap(w=>Array.from({length:n},(_,i)=>{const k=DOMAIN+':'+seed+':'+split+':'+w+':'+i;return (hash(k)+hash(k+':extra')).slice(0,2*w);}));
}
const edgeAt=(g,e)=>g.resources.sentences[e.sentence].graph.nodes[e.node].edges[e.index];
const mean=xs=>xs.reduce((s,x)=>s+x,0)/xs.length;
export function buildBatch(reference,edits){
 const g=structuredClone(reference),seen=new Set();
 for(const e of edits){
  const k=positionKey(e.sentence,e.node,e.index,e.rank);assert.ok(!seen.has(k));seen.add(k);
  const edge=edgeAt(g,e);assert.equal(edge.words[e.rank],e.before);assert.notEqual(e.before,e.after);edge.words[e.rank]=e.after;
 }
 for(const {graph} of g.resources.sentences)for(const n of Object.values(graph.nodes)){
  const words=n.edges.flatMap(e=>e.words);assert.equal(new Set(words).size,words.length,'Outgoing label collision');
 }
 const restored=structuredClone(g);
 for(const e of edits)edgeAt(restored,e).words[e.rank]=e.before;
 assert.equal(canonicalJSON(restored),canonicalJSON(reference));
 return g;
}
export function createBatchExchanger(reference,evidence){
 const table=validateSemanticEmbeddings(evidence),resources=clauseResources(reference),known=w=>Object.hasOwn(table.vectors,w),vectors=new Map();
 const unit=w=>{if(!vectors.has(w)){const v=table.vectors[w],norm=Math.sqrt(v.reduce((s,x)=>s+x*x,0));vectors.set(w,Float64Array.from(v,x=>x/norm));}return vectors.get(w);};
 const cos=(a,b)=>{const x=unit(a),y=unit(b);let d=0;for(let i=0;i<64;i++)d+=x[i]*y[i];return Math.max(0,Math.min(1,d));};
 const edges=reference.resources.sentences.flatMap((s,sentence)=>Object.entries(s.graph.nodes).flatMap(([node,n])=>{
  const outgoing=new Set(n.edges.flatMap(e=>e.words));
  return n.edges.map((e,index)=>({sentence,node,index,to:e.to,words:e.words,set:new Set(e.words),outgoing,known:e.words.filter(known)}));
 }));
 const pairs=[];
 for(const [i,a] of edges.entries())for(const b of edges.slice(i+1)){
  if(a.sentence!==b.sentence||a.node===b.node||a.to!==b.to||2*Math.min(a.words.length,b.words.length)<Math.max(a.words.length,b.words.length))continue;
  const shared=a.words.filter(w=>b.set.has(w)),union=a.words.length+b.words.length-shared.length;
  if(2*shared.length<union)continue;
  const left=a.known.filter(w=>!b.outgoing.has(w)),right=b.known.filter(w=>!a.outgoing.has(w));
  const leftSet=new Set(left),rightSet=new Set(right),peersA=a.known.filter(w=>!leftSet.has(w)),peersB=b.known.filter(w=>!rightSet.has(w));
  if(left.length&&right.length&&peersA.length&&peersB.length)pairs.push({a,b,left,right,peersA,peersB});
 }
 function editsFor(p,left,right){
  return left.flatMap((x,i)=>{const y=right[i];return [{sentence:p.a.sentence,node:p.a.node,index:p.a.index,rank:p.a.words.indexOf(x),before:x,after:y},{sentence:p.b.sentence,node:p.b.node,index:p.b.index,rank:p.b.words.indexOf(y),before:y,after:x}];});
 }
 const cache=new Map();
 function eligible(k){
  if(!cache.has(k)){
   const ps=pairs.filter(p=>p.left.length>=k&&p.right.length>=k).map(p=>{
    const edits=editsFor(p,p.left.slice(0,k),p.right.slice(0,k)),exposure=WIDTHS.map(w=>exactExposure(resources,edits,w===32?23:24));
    return {p,exposure,worst:Math.min(...exposure.map(x=>x.fullRankExposure))};
   }).sort((a,b)=>b.worst-a.worst);
   cache.set(k,ps);
  }return cache.get(k);
 }
 function propose(k,rng,{includePool=false,edges:explicitEdges=null,poolSize=4}={}){
  assert.ok(Number.isInteger(poolSize)&&poolSize>=2&&poolSize<=4);
  const ps=eligible(k);if(!ps.length)return {status:'unavailable',strength:k,eligiblePairs:0};
  // Target high exposure before sampling quality. Same edge pair and strength for both arms.
  const top=ps.slice(0,Math.min(8,ps.length));
  const chosen=explicitEdges===null?top[draw(rng,top.length)]:ps.find(({p})=>JSON.stringify([p.a,p.b].map(e=>[e.sentence,e.node,e.index]))===JSON.stringify(explicitEdges));
  assert.ok(chosen,'Explicit edge pair is not eligible at this strength');const p=chosen.p;
  const pa=sample(p.peersA,Math.min(32,p.peersA.length),rng),pb=sample(p.peersB,Math.min(32,p.peersB.length),rng);
  const risk=(word,peers)=>Math.max(...peers.map(w=>cos(word,w)));
  const gains=new Map(),gain=w=>{if(!gains.has(w))gains.set(w,risk(w,pa)-risk(w,pb));return gains.get(w);};
  const pool=Array.from({length:poolSize},()=>{
   const left=sample(p.left,k,rng),right=sample(p.right,k,rng),edits=editsFor(p,left,right);
   return {edits,gain:mean(left.map((x,i)=>(gain(x)-gain(right[i]))/2))};
  });
  const anchor=draw(rng,pool.length);let best=anchor;
  for(let i=0;i<pool.length;i++)if(pool[i].gain>pool[best].gain)best=i;
  const attempts=Object.fromEntries(ARMS.map((arm,i)=>{
   const index=i?best:anchor,row=pool[index],exposure=WIDTHS.map(w=>exactExposure(resources,row.edits,w===32?23:24));
   // In this DAG, excluding equal numbers on identical edges has identical path counts.
   assert.deepEqual(exposure,chosen.exposure);
   return [arm,{index,edits:row.edits,localGain:row.gain,exposure,genome:buildBatch(reference,row.edits)}];
  }));
  const result={status:'proposed',strength:k,eligiblePairs:ps.length,topPairs:top.length,poolGains:pool.map(r=>r.gain),anchor,best,attempts};
  if(includePool)result.pool=pool.map((r,index)=>{
   const exposure=WIDTHS.map(w=>exactExposure(resources,r.edits,w===32?23:24));
   assert.deepEqual(exposure,chosen.exposure);
   return {index,edits:r.edits,localGain:r.gain,exposure,genome:buildBatch(reference,r.edits)};
  });
  return result;
 }
 // Read-only planning receipt: the exact same eligibility and ordering used by propose.
 function planning(){
  return {eligibleBasePairs:pairs.length,strengths:Object.fromEntries(STRENGTHS.map(k=>{
   const ps=eligible(k);
   return [k,{eligiblePairs:ps.length,topEight:ps.slice(0,8).map(({p,exposure})=>({edges:[p.a,p.b].map(e=>[e.sentence,e.node,e.index]),exclusiveKnown:[p.left.length,p.right.length],affectedShortClauses:exposure[0].affectedShortClauses,affectedLongClauses:exposure[0].affectedLongClauses,fullRankExposure:exposure.map(e=>e.fullRankExposure)}))}];
  }))};
 }
 return {propose,planning};
}
export function summarize(rows){
 return Object.fromEntries(STRENGTHS.map(k=>{
  const stratum=rows.filter(r=>r.strength===k),available=stratum.filter(r=>r.status==='proposed');
  const out={seeds:stratum.length,available:available.length,byArm:{}};
  for(const arm of ARMS){
   const a=available.map(r=>r.attempts[arm]),ok=a.filter(r=>r.status==='qualified');
   out.byArm[arm]={qualified:ok.length,rejected:a.length-ok.length,byWidth:Object.fromEntries(WIDTHS.map(w=>[w,ok.length?Object.fromEntries(['nativeDelta','sharedDelta','nativeDistance','sharedDistance','sharedHits','coherenceDelta'].map(key=>[key,mean(ok.map(r=>r.byWidth[w][key]))])):null]))};
  }
  const paired=available.filter(r=>ARMS.every(a=>r.attempts[a].status==='qualified'));
  out.paired=Object.fromEntries(WIDTHS.map(w=>[w,{n:paired.length,semanticMinusRandomNative:paired.length?mean(paired.map(r=>r.attempts.semantic.byWidth[w].nativeDelta-r.attempts.random.byWidth[w].nativeDelta)):null,semanticMinusRandomShared:paired.length?mean(paired.map(r=>r.attempts.semantic.byWidth[w].sharedDelta-r.attempts.random.byWidth[w].sharedDelta)):null}]));
  return [k,out];
 }));
}
