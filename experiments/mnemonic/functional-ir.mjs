// BFL/0: pure, first-order, explicitly typed functional language.
// Candidate ASTs are data, never evaluated as JavaScript or shell code.
import { fallingFactorial, rankDistinct, unrankDistinct } from './distinct-permutation.mjs';
import {weightedDistinctCapacity,rankWeightedDistinct,unrankWeightedDistinct} from './weighted-permutation.mjs';
import {weightedSubsetCapacity,rankWeightedSubset,unrankWeightedSubset} from './weighted-subset.mjs';
import {fieldOrder} from './themed-order.mjs';
export class CandidateFault extends Error {
  constructor(code,message){super(message);this.name='CandidateFault';this.code=code;}
}
const fail=(code,message)=>{throw new CandidateFault(code,message);};
const atom=new Set(['nat','bool','text','bytes']);
const nameOK=s=>typeof s==='string'&&/^[a-z][a-zA-Z0-9_]{0,47}$/.test(s);
const ascii=s=>typeof s==='string'&&/^[\x00-\x7f]*$/.test(s);
const hex=s=>typeof s==='string'&&/^(?:[0-9a-f]{2})*$/.test(s);
export const DEFAULT_LIMITS=Object.freeze({fuel:2000000,depth:256,natBits:8192,textChars:65536,items:4096,nodes:12000});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const opt=t=>['option',t],list=t=>['list',t];
const pair=(a,b)=>['pair',a,b];
const none=()=>Object.freeze({tag:'none'});
const some=value=>Object.freeze({tag:'some',value});
function shape(x,keys){
  if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==keys.length||keys.some(k=>!Object.hasOwn(x,k)))fail('schema','Unexpected object fields: '+keys.join(','));
}
export function canonicalJSON(x,depth=0){
  if(depth>128)fail('schema','JSON nesting exceeds bound');
  if(x===null||typeof x==='boolean'||typeof x==='string')return JSON.stringify(x);
  if(typeof x==='number'&&Number.isSafeInteger(x))return JSON.stringify(x);
  if(Array.isArray(x))return '['+x.map(v=>canonicalJSON(v,depth+1)).join(',')+']';
  if(x&&typeof x==='object'){
    const keys=Object.keys(x).sort();
    if(keys.some(k=>['__proto__','prototype','constructor'].includes(k)))fail('schema','Forbidden JSON key');
    return '{'+keys.map(k=>JSON.stringify(k)+':'+canonicalJSON(x[k],depth+1)).join(',')+'}';
  }
  return fail('schema','Expected JSON data with integer numbers');
}
function type(t,depth=0){
  if(depth>16)fail('type','Type too deep');
  if(atom.has(t))return t;
  if(Array.isArray(t)&&((['list','option'].includes(t[0])&&t.length===2)||(t[0]==='pair'&&t.length===3)))return [t[0],...t.slice(1).map(v=>type(v,depth+1))];
  return fail('type','Unknown type');
}
function requireType(a,b){
  if(!same(a,b))fail('type','Expected '+JSON.stringify(b)+', received '+JSON.stringify(a));
}
const bits=n=>n===0n?0:n.toString(2).length;
function boundedNat(n,L){if(typeof n!=='bigint'||n<0n||bits(n)>L.natBits)fail('resource','Natural number out of range');return n;}
function boundedText(s,L){if(!ascii(s)||s.length>L.textChars)fail('resource','Text out of range');return s;}
function boundedBytes(s,L){if(!hex(s)||s.length/2>L.textChars)fail('resource','Byte sequence out of range');return s;}
function validateValue(v,t,L,depth=0){
  if(depth>L.depth)fail('resource','Value nesting exceeded');
  if(t==='nat')return boundedNat(v,L);
  if(t==='bool'){if(typeof v!=='boolean')fail('type','Expected boolean');return v;}
  if(t==='text')return boundedText(v,L);
  if(t==='bytes')return boundedBytes(v,L);
  if(t[0]==='list'){
    if(!Array.isArray(v)||v.length>L.items)fail('resource','List out of range');
    return Object.freeze(v.map(x=>validateValue(x,t[1],L,depth+1)));
  }
  if(t[0]==='pair'){
    if(!Array.isArray(v)||v.length!==2)fail('type','Expected pair');
    return Object.freeze([validateValue(v[0],t[1],L,depth+1),validateValue(v[1],t[2],L,depth+1)]);
  }
  if(t[0]==='option'){
    if(v?.tag==='none'){shape(v,['tag']);return none();}
    if(v?.tag==='some'){shape(v,['tag','value']);return some(validateValue(v.value,t[1],L,depth+1));}
  }
  return fail('type','Malformed value');
}
function normaliseLimits(overrides={}){
  const L={...DEFAULT_LIMITS,...overrides};
  for(const k of Object.keys(L))if(!Object.hasOwn(DEFAULT_LIMITS,k)||!Number.isSafeInteger(L[k])||L[k]<1||L[k]>DEFAULT_LIMITS[k])fail('resource','Invalid limit '+k);
  return L;
}
// Pure primitives: [argument types, result type]. Division/modulo by zero is
// a domain fault, not an implicit exception value. Bytes use canonical hex
// internally; text is ASCII. Story primitives are supplied by a trusted
// deterministic resource compiler, not by candidate code.
export const SIGNATURES=Object.freeze({
  add:[['nat','nat'],'nat'],sub:[['nat','nat'],'nat'],mul:[['nat','nat'],'nat'],
  div:[['nat','nat'],'nat'],mod:[['nat','nat'],'nat'],pow2:[['nat'],'nat'],
  lt:[['nat','nat'],'bool'],natEq:[['nat','nat'],'bool'],not:[['bool'],'bool'],
  textEq:[['text','text'],'bool'],textConcat:[['text','text'],'text'],textLength:[['text'],'nat'],
  textSlice:[['text','nat','nat'],'text'],natText:[['nat'],'text'],
  parseNat:[['text'],opt('nat')],asciiBytes:[['text'],'bytes'],bytesAscii:[['bytes'],opt('text')],
  bytesEq:[['bytes','bytes'],'bool'],bytesConcat:[['bytes','bytes'],'bytes'],
  byteLength:[['bytes'],'nat'],bytesSlice:[['bytes','nat','nat'],'bytes'],
  bytesNat:[['bytes'],'nat'],natBytes:[['nat','nat'],opt('bytes')],
  sha256:[['bytes'],'bytes'],genomeId:[[],'text'],
  storyCapacity:[['text','nat'],'nat'],storyRank:[['text','nat','text'],opt('nat')],
  storyUnrank:[['text','nat','nat'],opt('text')],
  storyExactCapacity:[['text','nat'],'nat'],storyExactRank:[['text','nat','text'],opt('nat')],
  storyExactUnrank:[['text','nat','nat'],opt('text')],
  textWords:[['text'],'nat'],textSplit:[['text','text'],list('text')],
  textListLength:[[list('text')],'nat'],textListSlice:[[list('text'),'nat','nat'],list('text')],
  natListLength:[[list('nat')],'nat'],natListSlice:[[list('nat'),'nat','nat'],list('nat')],
  natListConcat:[[list('nat'),list('nat')],list('nat')],
  permutationCapacity:[['nat','nat'],'nat'],permutationUnrank:[['nat','nat','nat'],opt(list('nat'))],
  permutationRank:[['nat',list('nat')],opt('nat')],
  weightedPermutationCapacity:[['nat','nat','nat','nat','nat'],'nat'],
  weightedPermutationRank:[['nat','nat','nat','nat','nat',list('nat')],opt('nat')],
  weightedPermutationUnrank:[['nat','nat','nat','nat','nat','nat'],opt(list('nat'))],
  weightedSubsetCapacity:[['nat','nat','nat','nat','nat'],'nat'],
  weightedSubsetRank:[['nat','nat','nat','nat','nat',list('nat')],opt('nat')],
  weightedSubsetUnrank:[['nat','nat','nat','nat','nat','nat'],opt(list('nat'))],
  textListFieldSort:[[list('text'),'text','text'],list('text')],
  textListJoin:[[list('text'),'text'],'text']
});
for(const [args,result] of Object.values(SIGNATURES)){Object.freeze(args);if(Array.isArray(result))Object.freeze(result);}
function index(n,max){return n>BigInt(max)?max:Number(n);}
function primValue(name,a,L,host,spend){
  const [x,y,z]=a;
  switch(name){
    case 'add':return x+y;case 'sub':return x<y?0n:x-y;case 'mul':return x*y;
    case 'div':if(y===0n)fail('domain','Division by zero');return x/y;
    case 'mod':if(y===0n)fail('domain','Modulo by zero');return x%y;
    case 'pow2':if(x>=BigInt(L.natBits))fail('resource','Exponent out of range');return 1n<<x;
    case 'lt':return x<y;case 'natEq':case 'textEq':case 'bytesEq':return x===y;
    case 'not':return !x;
    case 'textConcat':case 'bytesConcat':return x+y;
    case 'textLength':return BigInt(x.length);case 'byteLength':return BigInt(x.length/2);
    case 'textSlice':return x.slice(index(y,x.length),index(y+z,x.length));
    case 'bytesSlice':return x.slice(2*index(y,x.length/2),2*index(y+z,x.length/2));
    case 'natText':return x.toString(10);
    case 'parseNat':return /^(0|[1-9][0-9]*)$/.test(x)&&x.length<=Math.ceil(L.natBits/3)?some(boundedNat(BigInt(x),L)):none();
    case 'asciiBytes':return Array.from(x,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
    case 'bytesAscii':{
      let s='';for(let i=0;i<x.length;i+=2){const c=parseInt(x.slice(i,i+2),16);if(c>127)return none();s+=String.fromCharCode(c);}return some(s);
    }
    case 'bytesNat':return x?BigInt('0x'+x):0n;
    case 'natBytes':{
      if(y>BigInt(L.textChars))fail('resource','Byte width too large');
      const n=Number(y);if(bits(x)>n*8)return none();
      return some(n===0?'':x.toString(16).padStart(n*2,'0'));
    }
    case 'sha256':spend(1+x.length/2);return host.sha256(x);
    case 'genomeId':return host.id;
    case 'textWords':return BigInt(x.length?x.split(' ').length:0);
    case 'textSplit':{
      if(!y.length)fail('domain','Empty split delimiter');
      spend(1+x.length);const parts=x.split(y);
      if(parts.length>L.items)fail('resource','Split list too long');
      return Object.freeze(parts);
    }
    case 'textListLength':case 'natListLength':return BigInt(x.length);
    case 'textListSlice':case 'natListSlice':{spend(x.length);return Object.freeze(x.slice(index(y,x.length),index(y+z,x.length)));}
    case 'natListConcat':{spend(x.length+y.length);if(x.length+y.length>L.items)fail('resource','List length exceeded');return Object.freeze([...x,...y]);}
    case 'permutationCapacity':case 'permutationUnrank':case 'permutationRank':{
      const options={maxBits:L.natBits,maxItems:Math.min(1024,L.items),spend};
      try{
        if(name==='permutationRank'){const r=rankDistinct(x,y,options);return r===null?none():some(r);}
        if(y>BigInt(options.maxItems))fail('resource','Permutation length exceeded');
        if(name==='permutationCapacity')return fallingFactorial(x,Number(y),options);
        const r=unrankDistinct(x,Number(y),z,options);return r===null?none():some(Object.freeze(r));
      }catch(e){if(e instanceof RangeError)fail('resource',e.message);throw e;}
    }
    case 'weightedPermutationCapacity':case 'weightedPermutationRank':case 'weightedPermutationUnrank':{
      const [A,B,wa,wb,W,arg]=a;
      const options={maxBits:L.natBits,maxItems:Math.min(1024,L.items),spend};
      try{
        if(wa>6n||wb>6n||W>1024n)fail('domain','Invalid weighted permutation widths');
        const args=[A,B,Number(wa),Number(wb),Number(W)];
        if(name==='weightedPermutationCapacity')return weightedDistinctCapacity(...args,options);
        if(name==='weightedPermutationRank'){const r=rankWeightedDistinct(...args,arg,options);return r===null?none():some(r);}
        const r=unrankWeightedDistinct(...args,arg,options);return r===null?none():some(Object.freeze(r));
      }catch(e){if(e instanceof RangeError)fail('resource',e.message);throw e;}
    }
    case 'weightedSubsetCapacity':case 'weightedSubsetRank':case 'weightedSubsetUnrank':{
      const [A,B,wa,wb,W,arg]=a,options={maxBits:L.natBits,maxItems:Math.min(1024,L.items),spend};
      try{
        if(wa>6n||wb>6n||W>1024n)fail('domain','Invalid weighted subset widths');
        const args=[A,B,Number(wa),Number(wb),Number(W)];
        if(name==='weightedSubsetCapacity')return weightedSubsetCapacity(...args,options);
        if(name==='weightedSubsetRank'){const r=rankWeightedSubset(...args,arg,options);return r===null?none():some(r);}
        const r=unrankWeightedSubset(...args,arg,options);return r===null?none():some(Object.freeze(r));
      }catch(e){if(e instanceof RangeError)fail('resource',e.message);throw e;}
    }
    case 'textListFieldSort':{
      try{return Object.freeze(fieldOrder(y,z).order(x,spend));}
      catch(e){if(e instanceof RangeError)fail('resource',e.message);throw e;}
    }
    case 'textListJoin':{
      const length=x.reduce((n,s)=>n+s.length,0)+Math.max(0,x.length-1)*y.length;
      if(length>L.textChars)fail('resource','Joined text too long');spend(1+length);return x.join(y);
    }
    case 'storyCapacity':case 'storyRank':case 'storyUnrank':
    case 'storyExactCapacity':case 'storyExactRank':case 'storyExactUnrank':return host.story(name,a,spend);
    default:return fail('type','Unknown primitive '+name);
  }
}
export function compileProgram(program,host,overrides={}){
  const L=normaliseLimits(overrides);
  // Snapshot the AST. Candidate mutation cannot change a compiled program.
  const snapshot=JSON.parse(canonicalJSON(program));
  shape(snapshot,['functions']);
  if(!Array.isArray(snapshot.functions)||!snapshot.functions.length||snapshot.functions.length>128)fail('schema','Invalid function set');
  const funcs=new Map(),types=new Map(),scopes=new Map();
  for(const f of snapshot.functions){
    shape(f,['name','params','returns','body']);
    if(!nameOK(f.name)||funcs.has(f.name)||!Array.isArray(f.params)||f.params.length>16)fail('schema','Invalid function');
    const env=new Map();
    for(const p of f.params){
      shape(p,['name','type']);
      if(!nameOK(p.name)||env.has(p.name))fail('schema','Invalid parameter');
      env.set(p.name,type(p.type));
    }
    funcs.set(f.name,{...f,returns:type(f.returns),env});
  }
  let nodes=0;
  function infer(e,env,depth=0){
    if(++nodes>L.nodes||depth>L.depth)fail('resource','AST too large');
    if(!e||typeof e!=='object'||Array.isArray(e))fail('schema','Expected expression');
    const recur=(v,scope=env)=>infer(v,scope,depth+1);
    const scoped=(name,t)=>{
      if(!nameOK(name))fail('schema','Invalid binding name');
      const next=new Map(env);next.set(name,t);return next;
    };
    let t;
    switch(e.op){
      case 'nat':shape(e,['op','value']);if(typeof e.value!=='string'||!/^(0|[1-9][0-9]*)$/.test(e.value)||e.value.length>Math.ceil(L.natBits/3))fail('schema','Invalid natural literal');boundedNat(BigInt(e.value),L);t='nat';break;
      case 'bool':case 'text':case 'bytes':shape(e,['op','value']);t=e.op;validateValue(e.value,t,L);break;
      case 'var':shape(e,['op','name']);if(!env.has(e.name))fail('type','Unbound variable '+e.name);t=env.get(e.name);break;
      case 'let':shape(e,['op','name','value','body']);t=recur(e.body,scoped(e.name,recur(e.value)));break;
      case 'if':shape(e,['op','test','then','else']);requireType(recur(e.test),'bool');t=recur(e.then);requireType(recur(e.else),t);break;
      case 'call':case 'prim':{
        shape(e,['op','name','args']);
        const f=funcs.get(e.name),sig=e.op==='prim'&&Object.hasOwn(SIGNATURES,e.name)?SIGNATURES[e.name]:e.op==='call'&&f?[[...f.env.values()],f.returns]:null;
        if(!sig||!Array.isArray(e.args)||e.args.length!==sig[0].length)fail('type','Unknown function or arity '+e.name);
        e.args.forEach((a,i)=>requireType(recur(a),sig[0][i]));t=sig[1];break;
      }
      case 'nil':case 'none':shape(e,['op','item']);t=e.op==='nil'?list(type(e.item)):opt(type(e.item));break;
      case 'cons':{
        shape(e,['op','head','tail']);const h=recur(e.head);requireType(recur(e.tail),list(h));t=list(h);break;
      }
      case 'some':shape(e,['op','value']);t=opt(recur(e.value));break;
      case 'pair':shape(e,['op','first','second']);t=pair(recur(e.first),recur(e.second));break;
      case 'fst':case 'snd':{
        shape(e,['op','value']);const p=recur(e.value);if(!Array.isArray(p)||p[0]!=='pair')fail('type','Expected pair');t=p[e.op==='fst'?1:2];break;
      }
      case 'matchOption':{
        shape(e,['op','value','none','name','some']);const v=recur(e.value);if(!Array.isArray(v)||v[0]!=='option')fail('type','Expected option');
        t=recur(e.none);requireType(recur(e.some,scoped(e.name,v[1])),t);break;
      }
      case 'matchList':{
        shape(e,['op','value','empty','head','tail','nonempty']);const v=recur(e.value);
        if(!Array.isArray(v)||v[0]!=='list'||!nameOK(e.head)||!nameOK(e.tail)||e.head===e.tail)fail('type','Invalid list match');
        const scope=scoped(e.head,v[1]);scope.set(e.tail,v);
        t=recur(e.empty);requireType(recur(e.nonempty,scope),t);break;
      }
      default:return fail('schema','Unknown expression '+e.op);
    }
    types.set(e,t);scopes.set(e,[...env.entries()]);return t;
  }
  for(const f of funcs.values())requireType(infer(f.body,f.env),f.returns);
  function run(name,args){
    const f=funcs.get(name);
    if(!f||!Array.isArray(args)||args.length!==f.params.length)fail('type','Unknown entry or arity');
    let fuel=L.fuel,used=0;
    function spend(n=1){
      if(!Number.isSafeInteger(n)||n<0||n>fuel)fail('resource','Execution fuel exhausted');
      fuel-=n;used+=n;
    }
    function checked(v,t){
      // Internal values are immutable; shallow bounds suffice for constructors
      // and already-validated operands. No repeated full traversal of lists.
      if(t==='nat')return boundedNat(v,L);
      if(t==='text'){spend(1+v.length);return boundedText(v,L);}
      if(t==='bytes'){spend(1+v.length/2);return boundedBytes(v,L);}
      if(t[0]==='list'&&v.length>L.items)fail('resource','List length exceeded');
      return v;
    }
    function invoke(f,values,depth){
      const env=new Map(f.params.map((p,i)=>[p.name,values[i]]));
      return ev(f.body,env,depth+1);
    }
    function ev(e,env,depth){
      spend();if(depth>L.depth)fail('resource','Evaluation depth exceeded');
      const go=(x,scope=env)=>ev(x,scope,depth+1);
      const bind=(name,v)=>{const scope=new Map(env);scope.set(name,v);return scope;};
      let v;
      switch(e.op){
        case 'nat':v=BigInt(e.value);break;
        case 'bool':case 'text':case 'bytes':v=e.value;break;
        case 'var':v=env.get(e.name);break;
        case 'let':v=go(e.body,bind(e.name,go(e.value)));break;
        case 'if':v=go(go(e.test)?e.then:e.else);break;
        case 'call':v=invoke(funcs.get(e.name),e.args.map(a=>go(a)),depth);break;
        case 'prim':v=primValue(e.name,e.args.map(a=>go(a)),L,host,spend);break;
        case 'nil':v=Object.freeze([]);break;
        case 'cons':{const h=go(e.head),tail=go(e.tail);spend(tail.length);v=Object.freeze([h,...tail]);break;}
        case 'none':v=none();break;case 'some':v=some(go(e.value));break;
        case 'pair':v=Object.freeze([go(e.first),go(e.second)]);break;
        case 'fst':case 'snd':v=go(e.value)[e.op==='fst'?0:1];break;
        case 'matchOption':{const o=go(e.value);v=o.tag==='none'?go(e.none):go(e.some,bind(e.name,o.value));break;}
        case 'matchList':{
          const a=go(e.value);
          if(!a.length)v=go(e.empty);
          else{spend(a.length);const scope=bind(e.head,a[0]);scope.set(e.tail,Object.freeze(a.slice(1)));v=go(e.nonempty,scope);}break;
        }
      }
      return checked(v,types.get(e));
    }
    const values=args.map((v,i)=>validateValue(v,f.params[i].type,L));
    const value=validateValue(invoke(f,values,0),f.returns,L);
    return {value,fuelUsed:used};
  }
  // Export type and lexical-scope metadata, but never expose the compiled AST.
  const sites=[];
  function collect(x,path){
    if(!x||typeof x!=='object')return;
    if(types.has(x))sites.push({path,type:types.get(x),scope:scopes.get(x)});
    for(const [k,v] of Object.entries(x))collect(v,[...path,Array.isArray(x)?Number(k):k]);
  }
  collect(snapshot,[]);
  return Object.freeze({run,signatures:Object.freeze(Object.fromEntries([...funcs].map(([n,f])=>[n,JSON.stringify([[...f.env.values()],f.returns])]))),nodeCount:nodes,sites:()=>JSON.parse(JSON.stringify(sites))});
}
