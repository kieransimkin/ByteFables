// Offline character n-gram Naive Bayes baseline for public lexical labels.
// Never used by mnemonic encoding/decoding; predictions are review proposals.
// Missing labels in seed data are not assumed to be negative annotations.
export function family(word){
  // Approximate morphological grouping for evaluation, not a lemmatiser.
  if(word.length>4&&word.endsWith("ies"))return word.slice(0,-3)+"y";
  if(word.length>4&&word.endsWith("ing"))return word.slice(0,-3);
  if(word.length>4&&word.endsWith("ied"))return word.slice(0,-3)+"y";
  if(word.length>3&&word.endsWith("ed"))return word.slice(0,-2);
  if(word.length>3&&word.endsWith("es")&&/(ches|shes|sses|xes|zes)$/.test(word))return word.slice(0,-2);
  if(word.length>3&&word.endsWith("s")&&!/(ss|us|is)$/.test(word))return word.slice(0,-1);
  return word;
}

export function stableFold(word){
  let h=2166136261;
  for(const c of family(word))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
  return h%5;
}

export function features(word){
  const s="^"+word+"$",out=new Set();
  for(let n=2;n<=4;n++)for(let i=0;i+n<=s.length;i++)out.add(s.slice(i,i+n));
  return [...out].sort();
}

export function fitClassifier(rows){
  const roles=new Map();
  const unique=new Set();
  for(const row of rows){
    if(typeof row.role!=="string"||! /^[a-z]+$/.test(row.role)||typeof row.word!=="string"||! /^[a-z]+$/.test(row.word)||!Array.isArray(row.tags)||!row.tags.length||row.tags.some(t=>typeof t!=="string"||! /^[a-z0-9:-]+$/.test(t)))throw Error("Invalid labelled seed");
    const key=row.role+":"+row.word;
    if(unique.has(key))throw Error("Duplicate labelled seed "+key);unique.add(key);
    if(!roles.has(row.role))roles.set(row.role,{vocab:new Set(),labels:new Map(),memberships:0});
    const role=roles.get(row.role),fs=features(row.word);
    for(const f of fs)role.vocab.add(f);
    for(const tag of new Set(row.tags)){
      if(!role.labels.has(tag))role.labels.set(tag,{documents:0,total:0,counts:new Map()});
      const l=role.labels.get(tag);l.documents++;role.memberships++;
      for(const f of fs){l.total++;l.counts.set(f,(l.counts.get(f)??0)+1);}
    }
  }
  return {roles};
}

export function predictLabels(model,role,word,limit=3){
  if(typeof word!=="string"||! /^[a-z]+$/.test(word)||!Number.isSafeInteger(limit)||limit<1)throw Error("Invalid prediction");
  const r=model.roles.get(role);if(!r)return [];
  const fs=features(word).filter(f=>r.vocab.has(f)),V=r.vocab.size;
  const scores=[];
  for(const [tag,l] of r.labels){
    let score=Math.log(l.documents/r.memberships);
    for(const f of fs)score+=Math.log((1+(l.counts.get(f)??0))/(l.total+V));
    scores.push({tag,score,support:l.documents});
  }
  // Relative scores only, not calibrated probabilities or acceptance decisions.
  scores.sort((a,b)=>b.score-a.score||(a.tag<b.tag?-1:a.tag>b.tag?1:0));
  return scores.slice(0,limit);
}

export function evaluateClassifier(rows){
  const stats=new Map();
  for(let fold=0;fold<5;fold++){
    const train=rows.filter(r=>stableFold(r.word)!==fold),test=rows.filter(r=>stableFold(r.word)===fold),model=fitClassifier(train);
    for(const row of test){
      if(!stats.has(row.role))stats.set(row.role,{role:row.role,n:0,top1:0,top3:0,priorTop1:0,unseenTagRows:0});
      const s=stats.get(row.role),role=model.roles.get(row.role);
      s.n++;if(!role||row.tags.every(t=>!role.labels.has(t)))s.unseenTagRows++;
      const pred=predictLabels(model,row.role,row.word,3);
      if(pred[0]&&row.tags.includes(pred[0].tag))s.top1++;
      if(pred.some(p=>row.tags.includes(p.tag)))s.top3++;
      const prior=role?[...role.labels].sort((a,b)=>b[1].documents-a[1].documents||(a[0]<b[0]?-1:a[0]>b[0]?1:0))[0]?.[0]:null;
      if(row.tags.includes(prior))s.priorTop1++;
    }
  }
  return [...stats.values()].sort((a,b)=>a.role<b.role?-1:a.role>b.role?1:0);
}

export function proposeEntries(rows,role,words,model=fitClassifier(rows)){
  const exact=new Set(rows.map(r=>r.role+":"+r.word)),families=new Map();
  for(const r of rows){const key=r.role+":"+family(r.word);if(!families.has(key))families.set(key,[]);families.get(key).push(r.word);}
  return words.map((word,index)=>{
    if(exact.has(role+":"+word))return {index,word,role,status:"seed"};
    return {index,word,role,status:"needs-review",familySeedMatches:families.get(role+":"+family(word))??[],suggestions:predictLabels(model,role,word)};
  });
}
