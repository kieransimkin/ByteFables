// BFL/0 founding algorithms. All executable mapping/recursion is BFL AST.
// Public/synthetic research only; no seed is a released mnemonic format.
import { makeSeed } from './functional-seeds.mjs';
import { weightedDistinctCapacity } from './weighted-permutation.mjs';
import { weightedSubsetCapacity } from './weighted-subset.mjs';
import { fieldOrder } from './themed-order.mjs';
import { compileGenome, SIZES, EXPANDED_SCHEMA ,LARGE_SCHEMA,XL_SCHEMA} from './functional-genome.mjs';
import { denseAbsurdGraph } from './dense-absurd.mjs';
import { denseDiligentGraph } from './dense-diligent.mjs';
import { reviewedAbsurdGraph,reviewedDiligentGraph } from './reviewed-source.mjs';
const n=v=>({op:'nat',value:String(v)}),t=value=>({op:'text',value}),b=value=>({op:'bool',value}),v=name=>({op:'var',name});
const p=(name,...args)=>({op:'prim',name,args}),c=(name,...args)=>({op:'call',name,args});
const iff=(test,then,otherwise)=>({op:'if',test,then,else:otherwise});
const letIn=(name,value,body)=>({op:'let',name,value,body});
const none=item=>({op:'none',item}),some=value=>({op:'some',value});
const match=(value,name,success,failure)=>({op:'matchOption',value,name,some:success,none:failure});
const fn=(name,params,returns,body)=>({name,params:params.map(([name,type])=>({name,type})),returns,body});
const opt=t=>['option',t];
const list=t=>['list',t];
const bytes=value=>({op:'bytes',value});
const table=(key,rows,otherwise)=>[...rows].reverse().reduce((body,[k,val])=>iff(p('natEq',v(key),n(k)),val,body),otherwise);
const allowed=()=>fn('validSize',[['size','nat']],'bool',table('size',SIZES.map(s=>[s,b(true)]),b(false)));
const checksum=(checkBytes)=>fn('checksum',[['payload','bytes']],'bytes',p('bytesSlice',p('sha256',p('bytesConcat',p('asciiBytes',p('textConcat',t('BFL/0:'),p('genomeId'))),v('payload'))),n(0),n(checkBytes)));
const story=t('story');
function inverseOdd(a,m){
 let r=m,s=a,x=0n,y=1n;
 while(s){const q=r/s;[r,s]=[s,r-q*s];[x,y]=[y,x-q*y];}
 if(r!==1n)throw Error('Multiplier not invertible');
 return (x%m+m)%m;
}
// Resource-parametric construction builders use the same BFL program
// families as the original founders. Prior default ASTs remain identical.
function sourceBase(base,source){
 if(source===null)return base;
 if(!source||!['BFL/0',EXPANDED_SCHEMA,LARGE_SCHEMA,XL_SCHEMA].includes(source.schema)||!Array.isArray(source.resources?.sentences)||!Array.isArray(source.resources?.stories))throw Error('Invalid source resources');
 return {...base,schema:source.schema,resources:JSON.parse(JSON.stringify(source.resources))};
}
function validateSchedule(xs){
 if(!Array.isArray(xs)||xs.length!==SIZES.length||xs.some((x,i)=>!Number.isSafeInteger(x)||x<1||x>1024||i>0&&x<=xs[i-1]))throw Error('Invalid exact size schedule');
 return xs;
}
// Distinct size-specific exact word budgets; affine permutation of the frame
// interval (not encryption). Optional spread across the exact-length language.
export function makeFixedSeed({mode='absurd',filter='conditional',maxWords=9,checkBytes=4,multiplier=1,placement='suffix',spread=false,source=null,literalCapacity=false}={}){
 if(typeof literalCapacity!=='boolean'||(literalCapacity&&!spread))throw Error('Invalid literal capacity mode');
 if(![1,5,17,65537].includes(multiplier)||!['prefix','suffix'].includes(placement)||typeof spread!=='boolean')throw Error('Invalid fixed genes');
 const base=sourceBase(makeSeed({mode,filter,maxWords,checkBytes}),source),targets=SIZES.map(size=>1n<<BigInt(8*(size+checkBytes)));
 const schedule=compileGenome(base).exactSchedule('story',targets);
 return {...base,program:makeExactLengthProgram({wordSchedule:schedule.map(r=>r.words),checkBytes,multiplier,placement,spread,capacities:literalCapacity?schedule.map(r=>r.capacity.toString()):null})};
}
export function makeExactLengthProgram({wordSchedule,checkBytes=4,multiplier=1,placement='suffix',spread=false,capacities=null}={}){
 validateSchedule(wordSchedule);
 if(![1,2,3,4,8].includes(checkBytes)||![1,5,17,65537].includes(multiplier)||!['prefix','suffix'].includes(placement)||typeof spread!=='boolean')throw Error('Invalid fixed genes');
 const targets=SIZES.map(size=>1n<<BigInt(8*(size+checkBytes)));
 const rows=SIZES.map((size,i)=>({size,words:wordSchedule[i],target:targets[i],inv:inverseOdd(BigInt(multiplier),targets[i])}));
 const wordsFor=fn('wordsFor',[['size','nat']],'nat',table('size',rows.map(r=>[r.size,n(r.words)]),n(0)));
 const sizeFor=fn('sizeFor',[['words','nat']],'nat',table('words',rows.map(r=>[r.words,n(r.size)]),n(0)));
 const target=fn('target',[['size','nat']],'nat',table('size',rows.map(r=>[r.size,n(r.target)]),n(1)));
 const inv=fn('inverse',[['size','nat']],'nat',table('size',rows.map(r=>[r.size,n(r.inv)]),n(1)));
 if(capacities!==null&&(!spread||!Array.isArray(capacities)||capacities.length!==4||capacities.some((x,i)=>typeof x!=='string'||! /^[1-9][0-9]{0,2465}$/.test(x)||BigInt(x)<targets[i])))throw Error('Invalid literal capacity table');
 const capacityFor=capacities===null?null:fn('capacityFor',[['size','nat']],'nat',table('size',SIZES.map((size,i)=>[size,n(capacities[i])]),n(1)));
 const capacityExpr=()=>capacityFor?c('capacityFor',v('size')):p('storyExactCapacity',story,c('wordsFor',v('size')));
 const shift=multiplier===1?0:0x9e3779b9;
 const forward=p('mod',p('add',p('mul',v('x'),n(multiplier)),n(shift)),c('target',v('size')));
 const mapped=spread?p('div',p('mul',forward,capacityExpr()),c('target',v('size'))):forward;
 const inverseRank=spread?p('div',p('add',p('mul',v('r'),c('target',v('size'))),p('sub',capacityExpr(),n(1))),capacityExpr()):v('r');
 const unmap=letIn('y',inverseRank,iff(p('lt',v('y'),c('target',v('size'))),
  letIn('x',p('mod',p('mul',p('mod',p('sub',p('add',v('y'),c('target',v('size'))),n(shift)),c('target',v('size'))),c('inverse',v('size'))),c('target',v('size'))),
   iff(p('natEq',c('mapRank',v('size'),v('x')),v('r')),some(v('x')),none('nat'))),none('nat')));
 const frame=placement==='suffix'?p('bytesConcat',v('payload'),c('checksum',v('payload'))):p('bytesConcat',c('checksum',v('payload')),v('payload'));
 const enc=fn('encode',[['payload','bytes']],opt('text'),letIn('size',p('byteLength',v('payload')),iff(c('validSize',v('size')),
  p('storyExactUnrank',story,c('wordsFor',v('size')),c('mapRank',v('size'),p('bytesNat',frame))),none('text'))));
 const payload=placement==='suffix'?p('bytesSlice',v('frame'),n(0),v('size')):p('bytesSlice',v('frame'),n(checkBytes),v('size'));
 const check=placement==='suffix'?p('bytesSlice',v('frame'),v('size'),n(checkBytes)):p('bytesSlice',v('frame'),n(0),n(checkBytes));
 const recover=match(p('natBytes',v('x'),p('add',v('size'),n(checkBytes))),'frame',
  letIn('payload',payload,iff(p('bytesEq',check,c('checksum',v('payload'))),some(v('payload')),none('bytes'))),none('bytes'));
 const dec=fn('decode',[['sentence','text']],opt('bytes'),letIn('words',p('textWords',v('sentence')),letIn('size',c('sizeFor',v('words')),iff(c('validSize',v('size')),
  match(p('storyExactRank',story,v('words'),v('sentence')),'r',match(c('unmapRank',v('size'),v('r')),'x',recover,none('bytes')),none('bytes')),none('bytes')))));
 return {functions:[allowed(),checksum(checkBytes),wordsFor,sizeFor,target,inv,...(capacityFor?[capacityFor]:[]),
  fn('mapRank',[['size','nat'],['x','nat']],'nat',mapped),fn('unmapRank',[['size','nat'],['r','nat']],opt('nat'),unmap),enc,dec]};
}
// Streamable block family: one sentence per base-2^(8*k) digit. The framed
// byte sequence includes a size tag, checksum and uniquely zero-filled tail.
// Balanced recursion avoids a linear interpreter call stack on long payloads.
export function makeChunkSeed({mode='absurd',filter='conditional',blockBytes=4,checkBytes=4,placement='suffix'}={}){
 if(!['absurd','diligent','mixed'].includes(mode)||![3,4,5].includes(blockBytes)||![1,2,4,8].includes(checkBytes)||!['prefix','suffix'].includes(placement))throw Error('Invalid chunk genes');
 const base=makeSeed({mode,filter,checkBytes}),k=n(blockBytes),limit=n(1n<<BigInt(8*blockBytes));
 const edges=base.resources.sentences.map(s=>({grammar:s.id,to:1,maxWords:9}));
 base.resources.stories=[{id:'story',states:[{accept:false,edges},{accept:true,edges:[]}]}];
 // Probe exact finite one-sentence capacity before constructing the seed.
 compileGenome(base).storyBounds('story',BigInt(limit.value));
 const tagFor=fn('tagFor',[['size','nat']],'nat',table('size',SIZES.map((s,i)=>[s,n(i)]),n(255)));
 const sizeFor=fn('sizeFor',[['tag','nat']],'nat',table('tag',SIZES.map((s,i)=>[i,n(s)]),n(0)));
 const pad=fn('pad',[['x','bytes']],'bytes',iff(p('natEq',p('mod',p('byteLength',v('x')),k),n(0)),v('x'),c('pad',p('bytesConcat',v('x'),bytes('00')))));
 const split=p('mul',p('div',p('div',p('byteLength',v('x')),k),n(2)),k);
 const encodeBlocks=fn('encodeBlocks',[['x','bytes']],opt('text'),
  iff(p('natEq',p('byteLength',v('x')),k),p('storyUnrank',story,limit,p('bytesNat',v('x'))),
   iff(p('lt',p('byteLength',v('x')),k),none('text'),letIn('cut',split,
    match(c('encodeBlocks',p('bytesSlice',v('x'),n(0),v('cut'))),'left',
     match(c('encodeBlocks',p('bytesSlice',v('x'),v('cut'),p('sub',p('byteLength',v('x')),v('cut')))),'right',
      some(p('textConcat',p('textConcat',v('left'),t(' ')),v('right'))),none('text')),none('text'))))));
 const single={op:'matchList',value:v('xs'),empty:none('bytes'),head:'head',tail:'tail',nonempty:
  match(p('storyRank',story,limit,p('textConcat',v('head'),t('.'))),'digit',p('natBytes',v('digit'),k),none('bytes'))};
 const decodeBlocks=fn('decodeBlocks',[['xs',list('text')]],opt('bytes'),
  letIn('len',p('textListLength',v('xs')),iff(p('lt',v('len'),n(1)),none('bytes'),iff(p('natEq',v('len'),n(1)),single,
   letIn('cut',p('div',v('len'),n(2)),match(c('decodeBlocks',p('textListSlice',v('xs'),n(0),v('cut'))),'left',
    match(c('decodeBlocks',p('textListSlice',v('xs'),v('cut'),p('sub',v('len'),v('cut')))),'right',some(p('bytesConcat',v('left'),v('right'))),none('bytes')),none('bytes')))))));
 const middle=placement==='suffix'?p('bytesConcat',v('payload'),c('checksum',v('payload'))):p('bytesConcat',c('checksum',v('payload')),v('payload'));
 const enc=fn('encode',[['payload','bytes']],opt('text'),letIn('size',p('byteLength',v('payload')),iff(c('validSize',v('size')),
  match(p('natBytes',c('tagFor',v('size')),n(1)),'tag',c('encodeBlocks',c('pad',p('bytesConcat',v('tag'),middle))),none('text')),none('text'))));
 const payload=placement==='suffix'?p('bytesSlice',v('frame'),n(1),v('size')):p('bytesSlice',v('frame'),n(1+checkBytes),v('size'));
 const check=placement==='suffix'?p('bytesSlice',v('frame'),p('add',n(1),v('size')),n(checkBytes)):p('bytesSlice',v('frame'),n(1),n(checkBytes));
 const recovered=letIn('size',c('sizeFor',p('bytesNat',p('bytesSlice',v('frame'),n(0),n(1)))),
  iff(c('validSize',v('size')),letIn('payload',payload,
   iff(p('bytesEq',check,c('checksum',v('payload'))),
    match(c('encode',v('payload')),'canonical',iff(p('textEq',v('canonical'),v('sentence')),some(v('payload')),none('bytes')),none('bytes')),none('bytes'))),none('bytes')));
 const maxBlocks=Math.ceil((264+checkBytes+1)/blockBytes);
 const dec=fn('decode',[['sentence','text']],opt('bytes'),letIn('len',p('textLength',v('sentence')),
  iff(p('textEq',p('textSlice',v('sentence'),p('sub',v('len'),n(1)),n(1)),t('.')),
   letIn('xs',p('textSplit',p('textSlice',v('sentence'),n(0),p('sub',v('len'),n(1))),t('. ')),
    iff(p('lt',n(maxBlocks),p('textListLength',v('xs'))),none('bytes'),match(c('decodeBlocks',v('xs')),'frame',recovered,none('bytes')))),none('bytes'))));
 return {...base,program:{functions:[allowed(),checksum(checkBytes),tagFor,sizeFor,pad,encodeBlocks,decodeBlocks,enc,dec]}};
}

// Full-radix block family: use ALL sentences of an exact length, not just
// a power-of-two subset. Encode a frame as a fixed-width base-C integer.
// All arithmetic and balanced recursion are executable BFL AST.
export function makeRadixSeed({mode='absurd',filter='conditional',blockWords=4,checkBytes=4,placement='suffix',source=null}={}){
 if(!['absurd','diligent','mixed'].includes(mode)||!(source?[2,3,4,5,6]:[3,4,5,6]).includes(blockWords)||![1,2,4,8].includes(checkBytes)||!['prefix','suffix'].includes(placement))throw Error('Invalid radix genes');
 const base=sourceBase(makeSeed({mode,filter,checkBytes}),source);
 const edges=base.resources.sentences.map(s=>({grammar:s.id,to:1,maxWords:blockWords}));
 base.resources.stories=[{id:'story',states:[{accept:false,edges},{accept:true,edges:[]}]}];
 const capacity=compileGenome(base).exactBounds('story',BigInt(blockWords)).capacity;
 if(capacity<2n)throw Error('Insufficient exact sentence radix');
 let digits=0,power=1n;
 const schedule=SIZES.map(size=>{
  const target=1n<<BigInt(8*(size+checkBytes));
  do{digits++;power*=capacity;}while(power<target);
  if(digits*blockWords>1024)throw Error('Radix story word budget exceeded');
  return {size,digits};
 });
 return {...base,program:makeFullRadixProgram({blockWords,digitSchedule:schedule.map(r=>r.digits),checkBytes,placement})};
}
export function makeFullRadixProgram({blockWords,digitSchedule,checkBytes=4,placement='suffix'}={}){
 validateSchedule(digitSchedule);
 if(![2,3,4,5,6].includes(blockWords)||![1,2,4,8].includes(checkBytes)||!['prefix','suffix'].includes(placement)||digitSchedule.some(d=>d*blockWords>1024))throw Error('Invalid radix genes');
 const schedule=SIZES.map((size,i)=>({size,digits:digitSchedule[i]}));
 const width=fn('blockWords',[],'nat',n(blockWords));
 const radix=fn('radix',[],'nat',p('storyExactCapacity',story,c('blockWords')));
 const digitsFor=fn('digitsFor',[['size','nat']],'nat',table('size',schedule.map(r=>[r.size,n(r.digits)]),n(0)));
 const sizeFor=fn('sizeFor',[['digits','nat']],'nat',table('digits',schedule.map(r=>[r.digits,n(r.size)]),n(0)));
 const exponent=fn('power',[['base','nat'],['exponent','nat']],'nat',iff(p('natEq',v('exponent'),n(0)),n(1),
  letIn('half',c('power',v('base'),p('div',v('exponent'),n(2))),
   letIn('square',p('mul',v('half'),v('half')),iff(p('natEq',p('mod',v('exponent'),n(2)),n(0)),v('square'),p('mul',v('square'),v('base')))))));
 const encodeDigits=fn('encodeDigits',[['x','nat'],['digits','nat'],['base','nat']],opt('text'),
  iff(p('natEq',v('digits'),n(1)),p('storyExactUnrank',story,c('blockWords'),v('x')),
   iff(p('lt',v('digits'),n(1)),none('text'),
    letIn('leftCount',p('div',v('digits'),n(2)),
     letIn('rightCount',p('sub',v('digits'),v('leftCount')),
      letIn('factor',c('power',v('base'),v('rightCount')),
       match(c('encodeDigits',p('div',v('x'),v('factor')),v('leftCount'),v('base')),'left',
        match(c('encodeDigits',p('mod',v('x'),v('factor')),v('rightCount'),v('base')),'right',
         some(p('textConcat',p('textConcat',v('left'),t(' ')),v('right'))),none('text')),none('text'))))))));
 const single={op:'matchList',value:v('xs'),empty:none('nat'),head:'head',tail:'tail',nonempty:
  p('storyExactRank',story,c('blockWords'),p('textConcat',v('head'),t('.')))};
 const decodeDigits=fn('decodeDigits',[['xs',list('text')],['base','nat']],opt('nat'),
  letIn('len',p('textListLength',v('xs')),iff(p('lt',v('len'),n(1)),none('nat'),
   iff(p('natEq',v('len'),n(1)),single,
    letIn('leftCount',p('div',v('len'),n(2)),
     letIn('rightCount',p('sub',v('len'),v('leftCount')),
      match(c('decodeDigits',p('textListSlice',v('xs'),n(0),v('leftCount')),v('base')),'left',
       match(c('decodeDigits',p('textListSlice',v('xs'),v('leftCount'),v('rightCount')),v('base')),'right',
        some(p('add',p('mul',v('left'),c('power',v('base'),v('rightCount'))),v('right'))),none('nat')),none('nat'))))))));
 const frame=placement==='suffix'?p('bytesConcat',v('payload'),c('checksum',v('payload'))):p('bytesConcat',c('checksum',v('payload')),v('payload'));
 const enc=fn('encode',[['payload','bytes']],opt('text'),letIn('size',p('byteLength',v('payload')),
  iff(c('validSize',v('size')),letIn('base',c('radix'),
   iff(p('lt',n(1),v('base')),c('encodeDigits',p('bytesNat',frame),c('digitsFor',v('size')),v('base')),none('text'))),none('text'))));
 const payload=placement==='suffix'?p('bytesSlice',v('frame'),n(0),v('size')):p('bytesSlice',v('frame'),n(checkBytes),v('size'));
 const check=placement==='suffix'?p('bytesSlice',v('frame'),v('size'),n(checkBytes)):p('bytesSlice',v('frame'),n(0),n(checkBytes));
 const recovered=match(p('natBytes',v('integer'),p('add',v('size'),n(checkBytes))),'frame',
  letIn('payload',payload,iff(p('bytesEq',check,c('checksum',v('payload'))),
   match(c('encode',v('payload')),'canonical',iff(p('textEq',v('canonical'),v('sentence')),some(v('payload')),none('bytes')),none('bytes')),none('bytes'))),none('bytes'));
 const dec=fn('decode',[['sentence','text']],opt('bytes'),letIn('len',p('textLength',v('sentence')),
  iff(p('textEq',p('textSlice',v('sentence'),p('sub',v('len'),n(1)),n(1)),t('.')),
   letIn('xs',p('textSplit',p('textSlice',v('sentence'),n(0),p('sub',v('len'),n(1))),t('. ')),
    letIn('size',c('sizeFor',p('textListLength',v('xs'))),
     iff(c('validSize',v('size')),letIn('base',c('radix'),
      iff(p('lt',n(1),v('base')),match(c('decodeDigits',v('xs'),v('base')),'integer',recovered,none('bytes')),none('bytes'))),none('bytes')))),none('bytes'))));
 return {functions:[allowed(),checksum(checkBytes),width,radix,digitsFor,sizeFor,exponent,encodeDigits,decodeDigits,enc,dec]};
}


// Ordered distinct sentence blocks: sample a partial permutation of C sentence
// ranks, then rank/unrank each sentence. Every sentence in a story is unique.
export function makeDistinctSeed({mode='absurd',blockWords=4,placement='suffix',dense=false,source=null}={}){
 if(!['absurd','diligent','mixed'].includes(mode)||!(source?[2,3,4,5,6]:[3,4,5]).includes(blockWords)||!['prefix','suffix'].includes(placement)||typeof dense!=='boolean'||dense&&mode!=='absurd'||dense&&source!==null)throw Error('Invalid distinct genes');
 const checkBytes=4,base=sourceBase(makeSeed({mode,checkBytes}),source);
 if(dense)base.resources.sentences=[{id:'dense-absurd',graph:denseAbsurdGraph()}];
 const edges=base.resources.sentences.map(s=>({grammar:s.id,to:1,maxWords:blockWords}));
 base.resources.stories=[{id:'story',states:[{accept:false,edges},{accept:true,edges:[]}]}];
 const C=compileGenome(base).exactBounds('story',BigInt(blockWords)).capacity;
 let digits=0,capacity=1n;
 const schedule=SIZES.map(size=>{
  const T=1n<<BigInt((size+checkBytes)*8);
  do{
   if(digits*blockWords>=1024||BigInt(digits)>=C)throw Error('Distinct schedule exceeded');
   capacity*=C-BigInt(digits++);
  }while(capacity<T);
  if(digits*blockWords>1024)throw Error('Distinct word budget exceeded');
  return {size,digits};
 });
 return {...base,program:makeDistinctProgram({blockWords,digitSchedule:schedule.map(r=>r.digits),placement})};
}
export function makeDistinctProgram({blockWords,digitSchedule,placement='suffix'}={}){
 validateSchedule(digitSchedule);
 if(![2,3,4,5,6].includes(blockWords)||!['prefix','suffix'].includes(placement)||digitSchedule.some(d=>d*blockWords>1024))throw Error('Invalid distinct genes');
 const checkBytes=4,schedule=SIZES.map((size,i)=>({size,digits:digitSchedule[i]}));
 const width=fn('blockWords',[],'nat',n(blockWords));
 const radix=fn('radix',[],'nat',p('storyExactCapacity',story,c('blockWords')));
 const digitsFor=fn('digitsFor',[['size','nat']],'nat',table('size',schedule.map(r=>[r.size,n(r.digits)]),n(0)));
 const sizeFor=fn('sizeFor',[['digits','nat']],'nat',table('digits',schedule.map(r=>[r.digits,n(r.size)]),n(0)));
 const target=fn('target',[['size','nat']],'nat',p('pow2',p('mul',p('add',v('size'),n(checkBytes)),n(8))));
 const frame=placement==='suffix'?p('bytesConcat',v('payload'),c('checksum',v('payload'))):p('bytesConcat',c('checksum',v('payload')),v('payload'));
 // Balanced recursion avoids linear call depth. Exact sentence ranks are
 // produced by the combinatorial primitive, not a native whole codec.
 const one={op:'matchList',value:v('xs'),empty:none('text'),head:'head',tail:'tail',nonempty:p('storyExactUnrank',story,c('blockWords'),v('head'))};
 const splitRanks=fn('encodeRanks',[['xs',list('nat')]],opt('text'),letIn('len',p('natListLength',v('xs')),
  iff(p('lt',v('len'),n(1)),none('text'),iff(p('natEq',v('len'),n(1)),one,
   letIn('cut',p('div',v('len'),n(2)),
    match(c('encodeRanks',p('natListSlice',v('xs'),n(0),v('cut'))),'left',
     match(c('encodeRanks',p('natListSlice',v('xs'),v('cut'),p('sub',v('len'),v('cut')))),'right',
      some(p('textConcat',p('textConcat',v('left'),t(' ')),v('right'))),none('text')),none('text')))))));
 const single={op:'matchList',value:v('xs'),empty:none(list('nat')),head:'head',tail:'tail',nonempty:
  match(p('storyExactRank',story,c('blockWords'),p('textConcat',v('head'),t('.'))),'r',some({op:'cons',head:v('r'),tail:{op:'nil',item:'nat'}}),none(list('nat')))};
 const joinRanks=fn('decodeRanks',[['xs',list('text')]],opt(list('nat')),letIn('len',p('textListLength',v('xs')),
  iff(p('lt',v('len'),n(1)),none(list('nat')),iff(p('natEq',v('len'),n(1)),single,
   letIn('cut',p('div',v('len'),n(2)),
    match(c('decodeRanks',p('textListSlice',v('xs'),n(0),v('cut'))),'left',
     match(c('decodeRanks',p('textListSlice',v('xs'),v('cut'),p('sub',v('len'),v('cut')))),'right',
      some(p('natListConcat',v('left'),v('right'))),none(list('nat'))),none(list('nat'))))))));
 const encBody=letIn('size',p('byteLength',v('payload')),iff(c('validSize',v('size')),
  letIn('base',c('radix'),letIn('digits',c('digitsFor',v('size')),
   letIn('cap',p('permutationCapacity',v('base'),v('digits')),
    iff(p('lt',v('cap'),c('target',v('size'))),none('text'),
     match(p('permutationUnrank',v('base'),v('digits'),p('div',p('mul',p('bytesNat',frame),v('cap')),c('target',v('size')))),'ranks',
      c('encodeRanks',v('ranks')),none('text')))))),none('text')));
 const payload=placement==='suffix'?p('bytesSlice',v('frame'),n(0),v('size')):p('bytesSlice',v('frame'),n(checkBytes),v('size'));
 const check=placement==='suffix'?p('bytesSlice',v('frame'),v('size'),n(checkBytes)):p('bytesSlice',v('frame'),n(0),n(checkBytes));
 const recover=match(p('natBytes',v('integer'),p('add',v('size'),n(checkBytes))),'frame',
  letIn('payload',payload,iff(p('bytesEq',check,c('checksum',v('payload'))),
   match(c('encode',v('payload')),'canonical',iff(p('textEq',v('canonical'),v('sentence')),some(v('payload')),none('bytes')),none('bytes')),none('bytes'))),none('bytes'));
 const unmap=letIn('cap',p('permutationCapacity',v('base'),v('digits')),
  iff(p('lt',v('cap'),c('target',v('size'))),none('bytes'),
   letIn('integer',p('div',p('add',p('mul',v('rank'),c('target',v('size'))),p('sub',v('cap'),n(1))),v('cap')),
    iff(p('lt',v('integer'),c('target',v('size'))),recover,none('bytes')))));
 const decodeCore=letIn('digits',p('textListLength',v('xs')),letIn('size',c('sizeFor',v('digits')),
  iff(c('validSize',v('size')),letIn('base',c('radix'),
   match(c('decodeRanks',v('xs')),'ranks',match(p('permutationRank',v('base'),v('ranks')),'rank',unmap,none('bytes')),none('bytes'))),none('bytes'))));
 const decBody=letIn('len',p('textLength',v('sentence')),iff(p('textEq',p('textSlice',v('sentence'),p('sub',v('len'),n(1)),n(1)),t('.')),
  letIn('xs',p('textSplit',p('textSlice',v('sentence'),n(0),p('sub',v('len'),n(1))),t('. ')),decodeCore),none('bytes')));
 return {functions:[allowed(),checksum(checkBytes),width,radix,digitsFor,sizeFor,target,splitRanks,joinRanks,
  fn('encode',[['payload','bytes']],opt('text'),encBody),fn('decode',[['sentence','text']],opt('bytes'),decBody)]};
}
// Mixed-width distinct scenes. The new primitive operates only on integer
// sequences; framing, mapping, text assembly and recovery stay in BFL AST.
function mixedWidths(shortWords,longWords){
 if(!Number.isSafeInteger(shortWords)||!Number.isSafeInteger(longWords)||shortWords<2||longWords<=shortWords||longWords>6)throw Error('Invalid mixed scene widths');
}
export function makeMixedDistinctSeed({source,shortWords=4,longWords=5,multiplier=1,placement='prefix',checkBytes=4}={}){
 mixedWidths(shortWords,longWords);
 if(!source)throw Error('Mixed construction requires explicit frozen resources');
 const base=sourceBase(makeSeed(),source);
 const edges=base.resources.sentences.map(s=>({grammar:s.id,to:1,maxWords:longWords}));
 base.resources.stories=[{id:'story',states:[{accept:false,edges},{accept:true,edges:[]}]}];
 const probe=compileGenome(base),A=probe.exactBounds('story',BigInt(shortWords)).capacity,B=probe.exactBounds('story',BigInt(longWords)).capacity;
 const schedule=[];let words=0;
 for(const size of SIZES){
  const T=1n<<BigInt(8*(size+checkBytes));
  do{if(++words>1024)throw Error('No mixed distinct word schedule');}
  while(weightedDistinctCapacity(A,B,shortWords,longWords,words)<T);
  schedule.push(words);
 }
 return {...base,program:makeMixedDistinctProgram({wordSchedule:schedule,shortWords,longWords,multiplier,placement,checkBytes})};
}
export function makeMixedDistinctProgram({wordSchedule,shortWords=4,longWords=5,multiplier=1,placement='prefix',checkBytes=4}={}){
 validateSchedule(wordSchedule);mixedWidths(shortWords,longWords);
 if(![1,2,3,4].includes(checkBytes))throw Error('Invalid mixed checksum width');
 const program=makeExactLengthProgram({wordSchedule,checkBytes,multiplier,placement,spread:true});
 // Replace only the three exact-story rank primitives with the typed
 // wrappers below. Their signatures after the story ID are identical.
 const replacements={storyExactCapacity:'mixCapacity',storyExactRank:'mixRank',storyExactUnrank:'mixUnrank'};
 function rewrite(e){
  if(Array.isArray(e))return e.map(rewrite);
  if(!e||typeof e!=='object')return e;
  if(e.op==='prim'&&Object.hasOwn(replacements,e.name))return c(replacements[e.name],...e.args.slice(1).map(rewrite));
  return Object.fromEntries(Object.entries(e).map(([k,v])=>[k,rewrite(v)]));
 }
 const a=c('shortWords'),z=c('longWords'),A=c('radixShort'),B=c('radixLong');
 const args=[A,B,a,z,v('words')],natList=list('nat');
 const encodeOne=fn('encodeMixedOne',[['r','nat']],opt('text'),iff(p('lt',v('r'),A),
  p('storyExactUnrank',story,a,v('r')),p('storyExactUnrank',story,z,p('sub',v('r'),A))));
 const decodeOne=fn('decodeMixedOne',[['clause','text']],opt('nat'),
  letIn('width',p('textWords',v('clause')),letIn('canonical',p('textConcat',v('clause'),t('.')),
   iff(p('natEq',v('width'),a),p('storyExactRank',story,a,v('canonical')),
    iff(p('natEq',v('width'),z),match(p('storyExactRank',story,z,v('canonical')),'r',some(p('add',A,v('r'))),none('nat')),none('nat'))))));
 const encodeSingle={op:'matchList',value:v('xs'),empty:none('text'),head:'head',tail:'tail',nonempty:c('encodeMixedOne',v('head'))};
 const encodeRanks=fn('encodeMixedRanks',[['xs',natList]],opt('text'),
  letIn('len',p('natListLength',v('xs')),iff(p('lt',v('len'),n(1)),none('text'),
   iff(p('natEq',v('len'),n(1)),encodeSingle,
    letIn('cut',p('div',v('len'),n(2)),
     match(c('encodeMixedRanks',p('natListSlice',v('xs'),n(0),v('cut'))),'left',
      match(c('encodeMixedRanks',p('natListSlice',v('xs'),v('cut'),p('sub',v('len'),v('cut')))),'right',
       some(p('textConcat',p('textConcat',v('left'),t(' ')),v('right'))),none('text')),none('text')))))));
 const decodeSingle={op:'matchList',value:v('xs'),empty:none(natList),head:'head',tail:'tail',nonempty:
  match(c('decodeMixedOne',v('head')),'r',some({op:'cons',head:v('r'),tail:{op:'nil',item:'nat'}}),none(natList))};
 const decodeRanks=fn('decodeMixedRanks',[['xs',list('text')]],opt(natList),
  letIn('len',p('textListLength',v('xs')),iff(p('lt',v('len'),n(1)),none(natList),
   iff(p('natEq',v('len'),n(1)),decodeSingle,
    letIn('cut',p('div',v('len'),n(2)),
     match(c('decodeMixedRanks',p('textListSlice',v('xs'),n(0),v('cut'))),'left',
      match(c('decodeMixedRanks',p('textListSlice',v('xs'),v('cut'),p('sub',v('len'),v('cut')))),'right',
       some(p('natListConcat',v('left'),v('right'))),none(natList)),none(natList)))))));
 const rank=fn('mixRank',[['words','nat'],['sentence','text']],opt('nat'),
  letIn('len',p('textLength',v('sentence')),iff(p('textEq',p('textSlice',v('sentence'),p('sub',v('len'),n(1)),n(1)),t('.')),
   letIn('xs',p('textSplit',p('textSlice',v('sentence'),n(0),p('sub',v('len'),n(1))),t('. ')),
    iff(p('lt',v('words'),p('mul',a,p('textListLength',v('xs')))),none('nat'),
     match(c('decodeMixedRanks',v('xs')),'ranks',p('weightedPermutationRank',...args,v('ranks')),none('nat')))),none('nat'))));
 return {functions:[...rewrite(program).functions,
  fn('shortWords',[],'nat',n(shortWords)),fn('longWords',[],'nat',n(longWords)),
  fn('radixShort',[],'nat',p('storyExactCapacity',story,a)),fn('radixLong',[],'nat',p('storyExactCapacity',story,z)),
  encodeOne,decodeOne,encodeRanks,decodeRanks,
  fn('mixCapacity',[['words','nat']],'nat',p('weightedPermutationCapacity',...args)),
  fn('mixUnrank',[['words','nat'],['rank','nat']],opt('text'),
   match(p('weightedPermutationUnrank',...args,v('rank')),'ranks',c('encodeMixedRanks',v('ranks')),none('text'))),rank]};
}

// Select an unordered subset and present it in one canonical themed
// order. Losing arbitrary permutations costs capacity but makes adjacent
// subject categories predictable. The input ordering is frozen data.
export function makeThemedSubsetSeed({source,ordering,shortWords=4,longWords=5,multiplier=1,placement='suffix'}={}){
 mixedWidths(shortWords,longWords);
 if(!source)throw Error('Themed subset requires explicit frozen resources');
 const base=sourceBase(makeSeed(),source),edges=base.resources.sentences.map(s=>({grammar:s.id,to:1,maxWords:longWords}));
 base.resources.stories=[{id:'story',states:[{accept:false,edges},{accept:true,edges:[]}]}];
 const probe=compileGenome(base),A=probe.exactBounds('story',BigInt(shortWords)).capacity,B=probe.exactBounds('story',BigInt(longWords)).capacity;
 const schedule=[];let words=0;
 for(const size of SIZES){
  const T=1n<<BigInt(8*(size+4));
  do{if(++words>1024)throw Error('No themed subset word schedule');}while(weightedSubsetCapacity(A,B,shortWords,longWords,words)<T);
  schedule.push(words);
 }
 return {...base,program:makeThemedSubsetProgram({wordSchedule:schedule,shortWords,longWords,multiplier,placement,ordering})};
}
export function makeThemedSubsetProgram({wordSchedule,shortWords=4,longWords=5,multiplier=1,placement='suffix',ordering}={}){
 if(!ordering||Object.keys(ordering).length!==2||typeof ordering.selectors!=='string'||typeof ordering.keys!=='string')throw Error('Invalid ordering tables');
 fieldOrder(ordering.selectors,ordering.keys);
 const program=makeMixedDistinctProgram({wordSchedule,shortWords,longWords,multiplier,placement});
 const substitutions={weightedPermutationCapacity:'weightedSubsetCapacity',weightedPermutationRank:'weightedSubsetRank',weightedPermutationUnrank:'weightedSubsetUnrank'};
 function rewrite(x){
  if(Array.isArray(x))return x.map(rewrite);
  if(!x||typeof x!=='object')return x;
  if(x.op==='prim'&&Object.hasOwn(substitutions,x.name))return {...x,name:substitutions[x.name],args:x.args.map(rewrite)};
  return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,rewrite(v)]));
 }
 const functions=rewrite(program).functions.map(f=>f.name==='mixRank'?{...f,name:'rawMixRank'}:f.name==='mixUnrank'?{...f,name:'rawMixUnrank'}:f);
 const order=fn('orderThemed',[['text','text']],'text',
  letIn('len',p('textLength',v('text')),letIn('clauses',p('textSplit',p('textSlice',v('text'),n(0),p('sub',v('len'),n(1))),t('. ')),
   p('textConcat',p('textListJoin',p('textListFieldSort',v('clauses'),c('orderSelectors'),c('orderKeys')),t('. ')),t('.')))));
 // Decode only the canonical ordering, not any permutation of a set.
 // rawMixRank first verifies every clause and exact total cost.
 return {functions:[...functions,
  fn('orderSelectors',[],'text',t(ordering.selectors)),fn('orderKeys',[],'text',t(ordering.keys)),order,
  fn('mixUnrank',[['words','nat'],['rank','nat']],opt('text'),match(c('rawMixUnrank',v('words'),v('rank')),'text',some(c('orderThemed',v('text'))),none('text'))),
  fn('mixRank',[['words','nat'],['sentence','text']],opt('nat'),match(c('rawMixRank',v('words'),v('sentence')),'r',
   iff(p('textEq',c('orderThemed',v('sentence')),v('sentence')),some(v('r')),none('nat')),none('nat')))]};
}

export function makeDenseSeed({triplesOnly=false,mapping='spread'}={}){
 const g=makeSeed({mode:'absurd',mapping});
 g.resources={sentences:[{id:'dense-absurd',graph:denseAbsurdGraph({triplesOnly})}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'dense-absurd',to:0,maxWords:triplesOnly?3:5}]}]}]};
 return g;
}

export function makeDenseDiligentSeed({triplesOnly=false,mapping='spread'}={}){
 const g=makeSeed({mode:'diligent',mapping});
 g.resources={sentences:[{id:'dense-diligent',graph:denseDiligentGraph({triplesOnly})}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'dense-diligent',to:0,maxWords:triplesOnly?3:5}]}]}]};
 return g;
}

export function makeReviewedSourceSeed({mode='absurd',triplesOnly=false,mapping='spread'}={}){
 if(!['absurd','diligent'].includes(mode))throw Error('Invalid reviewed source style');
 const g=makeSeed({mode,mapping}),id='reviewed-'+mode,graph=mode==='absurd'?reviewedAbsurdGraph({triplesOnly}):reviewedDiligentGraph({triplesOnly});
 g.resources={sentences:[{id,graph}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:id,to:0,maxWords:triplesOnly?3:5}]}]}]};
 return g;
}

// Deterministic multi-sentence style schedule. A complete cycle is required.
export function makeCycleSeed({pattern=['absurd','absurd','diligent'],filter='conditional',maxWords=9,mapping='direct'}={}){
 if(!Array.isArray(pattern)||pattern.length<2||pattern.length>8||!pattern.includes('absurd')||!pattern.includes('diligent')||pattern.some(x=>!['absurd','diligent'].includes(x)))throw Error('Invalid style cycle');
 const g=makeSeed({mode:'mixed',filter,maxWords,mapping});
 g.resources.stories[0].states=pattern.map((grammar,i)=>({accept:i===0,edges:[{grammar,to:(i+1)%pattern.length,maxWords}]}));
 return g;
}
// Three image-bearing domains, with semantically constrained verb and target
// groups. These author-created seeds are illustrative, not human-qualified.
const domains=[
 {actors:'astronauts pilots sailors divers explorers climbers hikers riders hunters travellers wanderers',mods:'brave curious fearless weary lost lonely daring',verbs:'discovered spotted crossed followed reached explored tracked encountered',objects:'caves islands valleys mountains forests glaciers deserts reefs trails ruins waterfalls',objectMods:'hidden distant icy misty ancient silent glowing',manner:'quietly boldly cautiously eagerly'},
 {actors:'foxes wolves owls ravens eagles falcons otters leopards tigers jaguars bears',mods:'wild silver restless golden hungry graceful watchful',verbs:'stalked chased watched startled followed circled approached',objects:'rabbits mice hares ducks birds deer squirrels fish geese',objectMods:'swift timid tiny startled sleepy',manner:'silently swiftly patiently'},
 {actors:'storms waves winds clouds shadows flames lightning sparks comets meteors',mods:'dark fierce bright crimson restless violet silver',verbs:'illuminated engulfed battered shattered swept covered',objects:'towers cliffs mountains bridges rooftops forests valleys walls ships windows',objectMods:'ancient distant towering frozen golden',manner:'suddenly fiercely brightly'}
];
// Deterministic disjoint root groups; optional modifiers, adverbs. A separate
// alliteration projection only retains actor/object pairs sharing an initial.
export function imageryGraph(alliterate=false){
 const nodes={},split=s=>s.split(' '),seen=new Set();let i=0;
 const node=(accept=false)=>{const id='n'+i++;nodes[id]={accept,edges:[]};return id;};
 const edge=(a,words,to)=>{if(words.length)nodes[a].edges.push({words:[...new Set(words)],to});};
 const start=node(),end=node(true);
 for(const [di,d] of domains.entries()){
  const actors=split(d.actors).filter(w=>!seen.has(w));actors.forEach(w=>seen.add(w));
  const mods=split(d.mods).filter(w=>!seen.has(w));mods.forEach(w=>seen.add(w));
  const branches=alliterate?[...new Set(actors.map(w=>w[0]))].map(ch=>({actors:actors.filter(w=>w[0]===ch),objects:split(d.objects).filter(w=>w[0]===ch)})).filter(x=>x.objects.length):[{actors,objects:split(d.objects)}];
  if(!branches.length)continue;
  const pre=node();edge(start,mods,pre);
  for(const group of branches){
   const action=node(),obj=node(),after=node(),tail=node(true);
   edge(start,group.actors,action);edge(pre,group.actors,action);
   edge(action,split(d.verbs),obj);
   edge(obj,group.objects,tail);edge(obj,split(d.objectMods).filter(w=>!group.objects.includes(w)),after);
   edge(after,group.objects,tail);edge(tail,split(d.manner),end);
  }
 }
 return {start,nodes};
}
export function makeImagerySeed({alliterate=false,mapping='spread'}={}){
 const g=makeSeed({mapping});
 g.resources={sentences:[{id:'imagery',graph:imageryGraph(alliterate)}],stories:[{id:'story',states:[{accept:true,edges:[{grammar:'imagery',to:0,maxWords:7}]}]}]};
 return g;
}
// Explicit catalogue (not a Cartesian explosion). Different algorithms,
// grammar objectives, checksum placement and structural style schedules.
export function founderCatalogue(){
 const rows=[];
 const add=(id,family,mode,genes,build)=>rows.push({id,family,mode,genes,build});
 for(const mode of ['absurd','diligent','mixed','alternating']){
  add(mode+'-global-direct','global-band',mode,{mode,filter:'conditional',maxWords:9,mapping:'direct',checkBytes:4},()=>makeSeed({mode}));
  add(mode+'-global-spread','global-band',mode,{mode,filter:'conditional',maxWords:9,mapping:'spread',checkBytes:4},()=>makeSeed({mode,mapping:'spread'}));
  add(mode+'-fixed-affine','exact-length',mode,null,()=>makeFixedSeed({mode,multiplier:17,spread:true}));
  add(mode+'-fixed-clear','exact-length',mode,null,()=>makeFixedSeed({mode,filter:'clear',multiplier:5,placement:'prefix'}));
  add(mode+'-short-speech','exact-length',mode,null,()=>makeFixedSeed({mode,filter:'two-syllable',multiplier:1}));
 }
 for(const mode of ['absurd','diligent','mixed']){
  add(mode+'-chunk-three','chunked',mode,null,()=>makeChunkSeed({mode,blockBytes:3}));
  add(mode+'-chunk-four','chunked',mode,null,()=>makeChunkSeed({mode,blockBytes:4,placement:'prefix'}));
  add(mode+'-radix-four','full-radix',mode,null,()=>makeRadixSeed({mode,blockWords:4}));
  add(mode+'-radix-five','full-radix',mode,null,()=>makeRadixSeed({mode,blockWords:5,placement:'prefix'}));
  add(mode+'-distinct-four','distinct-blocks',mode,null,()=>makeDistinctSeed({mode,blockWords:4}));
  add(mode+'-distinct-five','distinct-blocks',mode,null,()=>makeDistinctSeed({mode,blockWords:5,placement:'prefix'}));
 }
 add('dense-absurd-triples','dense-grammar','absurd',null,()=>makeDenseSeed({triplesOnly:true}));
 add('dense-absurd-flexible','dense-grammar','absurd',null,()=>makeDenseSeed());
 add('dense-absurd-distinct','distinct-blocks','absurd',null,()=>makeDistinctSeed({dense:true,blockWords:3}));
 add('dense-diligent-triples','dense-grammar','diligent',null,()=>makeDenseDiligentSeed({triplesOnly:true}));
 add('dense-diligent-flexible','dense-grammar','diligent',null,()=>makeDenseDiligentSeed());
 add('reviewed-absurd-triples','source-reviewed','absurd',null,()=>makeReviewedSourceSeed({triplesOnly:true}));
 add('reviewed-absurd-flexible','source-reviewed','absurd',null,()=>makeReviewedSourceSeed());
 add('reviewed-diligent-flexible','source-reviewed','diligent',null,()=>makeReviewedSourceSeed({mode:'diligent'}));
 add('absurd-compact-three','global-band','absurd',{mode:'absurd',filter:'conditional',maxWords:3,mapping:'direct',checkBytes:4},()=>makeSeed({mode:'absurd',maxWords:3}));
 add('diligent-compact-four','global-band','diligent',{mode:'diligent',filter:'conditional',maxWords:4,mapping:'direct',checkBytes:4},()=>makeSeed({mode:'diligent',maxWords:4}));
 add('contrast-two-to-one','style-cycle','mixed',null,()=>makeCycleSeed({pattern:['absurd','absurd','diligent']}));
 add('diligence-two-to-one','style-cycle','mixed',null,()=>makeCycleSeed({pattern:['diligent','diligent','absurd']}));
 add('contrast-two-pairs','style-cycle','alternating',null,()=>makeCycleSeed({pattern:['absurd','absurd','diligent','diligent'],mapping:'spread'}));
 add('cinematic-imagery','imagery','mixed',null,()=>makeImagerySeed());
 add('alliterative-imagery','imagery','mixed',null,()=>makeImagerySeed({alliterate:true}));
 return rows;
}
