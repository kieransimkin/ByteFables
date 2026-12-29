// Cardinality-preserving reciprocal word exchanges between overlapping edges.
import assert from 'node:assert/strict';
import {canonicalJSON} from './functional-ir.mjs';
import {validateSemanticEmbeddings} from './semantic-quality-features.mjs';
import {ALL_GOALS} from './matched-fitness-search.mjs';
import {pairedEffects} from './descendant-replication-effects.mjs';
export const EXCHANGE_OPERATORS=Object.freeze(['random-exchange','semantic-exchange']);
const SAMPLES=16,PEERS=32;
const draw=(rng,n)=>{const i=rng(n);assert.ok(Number.isSafeInteger(i)&&i>=0&&i<n);return i;};
const edgeAt=(g,e)=>g.resources.sentences[e.sentence].graph.nodes[e.node].edges[e.index];
function records(g){
 return g.resources.sentences.flatMap((s,sentence)=>Object.entries(s.graph.nodes).flatMap(([node,n])=>{
  const outgoing=new Set(n.edges.flatMap(e=>e.words));
  return n.edges.map((edge,index)=>({sentence,node,index,to:edge.to,words:edge.words,set:new Set(edge.words),outgoing}));
 }));
}
function overlap(a,b){
 let shared=0;for(const w of a.set)shared+=Number(b.set.has(w));
 return {shared,union:a.set.size+b.set.size-shared};
}
function compatible(a,b){
 return a.sentence===b.sentence&&a.node!==b.node&&a.to===b.to&&a.words.length>1&&b.words.length>1&&2*Math.min(a.words.length,b.words.length)>=Math.max(a.words.length,b.words.length);
}
function pairInfo(a,b){
 assert.ok(compatible(a,b));const o=overlap(a,b);assert.ok(2*o.shared>=o.union);return o;
}
export function describeExchange(reference,candidate){
 const restored=structuredClone(candidate),a=records(reference),b=records(candidate);
 assert.equal(a.length,b.length);const changes=[];
 for(const [i,x] of a.entries()){
  const y=b[i];assert.deepEqual([y.sentence,y.node,y.index,y.to,y.words.length],[x.sentence,x.node,x.index,x.to,x.words.length]);
  const positions=x.words.flatMap((w,j)=>w===y.words[j]?[]:[j]);
  if(!positions.length)continue;
  assert.equal(positions.length,1);
  const rank=positions[0],before=x.words[rank],after=y.words[rank];
  assert.ok(!x.outgoing.has(after),'Replacement duplicates an outgoing label');
  changes.push({sentence:x.sentence,node:x.node,index:x.index,rank,before,after,words:x.words.length});
  edgeAt(restored,x).words[rank]=before;
 }
 assert.equal(canonicalJSON(restored),canonicalJSON(reference),'Non-exchange resource or program changed');
 if(!changes.length)return null;
 assert.equal(changes.length,2);
 const [x,y]=changes;assert.equal(x.before,y.after);assert.equal(y.before,x.after);
 const [left,right]=changes.map(c=>a.find(e=>e.sentence===c.sentence&&e.node===c.node&&e.index===c.index));
 const o=pairInfo(left,right);
 return {edges:changes,to:left.to,shared:o.shared,union:o.union,changedRanks:2};
}
export function createSemanticExchanger(reference,evidence){
 const table=validateSemanticEmbeddings(evidence),known=w=>Object.hasOwn(table.vectors,w);
 const vectors=new Map(),unit=w=>{
  if(!vectors.has(w)){const v=table.vectors[w],norm=Math.sqrt(v.reduce((s,x)=>s+x*x,0));vectors.set(w,Float64Array.from(v,x=>x/norm));}
  return vectors.get(w);
 };
 const cosine=(a,b)=>{const u=unit(a),v=unit(b);let s=0;for(let i=0;i<64;i++)s+=u[i]*v[i];return Math.max(0,Math.min(1,s));};
 const edges=records(reference);
 for(const e of edges)e.known=e.words.filter(known);
 const pairs=[];
 for(const [i,a] of edges.entries())for(const b of edges.slice(i+1)){
  if(!compatible(a,b)||a.known.length<2||b.known.length<2)continue;
  const o=overlap(a,b);if(2*o.shared<o.union)continue;
  const left=a.known.filter(w=>!b.outgoing.has(w)),right=b.known.filter(w=>!a.outgoing.has(w));
  if(left.length&&right.length)pairs.push({a,b,left,right,...o});
 }
 function peers(e,old,rng){
  // Same comparison words before/after, sampled independently of scores.
  // Draw from known, surviving alternatives without replacement.
  const pool=e.known.filter(w=>w!==old),selected=[];
  for(let i=0;i<Math.min(PEERS,pool.length);){
   const j=i+draw(rng,pool.length-i);[pool[i],pool[j]]=[pool[j],pool[i]];selected.push(pool[i++]);
  }
  assert.ok(selected.length);return selected;
 }
 function risk(word,ps){return Math.max(...ps.map(w=>cosine(word,w)));}
 function propose(rng,operator){
  assert.ok(EXCHANGE_OPERATORS.includes(operator));
  if(!pairs.length)return {genome:structuredClone(reference),proposal:{status:'no-eligible-pair',eligiblePairs:0}};
  const pairIndex=draw(rng,pairs.length),{a,b,left,right,shared,union}=pairs[pairIndex];
  const samples=Array.from({length:SAMPLES},()=>{
   const x=left[draw(rng,left.length)],y=right[draw(rng,right.length)],pa=peers(a,x,rng),pb=peers(b,y,rng);
   const before=(risk(x,pa)+risk(y,pb))/2,after=(risk(y,pa)+risk(x,pb))/2;
   return {x,y,peerCounts:[pa.length,pb.length],before,after,gain:before-after};
  });
  const randomIndex=draw(rng,samples.length);
  let selectedIndex=randomIndex;
  if(operator==='semantic-exchange')for(let i=0;i<samples.length;i++)if(samples[i].gain>samples[selectedIndex].gain)selectedIndex=i;
  const {x,y}=samples[selectedIndex],genome=structuredClone(reference);
  edgeAt(genome,a).words[a.words.indexOf(x)]=y;edgeAt(genome,b).words[b.words.indexOf(y)]=x;
  const edit=describeExchange(reference,genome);assert.ok(edit);
  return {genome,proposal:{status:'proposed',eligiblePairs:pairs.length,pairIndex,shared,union,sampledPairs:SAMPLES,maxPeers:PEERS,randomIndex,selectedIndex,samples}};
 }
 // Materialize another member of a proposal pool without changing the
 // historical proposal RNG, report format or selected genome.
 function candidateAt(proposal,index){
  assert.equal(proposal.status,'proposed');assert.equal(proposal.eligiblePairs,pairs.length);
  assert.ok(Number.isSafeInteger(proposal.pairIndex)&&proposal.pairIndex>=0&&proposal.pairIndex<pairs.length);
  assert.equal(proposal.samples.length,SAMPLES);assert.ok(Number.isSafeInteger(index)&&index>=0&&index<SAMPLES);
  const {a,b,left,right,shared,union}=pairs[proposal.pairIndex],{x,y}=proposal.samples[index];
  assert.equal(proposal.shared,shared);assert.equal(proposal.union,union);assert.ok(left.includes(x)&&right.includes(y));
  const genome=structuredClone(reference);
  edgeAt(genome,a).words[a.words.indexOf(x)]=y;edgeAt(genome,b).words[b.words.indexOf(y)]=x;
  assert.ok(describeExchange(reference,genome));return genome;
 }
 return Object.freeze({eligiblePairs:pairs.length,propose,candidateAt});
}
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
export function exchangeSummary(runs){
 assert.ok(runs.length&&new Set(runs.map(r=>r.seed)).size===runs.length);
 const ok=a=>a.status==='qualified',distance=(a,w)=>a.mapping.byWidth[w].meanNormalizedDistance;
 const byOperator=Object.fromEntries(EXCHANGE_OPERATORS.map((op,i)=>{
  const rows=runs.map(r=>{assert.deepEqual(r.attempts.map(a=>a.operator),EXCHANGE_OPERATORS);return r.attempts[i];}),qualified=rows.filter(ok);
  assert.ok(rows.every(a=>['qualified','rejected','no-op'].includes(a.status)));
  return [op,{opportunities:rows.length,qualified:qualified.length,rejected:rows.filter(a=>a.status==='rejected').length,noOp:rows.filter(a=>a.status==='no-op').length,uniqueQualifiedIds:new Set(qualified.map(a=>a.id)).size,sharedIdentity:rows.filter(a=>a.sharedIdentity).length,meanSampledGain:mean(rows.filter(a=>a.proposal.status==='proposed').map(a=>a.proposal.samples[a.proposal.selectedIndex].gain)),byWidth:Object.fromEntries([32,33].map(w=>[w,{distance:mean(qualified.map(a=>distance(a,w))),qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(qualified.map(a=>a.qualityDeltaByWidth[w][k]))]))}]))}];
 }));
 const contrasts=Object.fromEntries([32,33].map(w=>{
  const pairs=runs.map(r=>{
   const [a,b]=r.attempts,eligible=ok(a)&&ok(b);
   return {seed:r.seed,sameId:a.id===b.id,controlStatus:a.status,treatmentStatus:b.status,distanceDelta:eligible?distance(b,w)-distance(a,w):null,qualityDelta:eligible?Object.fromEntries(ALL_GOALS.map(k=>[k,b.qualityDeltaByWidth[w][k]-a.qualityDeltaByWidth[w][k]])):null};
  }),common=pairs.filter(p=>p.distanceDelta!==null);
  return [w,{pairs,distance:pairedEffects(pairs.map(p=>p.distanceDelta)),qualityDelta:Object.fromEntries(ALL_GOALS.map(k=>[k,mean(common.map(p=>p.qualityDelta[k]))]))}];
 }));
 return {byOperator,contrasts};
}
