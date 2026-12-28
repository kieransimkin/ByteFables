// Exact two/three-word grammar feasibility; no payload/checksum guessing.
import {compileCountedGrammar} from './counted-grammar.mjs';

export function createGrammarRepairIndex(graph){
 // The frozen grammar has additional legal widths. The Compact23 story
 // format permits only widths 2 and 3, exactly as its payload-unique decoder.
 const rows=compileCountedGrammar('repair-index',graph).rows.filter(r=>r.words===2||r.words===3);
 if(rows.length!==2)throw Error('Expected both two- and three-word rows');
 const initial=graph.start;
 const nodes=new Map(Object.entries(graph.nodes).map(([name,node])=>[name,{
  accept:node.accept,edges:node.edges.map(e=>({to:e.to,words:[...e.words]})),
  next:new Map(node.edges.flatMap(e=>e.words.map(w=>[w,e.to])))
 }]));
 const step=(state,word)=>nodes.get(state)?.next.get(word);
 function walk(state,words){
  for(const word of words){state=step(state,word);if(state===undefined)return undefined;}
  return state;
 }
 function boundaries(words){
  const n=words.length,prefix=Array(n+1).fill(false),suffix=Array(n+1).fill(false);
  prefix[0]=true;suffix[n]=true;
  for(let i=1;i<=n;i++)for(const row of rows){
   const j=i-row.words;
   if(j>=0&&prefix[j]&&row.rankWords(words.slice(j,i))!==null)prefix[i]=true;
  }
  for(let i=n-1;i>=0;i--)for(const row of rows){
   const j=i+row.words;
   if(j<=n&&suffix[j]&&row.rankWords(words.slice(i,j))!==null)suffix[i]=true;
  }
  return {prefix,suffix};
 }
 function accepts(words){return boundaries(words).prefix[words.length];}
 // A legal story with one inserted word has one clause containing it.
 // Enumerate every such clause and every compatible graph edge; the other
 // clauses must have a valid prefix/suffix parse. No preferred segmentation.
 // The consumer must exhaust the generator or reject on a budget overflow.
 function* insertions(words){
  const n=words.length,{prefix,suffix}=boundaries(words);
  for(let i=0;i<=n;i++)for(const row of rows)for(let left=0;left<row.words;left++){
   const start=i-left,end=start+row.words-1;
   if(start<0||end>n||!prefix[start]||!suffix[end])continue;
   const before=walk(initial,words.slice(start,i));
   if(before===undefined)continue;
   for(const edge of nodes.get(before).edges){
    const after=walk(edge.to,words.slice(i,end));
    if(after===undefined||!nodes.get(after).accept)continue;
    for(const word of edge.words)yield [...words.slice(0,i),word,...words.slice(i)];
   }
  }
 }
 // Research-only census, not the decoder's recovery budget. Deduplicate
 // complete token sequences because several boundaries can yield the same one.
 function countInsertions(words,{limit=100000}={}){
  if(!Number.isSafeInteger(limit)||limit<1||limit>100000)throw Error('Invalid census limit');
  if(!Array.isArray(words)||words.length>23||words.some(w=>typeof w!=='string'||!/^[a-z]{1,64}$/.test(w)))throw Error('Invalid census tokens');
  const seen=new Set();
  for(const ws of insertions(words)){
   const key=ws.join(' ');
   if(seen.has(key))continue;
   if(seen.size===limit)return {count:limit+1,exact:false};
   seen.add(key);
  }
  return {count:seen.size,exact:true};
 }
 return Object.freeze({accepts,insertions,countInsertions});
}
