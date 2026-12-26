// Size-local enumerative bands. No new decoder primitive and no model
// inference. The exact finite language still comes from the BFL story DFA.
import { SIZES,EXPANDED_SCHEMA } from './functional-genome.mjs';
import { makeSeed } from './functional-seeds.mjs';
const n=v=>({op:'nat',value:String(v)}),t=value=>({op:'text',value}),b=value=>({op:'bool',value}),v=name=>({op:'var',name});
const p=(name,...args)=>({op:'prim',name,args}),c=(name,...args)=>({op:'call',name,args});
const iff=(test,then,otherwise)=>({op:'if',test,then,else:otherwise});
const letIn=(name,value,body)=>({op:'let',name,value,body});
const none=item=>({op:'none',item}),some=value=>({op:'some',value});
const match=(value,name,success,failure)=>({op:'matchOption',value,name,some:success,none:failure});
const fn=(name,params,returns,body)=>({name,params:params.map(([name,type])=>({name,type})),returns,body});
const opt=t=>['option',t],story=t('story');
const table=(key,rows,otherwise)=>[...rows].reverse().reduce((body,[k,val])=>iff(p('natEq',v(key),n(k)),val,body),otherwise);
const min=(a,z)=>letIn('a',a,letIn('z',z,iff(p('lt',v('a'),v('z')),v('a'),v('z'))));
const natSize=[['size','nat']];
function inverseOdd(a,m){
 let r=m,s=a,x=0n,y=1n;
 while(s){const q=r/s;[r,s]=[s,r-q*s];[x,y]=[y,x-q*y];}
 if(r!==1n)throw Error('Multiplier is not invertible');
 return (x%m+m)%m;
}
export const BAND_VARIANTS=Object.freeze([
 Object.freeze({id:'local-spread',multiplier:1,placement:'suffix'}),
 Object.freeze({id:'local-affine',multiplier:65537,placement:'prefix'})
]);
export function makeBandProgram({checkBytes=4,multiplier=1,placement='suffix'}={}){
 if(![1,4].includes(checkBytes)||!BAND_VARIANTS.some(v=>v.multiplier===multiplier&&v.placement===placement))throw Error('Invalid size-local band variant');
 let total=0n;
 const rows=SIZES.map(size=>{const target=1n<<BigInt(8*(size+checkBytes));total+=target;return {size,target,required:total};});
 const size=v('size'),target=c('target',size),lo=c('lower',size),width=c('width',size),x=v('x'),r=v('rank');
 const upperRows=rows.map((row,i)=>{
  const prefix=p('storyCapacity',story,n(row.required));
  // Greedy backward clipping: allocate all available prefix slack that
  // does not consume any later payload size's required frame interval.
  return [row.size,i===rows.length-1?prefix:min(prefix,p('sub',c('upper',n(rows[i+1].size)),n(rows[i+1].target)))];
 });
 const shift=multiplier===1?0:0x9e3779b9;
 const permute=p('mod',p('add',p('mul',x,n(multiplier)),n(shift)),target);
 const unpermute=p('mod',p('mul',p('mod',p('sub',p('add',v('y'),target),n(shift)),target),c('inverse',size)),target);
 const map=p('add',lo,p('div',p('mul',c('permute',size,x),width),target));
 const unmap=iff(p('lt',r,lo),none('nat'),iff(p('lt',r,c('upper',size)),
  letIn('y',p('div',p('add',p('mul',p('sub',r,lo),target),p('sub',width,n(1))),width),
   iff(p('lt',v('y'),target),letIn('x',c('unpermute',size,v('y')),
    iff(p('natEq',c('mapRank',size,x),r),some(x),none('nat'))),none('nat'))),none('nat')));
 const checksum=fn('checksum',[['payload','bytes']],'bytes',p('bytesSlice',p('sha256',p('bytesConcat',p('asciiBytes',p('textConcat',t('BFL/0:'),p('genomeId'))),v('payload'))),n(0),n(checkBytes)));
 const frame=placement==='prefix'?p('bytesConcat',c('checksum',v('payload')),v('payload')):p('bytesConcat',v('payload'),c('checksum',v('payload')));
 const enc=fn('encode',[['payload','bytes']],opt('text'),letIn('size',p('byteLength',v('payload')),iff(c('validSize',size),
  p('storyUnrank',story,n(total),c('mapRank',size,p('bytesNat',frame))),none('text'))));
 const payload=placement==='prefix'?p('bytesSlice',v('frame'),n(checkBytes),size):p('bytesSlice',v('frame'),n(0),size);
 const check=placement==='prefix'?p('bytesSlice',v('frame'),n(0),n(checkBytes)):p('bytesSlice',v('frame'),size,n(checkBytes));
 const recover=match(p('natBytes',x,p('add',size,n(checkBytes))),'frame',letIn('payload',payload,
  iff(p('bytesEq',check,c('checksum',v('payload'))),some(v('payload')),none('bytes'))),none('bytes'));
 const decode=fn('decode',[['sentence','text']],opt('bytes'),match(p('storyRank',story,n(total),v('sentence')),'rank',
  letIn('size',c('sizeAt',r),iff(c('validSize',size),match(c('unmapRank',size,r),'x',recover,none('bytes')),none('bytes'))),none('bytes')));
 const sizeAt=[...rows].reverse().reduce((body,row)=>iff(p('lt',r,c('upper',n(row.size))),n(row.size),body),n(0));
 return {functions:[
  fn('validSize',natSize,'bool',table('size',rows.map(r=>[r.size,b(true)]),b(false))),
  checksum,fn('target',natSize,'nat',table('size',rows.map(r=>[r.size,n(r.target)]),n(1))),
  fn('upper',natSize,'nat',table('size',upperRows,n(0))),
  fn('lower',natSize,'nat',table('size',rows.map((r,i)=>[r.size,i?c('upper',n(rows[i-1].size)):n(0)]),n(0))),
  fn('width',natSize,'nat',p('sub',c('upper',size),lo)),
  fn('sizeAt',[['rank','nat']],'nat',sizeAt),
  fn('inverse',natSize,'nat',table('size',rows.map(r=>[r.size,n(inverseOdd(BigInt(multiplier),r.target))]),n(1))),
  fn('permute',[...natSize,['x','nat']],'nat',permute),
  fn('unpermute',[...natSize,['y','nat']],'nat',unpermute),
  fn('mapRank',[...natSize,['x','nat']],'nat',map),
  fn('unmapRank',[...natSize,['rank','nat']],opt('nat'),unmap),
  enc,decode]};
}
export function makeBandSeed(resources,options={}){
 if(options.expandedResources!==undefined&&typeof options.expandedResources!=='boolean')throw Error('Invalid expanded resource option');
 return {schema:options.expandedResources?EXPANDED_SCHEMA:'BFL/0',resources:JSON.parse(JSON.stringify(resources)),program:makeBandProgram(options)};
}
// Four fixed 32-bit checksum constructions available to the constructive
// search. Program switching never changes the candidate's language resources.
export function constructionVariants(){
 return [
  {id:'global-direct',family:'corpus-direct',program:makeSeed({mapping:'direct',checkBytes:4}).program},
  {id:'global-spread',family:'corpus-source',program:makeSeed({mapping:'spread',checkBytes:4}).program},
  ...BAND_VARIANTS.map(row=>({id:row.id,family:'corpus-'+row.id,program:makeBandProgram(row)}))
 ];
}
