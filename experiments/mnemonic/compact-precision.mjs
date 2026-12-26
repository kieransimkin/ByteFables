// Exact local one-word homophone ambiguity in a two-word language.
// Count by shared root groups and second-token intersections, not by
// enumerating every accepted pair. CMU evidence is North American English;
// this is not a complete UK pronunciation or speech-recognition test.
import {compileCountedGrammar} from './counted-grammar.mjs';
import {fallingFactorial} from './distinct-permutation.mjs';
import {validateLexicalEvidence} from './lexical-fitness.mjs';
const WORK_LIMIT=10000000;
const compare=(a,b)=>a<b?-1:a>b?1:0;
const sumPairs=groups=>groups.reduce((n,g)=>n+BigInt(g.first.length)*BigInt(g.second.length),0n);
export function exactPairGroups(graph){
 const original=compileCountedGrammar('precision-source',graph).rows.find(r=>r.words===2);
 if(!original)throw Error('No two-word language');
 const groups=[];
 for(const e of graph.nodes[graph.start].edges){
  const second=graph.nodes[e.to].edges.filter(x=>graph.nodes[x.to].accept).flatMap(x=>x.words);
  if(second.length)groups.push({first:[...e.words],second});
 }
 if(sumPairs(groups)!==original.capacity)throw Error('Pair group count mismatch');
 return groups;
}
export function pairGraph(groups){
 const nodes={root:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 for(const [i,g] of groups.entries())if(g.first.length&&g.second.length){
  const id='p'+i;nodes.root.edges.push({words:[...g.first],to:id});
  nodes[id]={accept:false,edges:[{words:[...g.second],to:'end'}]};
 }
 const graph={start:'root',nodes};
 const rows=compileCountedGrammar('precision-pairs',graph).rows;
 if(rows.length!==1||rows[0].words!==2||rows[0].capacity!==sumPairs(groups))throw Error('Pair graph count mismatch');
 return graph;
}
function index(groups,table){
 validateLexicalEvidence(table);
 let work=0;const tick=(n=1)=>{work+=n;if(work>WORK_LIMIT)throw Error('Precision audit work budget exceeded');};
 const phones=w=>table.words[w]?.phones??[];
 const first=new Map(),second=new Map(),byPhone=[new Map(),new Map()];
 const live=groups.map(g=>({first:new Set(g.first),second:new Set(g.second)}));
 function add(map,w,i){
  if(!map.has(w))map.set(w,new Set());
  map.get(w).add(i);
 }
 for(const [i,g] of live.entries()){
  for(const w of g.first)add(first,w,i);
  for(const w of g.second)add(second,w,i);
 }
 if([...first.values()].some(g=>g.size!==1))throw Error('Overlapping first-token group');
 for(const [j,map] of [first,second].entries())for(const w of map.keys())for(const p of phones(w)){
  tick();if(!byPhone[j].has(p))byPhone[j].set(p,[]);byPhone[j].get(p).push(w);
 }
 function peers(w,role){
  const out=new Set();
  for(const p of phones(w))for(const x of byPhone[role].get(p)??[]){tick();if(x!==w)out.add(x);}
  return out;
 }
 return {live,first,second,phones,peers,tick};
}
export function auditPairAmbiguity(groups,table){
 const {live,first,phones,peers,tick}=index(groups,table);
 let total=0n,unknown=0n,ambiguous=0n,firstAmbiguous=0n,secondAmbiguous=0n;
 const firstCandidates=new Set(),secondCandidates=new Set();
 for(const [i,g] of live.entries()){
  if(!g.first.size||!g.second.size)continue;
  const n=BigInt(g.second.size),badSecond=new Set();
  const noSecond=[...g.second].filter(w=>!phones(w).length).length;
  for(const w of g.second)if([...peers(w,1)].some(x=>g.second.has(x))){badSecond.add(w);secondCandidates.add(w);}
  const cache=new Map();
  for(const w of g.first){
   tick();total+=n;
   unknown+=phones(w).length?BigInt(noSecond):n;
   const others=new Set();
   for(const x of peers(w,0))for(const j of first.get(x)??[]){tick();if(live[j].first.size&&live[j].second.size)others.add(j);}
   const key=[...others].sort((a,b)=>a-b).join(',');
   let row=cache.get(key);
   if(!row){
    let a=0,b=0;
    if(others.has(i)){a=g.second.size;b=a;}
    else for(const h of g.second){
     tick(1+others.size);
     const firstConflict=[...others].some(j=>live[j].second.has(h));
     if(firstConflict)a++;
     if(firstConflict||badSecond.has(h))b++;
    }
    row={first:a,union:b};cache.set(key,row);
   }
   if(row.first)firstCandidates.add(w);
   firstAmbiguous+=BigInt(row.first);secondAmbiguous+=BigInt(badSecond.size);ambiguous+=BigInt(row.union);
  }
 }
 if(total!==sumPairs(groups)||ambiguous>total||unknown>total)throw Error('Precision count invariant');
 return {pairs:total.toString(),ambiguousPairs:ambiguous.toString(),ambiguousFraction:Number(ambiguous)/Number(total),
  firstAmbiguousPairs:firstAmbiguous.toString(),secondAmbiguousPairs:secondAmbiguous.toString(),
  unknownPronunciationPairs:unknown.toString(),firstCandidates:[...firstCandidates].sort(),secondCandidates:[...secondCandidates].sort()};
}
export function minimumDistinctPairs(digits=12,bits=288){
 if(!Number.isSafeInteger(digits)||digits<1||digits>128||!Number.isSafeInteger(bits)||bits<1||bits>2304)throw Error('Invalid distinct-pair target');
 const T=1n<<BigInt(bits);
 let lo=BigInt(digits),hi=(1n<<BigInt(Math.ceil(bits/digits)))+BigInt(digits);
 while(lo<hi){
  const mid=(lo+hi)/2n;
  if(fallingFactorial(mid,digits)>=T)hi=mid;else lo=mid+1n;
 }
 return lo;
}
export function trimHomophones(groups,table,maxDelete){
 if(typeof maxDelete!=='bigint'||maxDelete<0n)throw Error('Invalid deletion budget');
 const start=auditPairAmbiguity(groups,table),{live,first,second,peers,tick}=index(groups,table);
 const candidates=[...start.firstCandidates.map(w=>({w,role:0})),...start.secondCandidates.map(w=>({w,role:1}))];
 // Less familiar surfaces first; verify the conflict is still live
 // after every earlier deletion. This is a greedy proposal, not optimal.
 candidates.sort((a,b)=>(table.words[a.w]?.zipf??0)-(table.words[b.w]?.zipf??0)||compare(a.w,b.w)||a.role-b.role);
 let deleted=0n;const changes=[];
 function intersects(a,b){const x=a.size<=b.size?a:b,y=x===a?b:a;for(const w of x){tick();if(y.has(w))return true;}return false;}
 for(const {w,role} of candidates){
  let cost=0n,conflict=false,affected=[];
  if(role===0){
   for(const i of first.get(w)??[]){
    const g=live[i];if(!g.first.has(w)||!g.second.size)continue;
    cost+=BigInt(g.second.size);affected.push(i);
    for(const x of peers(w,0))for(const j of first.get(x)??[]){
     const h=live[j];if(h.first.has(x)&&intersects(g.second,h.second))conflict=true;
    }
   }
  }else{
   for(const i of second.get(w)??[]){
    const g=live[i];if(!g.second.has(w)||!g.first.size)continue;
    cost+=BigInt(g.first.size);affected.push(i);
    if([...peers(w,1)].some(x=>g.second.has(x)))conflict=true;
   }
  }
  if(!conflict||!cost||deleted+cost>maxDelete)continue;
  for(const i of affected)live[i][role===0?'first':'second'].delete(w);
  deleted+=cost;changes.push({word:w,role:role===0?'first':'second',removedPairs:cost.toString()});
 }
 const out=live.filter(g=>g.first.size&&g.second.size).map(g=>({first:[...g.first],second:[...g.second]}));
 if(sumPairs(groups)-sumPairs(out)!==deleted)throw Error('Precision deletion count mismatch');
 return {groups:out,deleted:deleted.toString(),changes,audit:auditPairAmbiguity(out,table)};
}

// Exact lower bound for a fixed two-word distinct-pair layout. A shorter
// layout with an odd word count would require a different grammar family.
export function compactPairCapacityAudit(groups,bits=288,digits=12){
 const available=sumPairs(groups),required=minimumDistinctPairs(digits,bits);
 const shorter=minimumDistinctPairs(digits-1,bits);
 return {bits,digits,available:available.toString(),required:required.toString(),
  reserve:(available-required).toString(),shorterDigits:digits-1,
  shorterRequired:shorter.toString(),shorterDeficit:(shorter>available?shorter-available:0n).toString(),
  currentFeasible:available>=required,shorterFeasible:available>=shorter};
}
