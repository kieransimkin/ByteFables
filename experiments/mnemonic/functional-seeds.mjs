// Seed programs are executable BFL syntax, not opaque whole-codec primitives.
// Mapping/framing/checksum logic is expressed in the language itself.
import { graphDefinition } from './conditional-profiles.mjs';
import { pronunciationGraph } from './phonetic.mjs';
import { SIZES } from './functional-genome.mjs';
export const MODES=Object.freeze(['absurd','diligent','mixed','alternating']);
export const FILTERS=Object.freeze(['conditional','clear','two-syllable']);
export const MAPPINGS=Object.freeze(['direct','reverse','spread','reverse-spread']);
const n=v=>({op:'nat',value:String(v)}),t=value=>({op:'text',value}),b=value=>({op:'bool',value}),v=name=>({op:'var',name});
const p=(name,...args)=>({op:'prim',name,args}),c=(name,...args)=>({op:'call',name,args});
const iff=(test,then,otherwise)=>({op:'if',test,then,else:otherwise});
const letIn=(name,value,body)=>({op:'let',name,value,body});
const none=item=>({op:'none',item}),some=value=>({op:'some',value});
const match=(value,name,success,failure)=>({op:'matchOption',value,name,some:success,none:failure});
const fn=(name,params,returns,body)=>({name,params:params.map(([name,type])=>({name,type})),returns,body});
const opt=t=>['option',t];
export function makeSeed({mode='absurd',filter='conditional',maxWords=9,mapping='direct',checkBytes=4}={}){
 if(!MODES.includes(mode)||!FILTERS.includes(filter)||!MAPPINGS.includes(mapping)||!Number.isSafeInteger(maxWords)||maxWords<3||maxWords>9||![1,2,3,4,8].includes(checkBytes))throw Error('Invalid seed genes');
 const styles=mode==='absurd'||mode==='diligent'?[mode]:['absurd','diligent'];
 const sentences=styles.map(s=>({id:s,graph:filter==='conditional'?graphDefinition(s+'-conditional-en-gb'):pronunciationGraph(s,filter)}));
 const edge=(grammar,to)=>({grammar,to,maxWords});
 const states=mode==='alternating'?[
  {accept:false,edges:[edge('absurd',1),edge('diligent',3)]},
  {accept:false,edges:[edge('diligent',2)]},{accept:true,edges:[edge('absurd',1)]},
  {accept:false,edges:[edge('absurd',4)]},{accept:true,edges:[edge('diligent',3)]}
 ]:[{accept:true,edges:styles.map(s=>edge(s,0))}];
 let offset=0n;const bands=SIZES.map(size=>{const target=1n<<BigInt((size+checkBytes)*8),row={size,offset,target,end:offset+target};offset+=target;return row;});
 const limit=offset,resource=t('story');
 let allowed=b(false),off=n(0),sizeAt=n(0);
 for(const row of [...bands].reverse()){
  allowed=iff(p('natEq',v('size'),n(row.size)),b(true),allowed);
  off=iff(p('natEq',v('size'),n(row.size)),n(row.offset),off);
  sizeAt=iff(p('lt',v('rank'),n(row.end)),n(row.size),sizeAt);
 }
 const checksum=fn('checksum',[['payload','bytes']],'bytes',p('bytesSlice',
  p('sha256',p('bytesConcat',p('asciiBytes',p('textConcat',t('BFL/0:'),p('genomeId'))),v('payload'))),n(0),n(checkBytes)));
 const forward=mapping.startsWith('reverse')?p('sub',n(limit-1n),v('x')):v('x');
 const spread=mapping.endsWith('spread');
 const mapped=spread?p('div',p('mul',forward,p('storyCapacity',resource,n(limit))),n(limit)):forward;
 const invExpr=spread?p('div',p('add',p('mul',v('rank'),n(limit)),p('sub',p('storyCapacity',resource,n(limit)),n(1))),p('storyCapacity',resource,n(limit))):v('rank');
 const unmapped=mapping.startsWith('reverse')?p('sub',n(limit-1n),v('y')):v('y');
 const inverse=letIn('y',invExpr,iff(p('lt',v('y'),n(limit)),letIn('x',unmapped,iff(p('natEq',c('mapRank',v('x')),v('rank')),some(v('x')),none('nat'))),none('nat')));
 const encode=fn('encode',[['payload','bytes']],opt('text'),letIn('size',p('byteLength',v('payload')),
  iff(c('validSize',v('size')),p('storyUnrank',resource,n(limit),c('mapRank',p('add',c('offset',v('size')),p('bytesNat',p('bytesConcat',v('payload'),c('checksum',v('payload'))))))),none('text'))));
 const recover=letIn('size',c('sizeAt',v('rank')),
  iff(c('validSize',v('size')),
   match(p('natBytes',p('sub',v('rank'),c('offset',v('size'))),p('add',v('size'),n(checkBytes))),'frame',
    letIn('payload',p('bytesSlice',v('frame'),n(0),v('size')),
     iff(p('bytesEq',p('bytesSlice',v('frame'),v('size'),n(checkBytes)),c('checksum',v('payload'))),some(v('payload')),none('bytes'))),none('bytes')),none('bytes')));
 const decode=fn('decode',[['sentence','text']],opt('bytes'),
  match(p('storyRank',resource,n(limit),v('sentence')),'surfaceRank',match(c('unmapRank',v('surfaceRank')),'rank',recover,none('bytes')),none('bytes')));
 return {schema:'BFL/0',resources:{sentences,stories:[{id:'story',states}]},program:{functions:[
  fn('validSize',[['size','nat']],'bool',allowed),fn('offset',[['size','nat']],'nat',off),
  fn('sizeAt',[['rank','nat']],'nat',sizeAt),checksum,
  fn('mapRank',[['x','nat']],'nat',mapped),fn('unmapRank',[['rank','nat']],opt('nat'),inverse),encode,decode
 ]}};
}
