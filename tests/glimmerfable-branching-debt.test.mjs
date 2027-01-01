import test from 'node:test';
import assert from 'node:assert/strict';
import {debtCounts,inspectDebt,targetGate} from '../experiments/mnemonic/glimmerfable-branching-debt.mjs';
import {counts,traceFor} from '../experiments/mnemonic/glimmerfable-bass-ben-stories.mjs';
import {wordMachine,proveSegmentation} from '../experiments/mnemonic/stateful-segmentation-proof.mjs';
test('debt recurrence agrees with exhaustive accepted paths and deduplicates width patterns',()=>{
 const clear=[[2,2n],[3,1n]],settle=[[2,3n],[3,1n]],borrow=3n,max=12;
 const expected=Array(max+1).fill(0n),patterns=Array.from({length:max+1},()=>new Set());
 function visit(w,owed,mass,widths){
  if(w>max)return;
  if(!owed){expected[w]+=mass;patterns[w].add(widths.join('-'));}
  for(const [l,n] of owed?settle:clear)visit(w+l,false,mass*n,[...widths,l]);
  if(!owed)visit(w+2,true,mass*borrow,[...widths,2]);
 }
 visit(2,false,1n,[2]);visit(3,false,2n,[3]);
 const result=debtCounts([1n,2n],clear,borrow,settle,max);
 assert.deepEqual(result.total,expected);
 assert.deepEqual(result.patterns,patterns.map(p=>BigInt(p.size)));
});
test('repayment audit rejects unpaid or consecutive ungrounded fragments',()=>{
 const gate={clear:['a','event'],borrow:['b'],settle:['a','event']},anchors=new Set(['bell','ben']);
 assert.deepEqual(inspectDebt(['opening','b','event','a'],[['velvet','drum'],['ben','danced'],['silver','bell']],anchors,gate),{borrowed:1,repaid:1,ungrounded:1});
 assert.throws(()=>inspectDebt(['opening','b'],[['velvet','drum']],anchors,gate));
 assert.throws(()=>inspectDebt(['opening','b','b'],[['velvet','drum'],['velvet','drum']],anchors,gate));
 assert.throws(()=>inspectDebt(['opening','a'],[['silver','drum']],anchors,gate));
});
test('compiled two-state story refuses unfinished debt without punctuation ambiguity',()=>{
 const chain=ws=>({start:'0',nodes:Object.fromEntries(Array.from({length:ws.length+1},(_,i)=>[String(i),{accept:i===ws.length,edges:i===ws.length?[]:[{words:[ws[i]],to:String(i+1)}]}]))});
 const sentences=[['opening',['carlos','jumped']],['a',['silver','bell']],['b',['velvet','drum']],['event',['ben','found','bell']]].map(([id,ws])=>({id,graph:chain(ws)}));
 const edge=(grammar,to,maxWords=2)=>({grammar,to,maxWords});
 const resource={sentences,stories:[{id:'story',states:[{accept:false,edges:[edge('opening',1)]},{accept:true,edges:[edge('a',1),edge('b',2),edge('event',1,3)]},{accept:false,edges:[edge('a',1),edge('event',1,3)]}]}]};
 const result=debtCounts([1n,0n],[[2,1n],[3,1n]],1n,[[2,1n],[3,1n]],32);
 assert.deepEqual(counts(resource,32),result.total);
 assert.equal(proveSegmentation(wordMachine(resource)).status,'unambiguous');
 const trace=traceFor(resource);
 assert.ok(trace('Carlos jumped. Velvet drum. Ben found bell.'));
 assert.equal(trace('Carlos jumped. Velvet drum.'),null);
 assert.equal(trace('Carlos jumped. Velvet drum. Velvet drum.'),null);
});

test('target selection compares exact 21/22 capacities and never worsens the weaker normalized target',()=>{
 const rows=[{word:'bell',full:8n,anchor:8n},{word:'drum',full:20n,anchor:2n},{word:'velvet',full:30n,anchor:0n}];
 const opening=[7n,11n],special=[[3,5n],[5,9n]],baseline=new Set(['bell','drum']);
 const chosen=targetGate(opening,rows,special,baseline);
 const objective=(early)=>{
  const H=rows.reduce((n,r)=>n+(early.has(r.word)?r.anchor:0n),0n);
  const M=rows.reduce((n,r)=>n+(!early.has(r.word)?r.full:0n),0n);
  const A=rows.reduce((n,r)=>n+r.anchor,0n);
  const total=debtCounts(opening,[...special,...(H?[[2,H]]:[])],M,[...special,[2,A]],22).total;
  const x=total[21]*(1n<<280n),y=total[22]*(1n<<272n);
  return [x<y?x:y,x+y,total[21],total[22]];
 };
 const actual=objective(chosen.early);
 assert.equal(String(actual[2]),chosen.receipt.selected.capacity21);
 assert.equal(String(actual[3]),chosen.receipt.selected.capacity22);
 for(const e of [baseline,new Set(),new Set(['bell']),new Set(['bell','drum']),new Set(rows.map(r=>r.word))]){
  const q=objective(e);
  assert.ok(actual[0]>q[0]||actual[0]===q[0]&&actual[1]>=q[1]);
 }
 assert.deepEqual(targetGate(opening,[...rows].reverse(),special,baseline),chosen);
});
test('zero debt is a valid optimum and threshold evaluation is bounded',()=>{
 const rows=[{word:'bell',full:10n,anchor:10n}];
 const q=targetGate([1n,1n],rows,[[3,1n]],new Set());
 assert.equal(q.receipt.selected.borrowMass,'0');
 assert.deepEqual([...q.early],['bell']);
 const many=Array.from({length:100},(_,i)=>({word:'r'+i,full:100n,anchor:BigInt(i)}));
 assert.equal(targetGate([1n,1n],many,[[3,1n]],new Set(),{maxThresholds:8}).receipt.thresholdsEvaluated,8);
});
