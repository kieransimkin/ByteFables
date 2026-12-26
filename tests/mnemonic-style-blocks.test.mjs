import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCountedGrammar} from '../experiments/mnemonic/counted-grammar.mjs';
import {pathBlocks,sampleBlock,pruneBlocks,lengthCounts,remainingCounts,boundsFromCounts,maxFeasiblePrefix,orderBlocks} from '../experiments/mnemonic/style-blocks.mjs';
const graph={start:'root',nodes:{
 root:{accept:false,edges:[{words:['red','blue'],to:'a'},{words:['cats'],to:'b'}]},
 a:{accept:false,edges:[{words:['cats','dogs'],to:'b'},{words:['lamps'],to:'end'}]},
 b:{accept:true,edges:[{words:['sing','dance','glow'],to:'end'}]},
 end:{accept:true,edges:[]}
}};
function texts(g){if(!g)return [];const out=[];for(const r of compileCountedGrammar('test',g).rows)for(let i=0n;i<r.capacity;i++){const ws=r.unrankWords(i);assert.equal(r.rankWords(ws),i);out.push(ws.join(' '));}return out.sort();}
function member(g,b,s){
 const ws=s.split(' ');if(ws.length!==b.words)return false;
 let id=g.start;
 for(let i=0;i<ws.length;i++){
  const e=g.nodes[id].edges[b.path[i]],j=e.words.indexOf(ws[i]);if(j<0||i===ws.length-1&&(j<b.start||j>=b.end))return false;id=e.to;
 }
 return true;
}
test('rectangular blocks partition exact accepted strings and samples are reproducible',()=>{
 const all=texts(graph),bs=pathBlocks(graph,{minSlice:1});
 assert.equal(bs.reduce((n,b)=>n+BigInt(b.capacity),0n),BigInt(all.length));
 for(const s of all)assert.equal(bs.filter(b=>member(graph,b,s)).length,1);
 for(const b of bs){const samples=sampleBlock(graph,b,'fixture',6);assert.deepEqual(samples,sampleBlock(graph,b,'fixture',6));
  assert.equal(new Set(samples).size,samples.length);for(const s of samples)assert.ok(member(graph,b,s.toLowerCase().slice(0,-1)));}
});
test('remove accepted prefix slices without removing longer strings sharing that prefix',()=>{
 const bs=pathBlocks(graph,{lengths:[2],minSlice:1}),a=bs.find(b=>b.path[0]===0&&b.path[1]===0&&b.start===0);
 const old=JSON.stringify(graph),out=pruneBlocks(graph,[a]);
 assert.deepEqual(texts(out),texts(graph).filter(s=>!member(graph,a,s)));
 assert.ok(texts(out).includes('red cats sing'));assert.ok(!texts(out).includes('red cats'));
 assert.equal(JSON.stringify(graph),old);
});
test('mixed-depth pruning agrees with explicit set subtraction across many subsets',()=>{
 const bs=pathBlocks(graph,{minSlice:1}),all=texts(graph);
 for(let k=0;k<40;k++){
  const remove=bs.filter((_,i)=>((i*17+k*13)%7)<k%5);
  assert.deepEqual(texts(pruneBlocks(graph,remove)),all.filter(s=>!remove.some(b=>member(graph,b,s))));
 }
 assert.equal(pruneBlocks(graph,bs),null);
 assert.throws(()=>pruneBlocks(graph,[bs[0],bs[0]]),/Duplicate/);
});
test('full-frame bounds and deletion cap are exact; context ties are deterministic',()=>{
 const counts=new Map([[2,1n<<24n]]),b={id:'b0',words:2,capacity:'1000000'},c={id:'b1',words:2,capacity:'1000000'};
 assert.equal(boundsFromCounts(counts)[0].maxWords,24);
 assert.equal(maxFeasiblePrefix(counts,[b,c],24),0);
 assert.equal(remainingCounts(counts,[b]).get(2),(1n<<24n)-1000000n);
 const rows=[{id:'b0',surface:.7,context:-4},{id:'b1',surface:.1,context:2}];
 assert.deepEqual(orderBlocks([b,c],rows,'surface','x').map(r=>r.id),['b1','b0']);
 assert.deepEqual(orderBlocks([b,c],rows,'context','x').map(r=>r.id),['b0','b1']);
 assert.throws(()=>orderBlocks([b,c],rows.slice(0,1),'surface','x'),/mismatch/);
});
