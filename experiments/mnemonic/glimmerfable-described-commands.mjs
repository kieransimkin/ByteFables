// Exact natural-language join: command verb + adjective + plural object.
// Both verb/object and adjective/object must belong to screened source languages.
import assert from 'node:assert/strict';
export const COMMAND_LIMITS=Object.freeze({nodes:1024,edges:256,work:20000000,tokens:2000000});
export function vocabularyBound(vocabulary,bits=16,entropy=256,target=21){
 assert.ok(Number.isSafeInteger(vocabulary)&&vocabulary>=0&&Number.isInteger(bits)&&bits>=0&&Number.isInteger(entropy)&&entropy>0&&Number.isInteger(target)&&target>0);
 const V=BigInt(vocabulary),capacity=V**BigInt(target),need=1n<<BigInt(entropy+bits);
 const minWords=n=>{if(V<=1n)return null;let w=0,p=1n;while(p<n){p*=V;w++;}return w;};
 return {vocabulary,target,entropy,bits,capacity:String(capacity),required:String(need),targetNotRuledOut:capacity>=need,minimumConstructionWords:minWords(need),minimumPayloadWords:minWords(1n<<BigInt(entropy))};
}
export function describedCommands(commands,descriptions,anchors,syllables,cap,blocked=new Set(),limits=COMMAND_LIMITS){
 assert.ok(Number.isInteger(cap)&&cap>=3&&cap<=8);
 assert.ok(commands.languages instanceof Map&&descriptions.languages instanceof Map);
 const parsed=new Map(),ids=new Map(),intern=new Map(),nodes={e:{accept:true,edges:[]}},BUDGET=Symbol('command-budget');
 let work=0,tokens=0,mass=0n;
 function tick(n){work+=n;if(work>limits.work)throw BUDGET;}
 function decode(s){if(!parsed.has(s)){const a=JSON.parse(s);assert.ok(Array.isArray(a)&&a.length&&new Set(a).size===a.length);parsed.set(s,a);ids.set(s,ids.size);}return parsed.get(s);}
 function groups(projection,deny){
  const groups=new Map();
  for(const [w,row] of projection.languages){
   if(deny.has(w))continue;
   const n=syllables.get(w);assert.ok(Number.isInteger(n)&&n>=1&&n<=3);
   const heads=decode(row.full),k=JSON.stringify([ids.get(row.full),n,anchors.has(w)]);
   if(!groups.has(k))groups.set(k,{heads,n,hit:anchors.has(w),words:[]});
   groups.get(k).words.push(w);
  }
  return [...groups.values()];
 }
 function add(edges){
  if(edges.length>limits.edges)throw BUDGET;
  const key=JSON.stringify(edges);if(intern.has(key))return intern.get(key);
  if(Object.keys(nodes).length>=limits.nodes-1)throw BUDGET;
  for(const e of edges){if(e.words.length>65536)throw BUDGET;tokens+=e.words.length;}
  if(tokens>limits.tokens)throw BUDGET;
  const id='n'+intern.size;intern.set(key,id);nodes[id]={accept:false,edges};return id;
 }
 try{
  const verbs=groups(commands,blocked),adjs=groups(descriptions,new Set()),roots=new Map();
  for(const v of verbs){
   const validHeads=new Set(v.heads),middle=new Map();tick(v.heads.length);
   for(const a of adjs){
    tick(a.heads.length);
    const heads=a.heads.filter(w=>validHeads.has(w)&&Number.isInteger(syllables.get(w))&&v.n+a.n+syllables.get(w)<=cap&&(v.hit||a.hit||anchors.has(w))).sort();
    if(!heads.length)continue;
    mass+=BigInt(v.words.length)*BigInt(a.words.length)*BigInt(heads.length);
    const to=add([{words:heads,to:'e'}]);
    if(!middle.has(to))middle.set(to,[]);middle.get(to).push(...a.words);
   }
   if(!middle.size)continue;
   const to=add([...middle].sort((a,b)=>a[0]<b[0]?-1:1).map(([to,words])=>({to,words:words.sort()})));
   if(!roots.has(to))roots.set(to,[]);roots.get(to).push(...v.words);
  }
  if(!mass)return {graph:null,reason:'no-described-commands',mass:'0',work};
  const edges=[...roots].sort((a,b)=>a[0]<b[0]?-1:1).map(([to,words])=>({to,words:words.sort()}));
  tokens+=edges.reduce((n,e)=>n+e.words.length,0);
  if(edges.length>limits.edges||edges.some(e=>e.words.length>65536)||tokens>limits.tokens)throw BUDGET;
  nodes.r={accept:false,edges};
  return {graph:{start:'r',nodes},reason:null,mass:String(mass),work,tokens,roots:edges.reduce((n,e)=>n+e.words.length,0)};
 }catch(e){if(e===BUDGET)return {graph:null,reason:'described-command-resource-budget',work};throw e;}
}
