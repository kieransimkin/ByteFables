// Native experimental suffix rank allocations. The original AST remains unchanged.
import assert from 'node:assert/strict';
import {canonicalJSON} from './functional-ir.mjs';
import {makeMixedDistinctProgram} from './functional-founders.mjs';
export const NATIVE_BLOCK_MODES=Object.freeze(['direct','payload-block-spread']);
const n=x=>({op:'nat',value:String(x)}),v=name=>({op:'var',name}),p=(name,...args)=>({op:'prim',name,args}),c=(name,...args)=>({op:'call',name,args});
const letIn=(name,value,body)=>({op:'let',name,value,body}),iff=(test,then,otherwise)=>({op:'if',test,then,else:otherwise}),some=value=>({op:'some',value}),none=()=>({op:'none',item:'nat'});
export function makePayloadBlockProgram({wordSchedule,shortWords,longWords,mode}){
 assert.ok(NATIVE_BLOCK_MODES.includes(mode));
 const base=makeMixedDistinctProgram({wordSchedule,shortWords,longWords,multiplier:1,placement:'suffix'});
 const q=n(1n<<32n),target=c('target',v('size')),capacity=c('mixCapacity',c('wordsFor',v('size')));
 const P=p('div',target,q),B=p('div',capacity,q),rank=v('r'),frame=v('x');
 const blockRank=letIn('payloadCount',P,letIn('blockCount',B,
  p('add',p('mul',p('div',p('mul',p('div',frame,q),v('blockCount')),v('payloadCount')),q),p('mod',frame,q))));
 // For an in-range rank in a full block, recover the largest payload
 // whose block start does not exceed that block. Reject unused blocks.
 const blockInverse=letIn('payloadCount',P,letIn('blockCount',B,letIn('block',p('div',rank,q),
  iff(p('lt',v('block'),v('blockCount')),
   letIn('payload',p('div',p('sub',p('mul',p('add',v('block'),n(1)),v('payloadCount')),n(1)),v('blockCount')),
    iff(p('lt',v('payload'),v('payloadCount')),
     letIn('x',p('add',p('mul',v('payload'),q),p('mod',rank,q)),
      iff(p('natEq',c('mapRank',v('size'),v('x')),rank),some(v('x')),none())),none())),none()))));
 const inverse=iff(p('lt',rank,capacity),mode==='direct'?iff(p('lt',rank,target),some(rank),none()):blockInverse,none());
 return {functions:base.functions.map(f=>f.name==='mapRank'?{...f,body:mode==='direct'?frame:blockRank}:f.name==='unmapRank'?{...f,body:inverse}:f)};
}
export function makePayloadBlockCandidate(reference,mode){
 const options={wordSchedule:[23,24,163,168],shortWords:2,longWords:3};
 assert.equal(canonicalJSON(reference.program),canonicalJSON(makeMixedDistinctProgram({...options,multiplier:1,placement:'suffix'})),'Expected original native suffix construction');
 return {...structuredClone(reference),program:makePayloadBlockProgram({...options,mode})};
}
