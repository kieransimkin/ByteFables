// Research-only selection: retain structural tradeoffs, not promotion.
export function castFrontiers(candidates){
 const groups={aliases:[],fullNames:[],crew:[]};
 for(const c of candidates){
  const sizes=c.certificate?.sizes,held=c.holdoutBySize;
  if(c.certificate?.status!=='construction-verified'||c.certificate.checksumBits!==32||c.validation?.status!=='tested'||!Array.isArray(sizes)||sizes.map(s=>s.size).join(',')!=='32,33,256,264'||sizes.some(s=>!Number.isSafeInteger(s.maxWords)||s.maxWords<1||held?.[s.size]?.stories!==48||!Number.isFinite(held[s.size].worstDuplicateClauseFraction)||held[s.size].worstDuplicateClauseFraction<0||held[s.size].worstDuplicateClauseFraction>1||held[s.size].maxWords>s.maxWords))throw Error('Unqualified cast candidate '+c.name);
  const group=c.name.startsWith('quirky-bass-ben-crew')?'crew':c.name.startsWith('quirky-carlos-snail')?(c.name.includes('full-names')?'fullNames':'aliases'):null;
  if(!group)throw Error('Unknown cast family '+c.name);
  groups[group].push({name:c.name,id:c.id,words:sizes.map(s=>s.maxWords),worstRepetition:sizes.map(s=>held[s.size].worstDuplicateClauseFraction)});
 }
 const dominates=(a,b)=>{
  const x=[...a.words,...a.worstRepetition],y=[...b.words,...b.worstRepetition];
  return x.every((v,i)=>v<=y[i])&&x.some((v,i)=>v<y[i]);
 };
 return Object.fromEntries(Object.entries(groups).map(([name,rows])=>{
  if(!rows.length)throw Error('Empty cast family '+name);
  const frontier=rows.filter(a=>!rows.some(b=>dominates(b,a))).sort((a,b)=>a.words[0]-b.words[0]||a.name.localeCompare(b.name));
  const bestBySize=Object.fromEntries([32,33,256,264].map((size,i)=>{
   const words=Math.min(...rows.map(r=>r.words[i]));
   return [size,{words,candidates:rows.filter(r=>r.words[i]===words).map(r=>r.name).sort()}];
  }));
  return [name,{frontier,bestBySize}];
 }));
}
