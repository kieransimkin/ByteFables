// Offline Pareto search. Candidate grammars are NOT published codebooks.
// All samples are deterministic public synthetic frame integers, not live entropy.
import { compileCountedGrammar } from './counted-grammar.mjs';
import { graphDefinition } from './conditional-profiles.mjs';
import { makeAlternatingPack } from './alternating.mjs';
import { plan, encodeRank, decodeRank } from './candidate.mjs';
export function searchCandidates(){
 const a=graphDefinition("absurd-conditional-en-gb"),d=graphDefinition("diligent-conditional-en-gb"),b=graphDefinition("balanced-conditional-en-gb");
 const packs={absurd:compileCountedGrammar("absurd-search",a),diligent:compileCountedGrammar("diligent-search",d),union:compileCountedGrammar("union-search",b)};
 const candidates=[];
 for(const cap of [3,4,5,6,9]){
   for(const [mode,pack] of Object.entries(packs)){
     const id=mode+"-"+cap;
     candidates.push({id,mode,cap,pack:{id,rows:pack.rows.filter(r=>r.words<=cap)}});
   }
   candidates.push({id:"alternating-"+cap,mode:"alternating",cap,pack:makeAlternatingPack("alternating-"+cap,a,d,cap)});
 }
 return {candidates,absurd: packs.absurd,diligent:packs.diligent};
}

export function frames(bits,count,seed){
  let state=seed>>>0;const xs=[];
  for(let i=0;i<count;i++){
    let x=0n;
    for(let j=0;j<Math.ceil(bits/32);j++){state=(Math.imul(state,1664525)+1013904223)>>>0;x=(x<<32n)|BigInt(state);}
    xs.push(x&((1n<<BigInt(bits))-1n));
  }
  return xs;
}

export function classifySentence(words,a,d){
 const matches=pack=>pack.rows.some(r=>r.words===words.length&&r.rankWords(words)!==null);
 const A=matches(a),D=matches(d);
 if(A===D)throw Error("Non-unique style");
 return A?"absurd":"diligent";
}

export function measure(c,bits,xs,a,d){
 const p=plan(c.pack,bits);let chars=0,words=0,absurdShare=0,balanceError=0,absurdError=0,diligentError=0,repeated=0,sentences=0;
 for(const x of xs){
   const story=encodeRank(p,x);if(decodeRank(p,story)!==x)throw Error("Search roundtrip failed");
   const ss=story.slice(0,-1).toLowerCase().split(". ").map(s=>s.split(" "));
   const tokens=ss.flat(),aCount=ss.filter(w=>classifySentence(w,a,d)==="absurd").length;
   const share=aCount/ss.length;
   chars+=story.length;words+=tokens.length;absurdShare+=share;
   balanceError+=Math.abs(share-0.5);absurdError+=1-share;diligentError+=share;
   repeated+=(tokens.length-new Set(tokens).size)/tokens.length;sentences+=ss.length;
 }
 const n=xs.length;
 return {id:c.id,mode:c.mode,cap:c.cap,maxWords:p.maxWords,meanWords:words/n,meanChars:chars/n,meanSentences:sentences/n,absurdShare:absurdShare/n,balanceError:balanceError/n,absurdError:absurdError/n,diligentError:diligentError/n,repeatFraction:repeated/n};
}

export function paretoFrontier(rows,keys){
  return rows.filter(row=>!rows.some(other=>other!==row&&keys.every(k=>other[k]<=row[k])&&keys.some(k=>other[k]<row[k])));
}

export function runOptimisation(bits=288,samples=64,seed=0x4d4e454d){
 if(!Number.isSafeInteger(bits)||bits<1||bits>2144||!Number.isSafeInteger(samples)||samples<1||samples>1024)throw Error("Invalid search budget");
 const {candidates,absurd,diligent}=searchCandidates(),xs=frames(bits,samples,seed);
 const rows=candidates.map(c=>measure(c,bits,xs,absurd,diligent));
 const keys={compact:["maxWords","meanChars","repeatFraction"],absurd:["maxWords","meanChars","absurdError"],diligent:["maxWords","meanChars","diligentError"],balanced:["maxWords","meanChars","balanceError"]};
 const frontiers=Object.fromEntries(Object.entries(keys).map(([id,k])=>[id,paretoFrontier(rows,k).map(r=>r.id)]));
 return {bits,samples,seed,rows,frontiers};
}
