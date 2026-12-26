// BFM0 conditional sentence language. Synthetic/public data research only.
// No runtime NLP or external linguistic dependency. All graph edges consume
// exactly one word. Outgoing token sets are disjoint; rank order is edge order,
// then word order, then suffix rank. Acyclic graph gives exact suffix counts.
export function compileCountedGrammar(id,spec){
  if(typeof id!=="string"||! /^[a-z0-9-]+$/.test(id)||!spec||typeof spec!=="object")throw Error("Invalid grammar ID");
  const raw=spec.nodes,start=spec.start;
  if(!raw||typeof raw!=="object"||!Object.hasOwn(raw,start))throw Error("Missing start node");
  const names=Object.keys(raw);
  if(!names.length||names.length>1024||names.some(k=>! /^[a-zA-Z0-9_-]+$/.test(k)))throw Error("Invalid node set");
  const nodes=new Map(),interned=new Map();
  // Share only identical ORDERED token lists within this compilation.
  // Never reuse mutable caller arrays or alter the edge/rank ordering.
  for(const name of names){
    const n=raw[name];
    if(typeof n.accept!=="boolean"||!Array.isArray(n.edges)||n.edges.length>256)throw Error("Invalid node "+name);
    const seen=new Set();
    const edges=n.edges.map(e=>{
      if(!Object.hasOwn(raw,e.to)||!Array.isArray(e.words)||!e.words.length||e.words.length>65536)throw Error("Invalid edge at "+name);
      const key=JSON.stringify(e.words);
      let shared=interned.get(key);
      const words=shared?.words??[...e.words];
      for(const w of e.words){
        if(typeof w!=="string"||! /^[a-z]{1,64}$/.test(w))throw Error("Invalid token at "+name);
        if(seen.has(w))throw Error("Overlapping outgoing token "+w+" at "+name);
        seen.add(w);
      }
      if(!shared){shared={words,index:new Map(words.map((w,i)=>[w,i]))};interned.set(key,shared);}
      return {to:e.to,...shared};
    });
    nodes.set(name,{accept:n.accept,edges});
  }
  if(nodes.get(start).accept)throw Error("Empty sentence is not allowed");
  const visiting=new Set(),counts=new Map();
  function visit(name){
    if(visiting.has(name))throw Error("Grammar cycle");
    if(counts.has(name))return counts.get(name);
    visiting.add(name);
    const n=nodes.get(name),c=[n.accept?1n:0n];
    for(const edge of n.edges){
      const tail=visit(edge.to);
      if(tail.length>=65)throw Error("Sentence exceeds 64 words");
      for(let i=0;i<tail.length;i++)c[i+1]=(c[i+1]??0n)+BigInt(edge.words.length)*tail[i];
    }
    if(!c.some(x=>x>0n))throw Error("Dead state "+name);
    visiting.delete(name);counts.set(name,c);return c;
  }
  const total=visit(start);
  if(counts.size!==nodes.size)throw Error("Unreachable node");
  const rows=[];
  for(let words=1;words<total.length;words++){
    const capacity=total[words]??0n;
    if(!capacity)continue;
    function rankWords(tokens){
      if(!Array.isArray(tokens)||tokens.length!==words)return null;
      let name=start,r=0n;
      for(let i=0;i<words;i++){
        const rem=words-i-1;let chosen=false;
        for(const edge of nodes.get(name).edges){
          const c=counts.get(edge.to)[rem]??0n;
          const index=edge.index.get(tokens[i]);
          if(index===undefined){r+=BigInt(edge.words.length)*c;continue;}
          if(!c)return null;
          r+=BigInt(index)*c;name=edge.to;chosen=true;break;
        }
        if(!chosen)return null;
      }
      return nodes.get(name).accept?r:null;
    }
    function unrankWords(rank){
      if(typeof rank!=="bigint"||rank<0n||rank>=capacity)throw Error("Sentence rank out of bounds");
      const tokens=[];let name=start;
      for(let i=0;i<words;i++){
        const rem=words-i-1;let chosen=false;
        for(const edge of nodes.get(name).edges){
          const c=counts.get(edge.to)[rem]??0n,block=BigInt(edge.words.length)*c;
          if(rank>=block){rank-=block;continue;}
          tokens.push(edge.words[Number(rank/c)]);rank%=c;name=edge.to;chosen=true;break;
        }
        if(!chosen)throw Error("Internal sentence rank failure");
      }
      if(!nodes.get(name).accept||rank!==0n)throw Error("Internal terminal failure");
      return tokens;
    }
    rows.push(Object.freeze({words,capacity,rankWords,unrankWords}));
  }
  return Object.freeze({id,rows:Object.freeze(rows),states:nodes.size});
}
