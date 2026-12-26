// Deterministic text ordering by a selected token and frozen key table.
// General ASCII list operation; no model, random choice or external lookup.
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function parseTable(text,kind){
 if(typeof text!=='string'||text.length>65536)throw new RangeError('Field ordering table too large');
 const map=new Map();let last=null;
 if(!text)return map;
 const lines=text.split('\n');if(lines.length>6000)throw new RangeError('Field ordering table too large');
 for(const line of lines){
  const [key,value,...rest]=line.split('\t');
  if(rest.length||!key||!value||(last!==null&&cmp(last,key)>=0))throw new RangeError('Invalid field ordering table');
  if(kind==='selector'){
   if(!/^[a-z]{1,64}( [a-z]{1,64})?$/.test(key)||!/^[012]$/.test(value))throw new RangeError('Invalid field selector');
   map.set(key,Number(value));
  }else{
   if(!/^[a-z]{1,64}$/.test(key)||!/^[a-z0-9-]{1,64}$/.test(value))throw new RangeError('Invalid field key');
   map.set(key,value);
  }
  last=key;
 }
 return map;
}
export function fieldOrder(selectors,keys){
 const positions=parseTable(selectors,'selector'),groups=parseTable(keys,'key');
 function fields(text){
  const tokens=text.toLowerCase().split(' '),index=positions.get(tokens.slice(0,2).join(' '))??positions.get(tokens[0])??0;
  const actor=tokens[index]??'',group=groups.get(actor)??'~';
  return {group,actor,known:group!=='~'};
 }
 function order(texts,spend=()=>{}){
  if(!Array.isArray(texts)||texts.length>1024||texts.some(s=>typeof s!=='string'||s.length>65536||!/^[\x00-\x7f]*$/.test(s)))throw new RangeError('Invalid field text list');
  // Charge a deterministic conservative comparison budget independent
  // of the runtime's chosen sorting algorithm.
  spend(1+selectors.length+keys.length+(texts.length+1)*texts.reduce((n,s)=>n+s.length+1,0));
  const rows=texts.map(text=>({text,...fields(text)}));
  rows.sort((a,b)=>cmp(a.group,b.group)||cmp(a.actor,b.actor)||cmp(a.text,b.text));
  return rows.map(r=>r.text);
 }
 return {fields,order};
}
const encode=m=>[...m].sort(([a],[b])=>cmp(a,b)).map(([k,v])=>k+'\t'+v).join('\n');
// Source-role evidence used only to build immutable ordering tables.
// Ambiguous actor membership is left unclassified, not guessed.
export function actorOrdering(profile){
 const selectors=new Map([['the',1]]),keys=new Map(),conflicts=new Set();
 for(const w of profile.modifiers??[]){selectors.set(w,1);selectors.set('the '+w,2);}
 for(const g of profile.groups??[]){
  for(const w of [...g.actors,...(g.singular?.actors??[])]){
   if(keys.has(w)&&keys.get(w)!==g.id)conflicts.add(w);else keys.set(w,g.id);
  }
 }
 for(const w of conflicts)keys.delete(w);
 if(!keys.size)throw Error('No declared actor keys');
 const out={selectors:encode(selectors),keys:encode(keys)};
 fieldOrder(out.selectors,out.keys);return out;
}
export function thematicDiagnostics(texts,ordering){
 const f=fieldOrder(ordering.selectors,ordering.keys).fields,rows=texts.map(f);
 let known=0,sameGroup=0,sameActor=0,knownEdges=0;
 for(let i=0;i<rows.length;i++){const x=rows[i];if(x.known)known++;if(i&&x.known&&rows[i-1].known){knownEdges++;if(x.group===rows[i-1].group)sameGroup++;if(x.actor===rows[i-1].actor)sameActor++;}}
 return {scenes:rows.length,known,adjacent:Math.max(0,rows.length-1),knownEdges,sameGroup,sameActor};
}
