// Bottom-up deterministic DAG minimisation preserving the accepted language.
// The new graph can have different rank order; never substitute into an
// already published genome. Only use when constructing a new candidate.
import {compileCountedGrammar} from './counted-grammar.mjs';
export function minimizeGrammar(graph){
 const original=compileCountedGrammar('minimize-source',graph),memo=new Map(),intern=new Map(),nodes={};
 function visit(id){
  if(memo.has(id))return memo.get(id);
  const n=graph.nodes[id],byTarget=new Map();
  for(const e of n.edges){
   const to=visit(e.to);
   if(!byTarget.has(to))byTarget.set(to,[]);
   byTarget.get(to).push(...e.words);
  }
  const edges=[...byTarget].map(([to,words])=>({to,words:words.sort()})).sort((a,b)=>a.words[0]<b.words[0]?-1:a.words[0]>b.words[0]?1:0);
  const signature=JSON.stringify([n.accept,edges]);
  if(!intern.has(signature)){
   const name='m'+intern.size;intern.set(signature,name);nodes[name]={accept:n.accept,edges};
  }
  const name=intern.get(signature);memo.set(id,name);return name;
 }
 const result={start:visit(graph.start),nodes};
 const after=compileCountedGrammar('minimize-result',result);
 if(original.rows.length!==after.rows.length||original.rows.some((r,i)=>r.words!==after.rows[i].words||r.capacity!==after.rows[i].capacity))throw Error('Minimization changed capacity');
 return result;
}
export function grammarSize(graph){
 return {nodes:Object.keys(graph.nodes).length,chars:JSON.stringify(graph).length,tokens:Object.values(graph.nodes).reduce((n,s)=>n+s.edges.reduce((m,e)=>m+e.words.length,0),0)};
}
