// Partition accepted strings into disjoint rectangular edge-path blocks.
// Each block fixes the sequence of edge indices and a slice of the final
// edge's ordered words. No Cartesian product is materialised.
import {createHash} from 'node:crypto';
import {compileCountedGrammar} from './counted-grammar.mjs';
import {pruneLanguage} from './grammar-language-policy.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const MAX_BLOCKS=2048,MAX_PATHS=2048,MAX_WORK=2000000;
export function pathBlocks(graph,{lengths=null,maxBlocks=MAX_BLOCKS,minSlice=64}={}){
 const grammar=compileCountedGrammar('block-source',graph);
 if(!Number.isSafeInteger(maxBlocks)||maxBlocks<1||maxBlocks>MAX_BLOCKS||!Number.isSafeInteger(minSlice)||minSlice<1||minSlice>65536)throw Error('Invalid block limits');
 if(lengths!==null&&(!Array.isArray(lengths)||!lengths.length||lengths.some(n=>!Number.isSafeInteger(n)||n<1||n>64)))throw Error('Invalid block length filter');
 const paths=[],wanted=lengths===null?null:new Set(lengths);let work=0;
 function visit(id,path,product){
  if(++work>MAX_WORK)throw Error('Block enumeration work budget exceeded');
  const n=graph.nodes[id];
  if(n.accept&&(!wanted||wanted.has(path.length))){
   if(paths.length>=MAX_PATHS)throw Error('Path block budget exceeded');
   paths.push({path,product});
  }
  if(wanted&&path.length>=Math.max(...wanted))return;
  for(const [i,e] of n.edges.entries())visit(e.to,[...path,i],product*BigInt(e.words.length));
 }
 visit(graph.start,[],1n);
 if(!paths.length||paths.length>maxBlocks)throw Error('No eligible paths or block budget exceeded');
 const parts=Math.max(1,Math.min(4,Math.floor(maxBlocks/paths.length))),blocks=[];
 for(const {path,product} of paths){
  const lists=pathLists(graph,path),last=lists.at(-1),n=Math.min(parts,Math.max(1,Math.floor(last.length/minSlice)));
  for(let i=0;i<n;i++){
   const start=Math.floor(i*last.length/n),end=Math.floor((i+1)*last.length/n);
   const capacity=product/BigInt(last.length)*BigInt(end-start);
   blocks.push({id:'b'+blocks.length,path,start,end,words:path.length,capacity:capacity.toString()});
  }
 }
 const counts=new Map();
 for(const b of blocks)counts.set(b.words,(counts.get(b.words)??0n)+BigInt(b.capacity));
 for(const row of grammar.rows)if((!wanted||wanted.has(row.words))&&(counts.get(row.words)??0n)!==row.capacity)throw Error('Block partition does not cover exact length class');
 return blocks;
}
function pathLists(graph,path){
 let at=graph.start;const lists=[];
 for(const i of path){const e=graph.nodes[at].edges[i];if(!e)throw Error('Unknown edge path');lists.push(e.words);at=e.to;}
 if(!graph.nodes[at].accept||!lists.length)throw Error('Nonaccepting block path');
 return lists;
}
export function sampleBlock(graph,block,seed,count=6){
 const lists=pathLists(graph,block.path);
 if(!Number.isSafeInteger(count)||count<1||count>32||!Number.isSafeInteger(block.start)||!Number.isSafeInteger(block.end)||block.start<0||block.end<=block.start||block.end>lists.at(-1).length)throw Error('Invalid block sample');
 lists[lists.length-1]=lists.at(-1).slice(block.start,block.end);
 const capacity=lists.reduce((n,l)=>n*BigInt(l.length),1n);
 if(capacity!==BigInt(block.capacity)||capacity>(1n<<256n))throw Error('Block capacity mismatch');
 const limit=(1n<<256n)-((1n<<256n)%capacity),n=Number(capacity<BigInt(count)?capacity:BigInt(count)),seen=new Set(),out=[];
 for(let i=0;out.length<n;i++){
  if(i>10000)throw Error('Block sampling work exceeded');
  const r=BigInt('0x'+digest('BFL-style-block-v0:'+seed+':'+block.id+':'+i));
  if(r>=limit||seen.has(r%capacity))continue;
  let k=r%capacity;seen.add(k);const words=[];
  for(let j=lists.length-1;j>=0;j--){const l=lists[j];words.unshift(l[Number(k%BigInt(l.length))]);k/=BigInt(l.length);}
  out.push(words[0][0].toUpperCase()+words[0].slice(1)+' '+words.slice(1).join(' ')+'.');
 }
 return out.map(s=>s.replace(' .','.'));
}
// Exact cumulative full-frame ceilings from sentence class counts.
// Blocks are disjoint, so removing a block subtracts its capacity once.
export function boundsFromCounts(counts,maxWords=1024){
 const sizes=[32,33,256,264],bounds=[],dp=[1n];let target=0n,total=0n,i=0;
 for(const size of sizes)bounds.push({size,required:(target+=1n<<BigInt(size*8+32)).toString(),maxWords:null});
 for(let w=1;w<=maxWords&&i<bounds.length;w++){
  let c=0n;for(const [l,n] of counts)if(l<=w)c+=n*dp[w-l];dp.push(c);total+=c;
  while(i<bounds.length&&total>=BigInt(bounds[i].required)){bounds[i].maxWords=w;i++;}
 }
 return bounds;
}
export function lengthCounts(graph){return new Map(compileCountedGrammar('block-counts',graph).rows.map(r=>[r.words,r.capacity]));}
export function remainingCounts(counts,removed){
 const next=new Map(counts),seen=new Set();
 for(const b of removed){if(seen.has(b.id))throw Error('Duplicate deletion block');seen.add(b.id);const n=(next.get(b.words)??0n)-BigInt(b.capacity);if(n<0n)throw Error('Negative capacity');next.set(b.words,n);}
 return next;
}
export function maxFeasiblePrefix(counts,ordered,cap){
 if(!Number.isSafeInteger(cap)||cap<2||cap>128)throw Error('Invalid capacity budget');
 function feasible(n){const b=boundsFromCounts(remainingCounts(counts,ordered.slice(0,n)));return b.every(r=>r.maxWords!==null)&&b[0].maxWords<=cap;}
 if(!feasible(0))throw Error('Baseline exceeds cap');
 let lo=0,hi=ordered.length;
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(feasible(mid))lo=mid;else hi=mid-1;}
 return lo;
}
// Build a trie of deletion prefixes. Product states contain the original
// DAG state, current trie state and a flag to suppress acceptance at this
// exact prefix. Dropped terminal words may still have longer continuations.
export function pruneBlocks(graph,removed){
 compileCountedGrammar('block-prune-source',graph);
 if(!removed.length)return JSON.parse(JSON.stringify(graph));
 let serial=0,work=0;
 const trie=()=>({id:serial++,children:new Map(),ranges:[]}),root=trie(),seen=new Set();
 for(const b of removed){
  if(seen.has(b.id))throw Error('Duplicate deletion block');seen.add(b.id);
  const lists=pathLists(graph,b.path),last=lists.at(-1);
  if(b.words!==b.path.length||!Number.isSafeInteger(b.start)||!Number.isSafeInteger(b.end)||b.start<0||b.end<=b.start||b.end>last.length||BigInt(b.capacity)!==lists.slice(0,-1).reduce((n,l)=>n*BigInt(l.length),BigInt(b.end-b.start)))throw Error('Invalid deletion block');
  let at=root;
  for(const i of b.path){if(!at.children.has(i))at.children.set(i,trie());at=at.children.get(i);}
  if(at.ranges.some(([a,z])=>b.start<z&&b.end>a))throw Error('Overlapping deletion blocks');
  at.ranges.push([b.start,b.end]);
 }
 const nodes={},memo=new Map();
 function visit(id,rule,suppress){
  const key=JSON.stringify([id,rule?.id??null,suppress]);if(memo.has(key))return memo.get(key);
  if(memo.size>=1024)throw Error('Block product exceeds node budget');
  const next='p'+memo.size;memo.set(key,next);
  const old=graph.nodes[id],node={accept:old.accept&&!suppress,edges:[]};nodes[next]=node;
  for(const [i,e] of old.edges.entries()){
   const sub=rule?.children.get(i);
   if(!sub?.ranges.length){
    node.edges.push({words:[...e.words],to:visit(e.to,sub??null,false)});continue;
   }
   const keep=[],drop=[];
   for(const [j,w] of e.words.entries()){
    if(++work>MAX_WORK)throw Error('Block pruning work budget exceeded');
    (sub.ranges.some(([a,z])=>j>=a&&j<z)?drop:keep).push(w);
   }
   if(keep.length)node.edges.push({words:keep,to:visit(e.to,sub,false)});
   if(drop.length)node.edges.push({words:drop,to:visit(e.to,sub,true)});
  }
  return next;
 }
 const start=visit(graph.start,root,false),out=pruneLanguage({start,nodes});
 if(!out)return null;
 const expected=remainingCounts(lengthCounts(graph),removed),actual=lengthCounts(out);
 for(const [l,n] of expected)if((actual.get(l)??0n)!==n)throw Error('Pruned count differs from independent subtraction');
 if([...actual].some(([l])=>!expected.has(l)))throw Error('Unexpected length class');
 return out;
}
export function orderBlocks(blocks,scores,mode,seed){
 if(!['surface','context','random'].includes(mode))throw Error('Unknown block order');
 const by=new Map(scores.map(r=>[r.id,r]));
 if(by.size!==blocks.length||scores.length!==blocks.length||blocks.some(b=>!by.has(b.id)||!Number.isFinite(by.get(b.id).surface)))throw Error('Block score mismatch');
 if(mode==='random')return [...blocks].sort((a,b)=>digest(seed+':'+a.id).localeCompare(digest(seed+':'+b.id)));
 function ranks(key){const rows=[...scores].sort((a,b)=>a[key]-b[key]||a.id.localeCompare(b.id));const rank=new Map();for(let i=0;i<rows.length;){let j=i+1;while(j<rows.length&&rows[j][key]===rows[i][key])j++;for(let k=i;k<j;k++)rank.set(rows[k].id,(i+j-1)/2/Math.max(1,rows.length-1));i=j;}return rank;}
 const surface=ranks('surface');
 if(mode==='context'&&scores.some(s=>!Number.isFinite(s.context)))throw Error('Missing context score');
 const ctx=mode==='context'?ranks('context'):null;
 const score=b=>ctx?(surface.get(b.id)+ctx.get(b.id))/2:surface.get(b.id);
 return [...blocks].sort((a,b)=>score(a)-score(b)||a.id.localeCompare(b.id));
}
