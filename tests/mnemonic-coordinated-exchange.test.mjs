import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBatch,fixtures,SEEDS,summarize} from '../experiments/mnemonic/coordinated-exchange.mjs';
import {createHash} from 'node:crypto';
const ref={resources:{sentences:[{graph:{nodes:{a:{edges:[{words:['a','b','c'],to:'z'}]},b:{edges:[{words:['d','e','c'],to:'z'}]}}}}]},program:{}};
const edit=(node,rank,before,after)=>({sentence:0,node,index:0,rank,before,after});
test('batch preserves original and swaps distinct positions',()=>{
 const e=[edit('a',0,'a','d'),edit('b',0,'d','a'),edit('a',1,'b','e'),edit('b',1,'e','b')],g=buildBatch(ref,e);
 assert.deepEqual(g.resources.sentences[0].graph.nodes.a.edges[0].words,['d','e','c']);
 assert.deepEqual(ref.resources.sentences[0].graph.nodes.a.edges[0].words,['a','b','c']);
 assert.throws(()=>buildBatch(ref,[e[0],e[0]]));assert.throws(()=>buildBatch(ref,[edit('a',0,'a','c')]));
});
test('fixtures unique by seed and split',()=>{const h=x=>createHash('sha256').update(x).digest('hex'),xs=SEEDS.flatMap(s=>['gate','assessment'].flatMap(p=>fixtures(s,p,8,h)));assert.equal(new Set(xs).size,xs.length);});
test('unavailable arms remain explicitly missing',()=>{const s=summarize([{strength:64,status:'unavailable'}]);assert.equal(s[64].available,0);assert.equal(s[64].byArm.random.byWidth[32],null);});
