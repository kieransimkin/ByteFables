// BFM0 research: exact alternating story language, public/synthetic only.
// Distinct first-word style vocabularies prove unique transitions at the start.
// Every accepting nonempty story has equal numbers of the two styles.
import { compileCountedGrammar } from './counted-grammar.mjs';
export function makeAlternatingPack(id,aSpec,bSpec,maxSentenceWords=64){
  if(!Number.isSafeInteger(maxSentenceWords)||maxSentenceWords<2||maxSentenceWords>64)throw Error("Invalid sentence budget");
  const a=compileCountedGrammar(id+"-a",aSpec),b=compileCountedGrammar(id+"-b",bSpec);
  const first=new Set(aSpec.nodes[aSpec.start].edges.flatMap(e=>e.words));
  if(bSpec.nodes[bSpec.start].edges.some(e=>e.words.some(w=>first.has(w))))throw Error("Ambiguous first-word style");
  const rowsA=a.rows.filter(r=>r.words<=maxSentenceWords),rowsB=b.rows.filter(r=>r.words<=maxSentenceWords);
  if(!rowsA.length||!rowsB.length)throw Error("Both styles need sentences");
  const transitions=(rows,to)=>rows.map(row=>Object.freeze({row,to}));
  const states=[
    {accept:true,edges:[...transitions(rowsA,1),...transitions(rowsB,3)]},
    {accept:false,edges:transitions(rowsB,2)},
    {accept:true,edges:transitions(rowsA,1)},
    {accept:false,edges:transitions(rowsA,4)},
    {accept:true,edges:transitions(rowsB,3)}
  ].map(s=>Object.freeze({accept:s.accept,edges:Object.freeze(s.edges)}));
  return Object.freeze({id,machine:Object.freeze(states)});
}

export function planMachine(pack,bits){
  if(!Number.isSafeInteger(bits)||bits<1||bits>2144)throw Error("Bad frame size");
  const states=pack.machine,target=1n<<BigInt(bits);
  const byState=states.map(s=>[s.accept?1n:0n]);let capacity=0n;
  for(let w=1;w<=1024;w++){
    for(let s=0;s<states.length;s++){
      let c=0n;
      for(const {row,to} of states[s].edges)if(row.words<=w)c+=row.capacity*byState[to][w-row.words];
      byState[s].push(c);
    }
    capacity+=byState[0][w];
    if(capacity>=target)return {pack,bits,target,counts:byState[0],byState,capacity,maxWords:w};
  }
  throw Error("Insufficient alternating language capacity");
}

export function unrankMachineStory(p,rank){
  if(typeof rank!=="bigint"||rank<0n||rank>=p.capacity)throw Error("Rank out of bounds");
  let rem=1,state=0;
  while(rank>=p.counts[rem]){rank-=p.counts[rem];rem++;}
  const sentences=[];
  while(rem){
    let matched=false;
    for(const {row,to} of p.pack.machine[state].edges){
      if(row.words>rem)continue;
      const tails=p.byState[to][rem-row.words],block=row.capacity*tails;
      if(rank>=block){rank-=block;continue;}
      const words=row.unrankWords(rank/tails);rank%=tails;
      const sentence=words.join(" ");
      sentences.push(sentence[0].toUpperCase()+sentence.slice(1)+".");
      state=to;rem-=row.words;matched=true;break;
    }
    if(!matched)throw Error("Internal alternating rank failure");
  }
  if(!p.pack.machine[state].accept||rank!==0n)throw Error("Internal alternating terminal failure");
  return sentences.join(" ");
}

export function rankMachineStory(p,story){
  if(typeof story!=="string"||story.length>65536||!story.endsWith("."))throw Error("Invalid story");
  const sentences=story.slice(0,-1).split(". ").map(s=>{
    if(!/^[A-Z][a-z]*(?: [a-z]+)*$/.test(s))throw Error("Noncanonical sentence");
    return (s[0].toLowerCase()+s.slice(1)).split(" ");
  });
  let rem=sentences.reduce((n,s)=>n+s.length,0),state=0;
  if(!rem||rem>p.maxWords)throw Error("Word count out of bounds");
  let rank=0n;for(let w=1;w<rem;w++)rank+=p.counts[w];
  for(const words of sentences){
    let matched=false;
    for(const {row,to} of p.pack.machine[state].edges){
      if(row.words>rem)continue;
      const tails=p.byState[to][rem-row.words];
      const r=row.words===words.length?row.rankWords(words):null;
      if(r===null){rank+=row.capacity*tails;continue;}
      if(!tails)throw Error("Invalid alternating continuation");
      rank+=r*tails;state=to;rem-=row.words;matched=true;break;
    }
    if(!matched)throw Error("Invalid alternating sentence");
  }
  if(rem!==0||!p.pack.machine[state].accept||rank>=p.capacity)throw Error("Invalid alternating terminal state");
  return rank;
}
