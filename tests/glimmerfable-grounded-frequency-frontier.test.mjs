import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {counts} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
import {capacityAt,selectFloor,filterResource,MODES} from '../experiments/mnemonic/glimmerfable-grounded-frequency-frontier.mjs';
const pair=(roots,words)=>({start:'r',nodes:{r:{accept:false,edges:[{words:roots,to:'s'}]},s:{accept:false,edges:[{words,to:'e'}]},e:{accept:true,edges:[]}}});
const full=pair(['one','two','three'],['four','five']);
const anchored=pair(['one','two'],['four','five']);
const early=pair(['one'],['four','five']);
const deferred=pair(['two','three'],['four','five']);
const graphs={global:anchored,unrestricted:full,'early-anchor':early,'defer-anchor':deferred};
const scores=new Map([['one',400],['two',300],['three',250],['four',400],['five',300]]);
test('complete and partial adaptive counts agree with independent weighted enumeration',()=>{
 for(const mode of MODES){
  function tail(n,s){
   if(n<0)return 0n;
   if(n===0)return s==='debt'?0n:1n;
   if(s==='split')return 2n*tail(n-1,'free')+4n*tail(n-1,'debt');
   if(s==='free'||s==='debt')return (s==='free'?6n:4n)*tail(n-1,mode==='one-per-two'?'split':'last');
   if(s==='last')return 6n*tail(n-1,'anchor');
   if(s==='anchor')return 4n*tail(n-1,'before');
   return 6n*tail(n-1,'split');
  }
  for(let w=0;w<=30;w++){
   const l=w%2?3:2;
   assert.equal(capacityAt([2n,3n],4n,6n,2n,4n,mode,w),w<l?0n:8n*[2n,3n][l-2]*tail((w-l)/2,mode==='one-per-two'?'split':'anchor'));
  }
 }
});
test('fixed-gate floor is maximal at both payload widths, including partial groups',()=>{
 const opening=[1n<<246n,1n<<254n],words=[16,17];
 for(const mode of MODES){
  const result=selectFloor(graphs,scores,opening,words,8,mode);
  const brute=[];
  for(let floor=0;floor<=901;floor++){
   const mass=Object.values(graphs).map(g=>{
    const r=compileCountedGrammar('pair',g).rows[0];
    let n=0n;for(let k=0n;k<r.capacity;k++)if(r.unrankWords(k).every(w=>(scores.get(w)??0)>=floor))n++;
    return n;
   });
   if(words.every((w,i)=>capacityAt(opening,...mass,mode,w)>=1n<<BigInt((32+i)*8+8)))brute.push(floor);
  }
  assert.equal(result.selected.floor,brute.at(-1));
  assert.ok(result.selected.floor>0);
  assert.equal(result.next.floor,result.selected.floor+1);
  assert.equal(result.next.feasible,false);
 }
});
test('pruning empty deferred branch also removes unreachable obligation state',()=>{
 const opening=pair(['ben'],['danced']);
 const e=(grammar,to)=>({grammar,to,maxWords:2});
 const resource={sentences:[{id:'opening',graph:opening},...Object.entries(graphs).map(([id,graph])=>({id,graph}))],stories:[{id:'story',states:[
  {accept:false,edges:[e('opening',1)]},{accept:true,edges:[e('early-anchor',2),e('defer-anchor',3)]},
  {accept:true,edges:[e('unrestricted',1)]},{accept:false,edges:[e('global',1)]}
 ]}]};
 const row={floor:400,A:1n,F:1n,H:1n,M:0n};
 const out=filterResource(resource,graphs,scores,row);
 assert.equal(out.stories[0].states.length,3);
 assert.ok(!out.sentences.some(s=>s.id==='defer-anchor'));
 assert.equal(proveSegmentation(wordMachine(out)).status,'unambiguous');
 assert.equal(counts(out,10)[6],1n);
});
