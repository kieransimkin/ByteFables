// Exact full-language exposure and read-only native path observations.
// Full-language ranks, allocated frames and native checksums are distinct populations.
import assert from 'node:assert/strict';
import {weightedDistinctCapacity} from './weighted-permutation.mjs';
export const DOMAIN='BFL-mutation-exposure/1';
export const WIDTHS=Object.freeze([32,33]);
export const PER_WIDTH=512;
export const positionKey=(sentence,node,index,rank)=>JSON.stringify([sentence,node,index,rank]);
const key=e=>positionKey(e.sentence,e.node,e.index,e.rank);
export function fixtures(hash){
 return WIDTHS.flatMap(w=>Array.from({length:PER_WIDTH},(_,i)=>{
  const k=DOMAIN+':'+w+':'+i;return (hash(k)+hash(k+':extra')).slice(0,2*w);
 }));
}
export function clauseResources(g){
 // Exactly the single-clause language used by the mixed-distinct founder.
 const s=g.resources.stories;
 assert.equal(s.length,1);assert.equal(s[0].id,'story');
 const [start,end]=s[0].states;assert.equal(s[0].states.length,2);
 assert.equal(start.accept,false);assert.deepEqual(end,{accept:true,edges:[]});
 const seen=new Set(),roots=new Set();
 const rows=start.edges.map(e=>{
  assert.equal(e.to,1);assert.equal(e.maxWords,3);assert.ok(!seen.has(e.grammar));seen.add(e.grammar);
  const sentence=g.resources.sentences.findIndex(s=>s.id===e.grammar);assert.ok(sentence>=0);
  const graph=g.resources.sentences[sentence].graph;
  for(const edge of graph.nodes[graph.start].edges)for(const word of edge.words){assert.ok(!roots.has(word));roots.add(word);}
  return {sentence,graph};
 });
 assert.equal(rows.length,g.resources.sentences.length);
 return rows;
}
// Count paths avoiding specified individual word ranks, not entire edges.
// Length is fixed; word labels are unique among outgoing edges.
export function countClauses(graph,sentence,width,excluded=[]){
 const banned=new Map();
 for(const e of excluded.filter(e=>e.sentence===sentence)){
  const edge=graph.nodes[e.node].edges[e.index];
  assert.ok(Number.isSafeInteger(e.rank)&&e.rank>=0&&e.rank<edge.words.length);
  if(e.before!==undefined)assert.equal(edge.words[e.rank],e.before);
  const k=JSON.stringify([e.node,e.index]);if(!banned.has(k))banned.set(k,new Set());banned.get(k).add(e.rank);
 }
 const memo=new Map();
 function visit(node,left){
  if(left===0)return graph.nodes[node].accept?1n:0n;
  const k=JSON.stringify([node,left]);if(memo.has(k))return memo.get(k);
  const n=graph.nodes[node].edges.reduce((sum,e,index)=>{
   const allowed=e.words.length-(banned.get(JSON.stringify([node,index]))?.size??0);
   return sum+BigInt(allowed)*visit(e.to,left-1);
  },0n);memo.set(k,n);return n;
 }
 return visit(graph.start,width);
}
export function clauseCounts(resources,excluded=[]){
 return [2,3].map(w=>resources.reduce((s,r)=>s+countClauses(r.graph,r.sentence,w,excluded),0n));
}
function falling(n,k){let r=1n;for(let i=0;i<k;i++){if(BigInt(i)>=n)return 0n;r*=n-BigInt(i);}return r;}
function choose(n,k){let r=1n;for(let i=1;i<=k;i++)r=r*BigInt(n-k+i)/BigInt(i);return r;}
export function capacity(A,B,W){
 assert.ok(A>=0n&&B>=0n&&Number.isSafeInteger(W)&&W>0);
 let total=0n;
 for(let a=0;2*a<=W;a++){const rem=W-2*a;if(rem%3)continue;const b=rem/3;total+=choose(a+b,a)*falling(A,a)*falling(B,b);}
 return total;
}
export function exactExposure(resources,edits,W){
 const [A,B]=clauseCounts(resources),[a,b]=clauseCounts(resources,edits);
 const all=capacity(A,B,W),unaffected=capacity(a,b,W),hit=all-unaffected;
 assert.equal(all,weightedDistinctCapacity(A,B,2,3,W));assert.ok(hit>=0n&&hit<=all);
 // exact integer counts; probabilities are ratios under a uniform full rank only.
 return {shortClauses:String(A),longClauses:String(B),affectedShortClauses:String(A-a),affectedLongClauses:String(B-b),storyCapacity:String(all),affectedStories:String(hit),fullRankExposure:Number(hit)/Number(all)};
}
export function traceStory(resources,text){
 assert.match(text,/^[A-Z][a-z]*(?: [a-z]+)*\.(?: [A-Z][a-z]*(?: [a-z]+)*\.)*$/);
 const events=new Set();
 for(const clause of text.slice(0,-1).split('. ')){
  const words=clause.toLowerCase().split(' ');assert.ok(words.length===2||words.length===3);
  const possible=resources.filter(r=>r.graph.nodes[r.graph.start].edges.some(e=>e.words.includes(words[0])));
  assert.equal(possible.length,1);const {sentence,graph}=possible[0];let node=graph.start;
  for(const word of words){
   const edges=graph.nodes[node].edges,choices=edges.flatMap((e,index)=>{const rank=e.words.indexOf(word);return rank<0?[]:[{e,index,rank}];});
   assert.equal(choices.length,1);const {e,index,rank}=choices[0];events.add(positionKey(sentence,node,index,rank));node=e.to;
  }
  assert.ok(graph.nodes[node].accept);
 }
 return events;
}
export function observedExposure(traces,edits){
 const keys=edits.map(key);assert.ok(new Set(keys).size===keys.length);
 const hit=traces.filter(s=>keys.some(k=>s.has(k))).length;
 return {n:traces.length,hit,perEdit:keys.map(k=>traces.filter(s=>s.has(k)).length)};
}
export function frameBounds(exposure,width){
 const C=BigInt(exposure.storyCapacity),H=BigInt(exposure.affectedStories),P=1n<<BigInt(width*8),F=P<<32n;
 assert.ok(C>=F);
 // Injection into full story space: conservative cardinality bounds, not exact allocation probabilities.
 const lower=F>C-H?F-(C-H):0n,upper=H<F?H:F;
 return {allocatedFrameCount:String(F),lowerAffectedFrameCount:String(lower),upperAffectedFrameCount:String(upper),nativeUpperAffectedPayloadCount:String(H<P?H:P)};
}
