import test from 'node:test';
import assert from 'node:assert/strict';
import {compactCaptions} from '../experiments/mnemonic/glimmerfable-compact-short-captions.mjs';
const heads=['bell','drum','tree','boat','cat','dog'];
const rows=new Map(['bright','blue','red','green','gold','silver'].map(w=>[w,[...heads]]));
const base={captionRows:rows,used:new Set(),cues:[],scores:new Map([['gold',900],['bell',900]])};
test('balanced rectangle reduces token occurrences while retaining exact membership',()=>{
 const q=compactCaptions({...base,required:12n,budget:7});
 assert.equal(q.feasible,true);assert.equal(q.tokens,7);assert.equal(q.capacity,12n);
 assert.ok(q.rows.has('gold'));
 for(const [w,ws] of q.rows){assert.ok(ws.includes('bell'));assert.ok(ws.every(x=>rows.get(w).includes(x)));}
});
test('exact minimum agrees with brute force on bounded rectangles',()=>{
 for(let n=1;n<=36;n++){
  let best=Infinity;
  for(let r=1;r<=6;r++)for(let h=1;h<=6;h++)if(r*h>=n)best=Math.min(best,r+h);
  const q=compactCaptions({...base,required:BigInt(n),budget:12});
  assert.equal(q.minimumTokens,best);
  const fail=compactCaptions({...base,required:BigInt(n),budget:best-1});
  assert.equal(fail.feasible,false);assert.equal(fail.minimumTokens,best);
 }
});
test('reserved roots and unequal suffixes cannot be combined',()=>{
 const q=compactCaptions({...base,used:new Set(['bright','blue']),cues:['gold','silver'],required:13n,budget:20});
 assert.equal(q.feasible,false);assert.equal(q.reason,'single-rectangle-capacity');
 const mixed=new Map([['red',['bell','drum']],['blue',['bell','tree']]]);
 assert.equal(compactCaptions({...base,captionRows:mixed,required:3n,budget:10}).feasible,false);
});
