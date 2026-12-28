import test from 'node:test';
import assert from 'node:assert/strict';
import {compileOrderConstraints,describeOrder} from '../experiments/mnemonic/narrative-order-constraints.mjs';
import {prepareNarrativeOrder,auditNarrativeOrder} from '../experiments/mnemonic/narrative-order-review.mjs';
import {reviewDigest} from '../experiments/mnemonic/audit-reviewed-paraphrases.mjs';
const perms=xs=>xs.length?xs.flatMap((x,i)=>perms(xs.filter((_,j)=>i!==j)).map(p=>[x,...p])):[[]];
test('exact rank and unrank agree with brute force for every directed four-event pair state',()=>{
 const pairs=[];for(let a=0;a<4;a++)for(let b=a+1;b<4;b++)pairs.push([a,b]);
 const all=perms([0,1,2,3]);
 for(let k=0;k<3**pairs.length;k++){
  let code=k;const edges=[];
  for(const [a,b] of pairs){const digit=code%3;code=Math.floor(code/3);if(digit)edges.push(digit===1?[a,b]:[b,a]);}
  const expected=all.filter(p=>edges.every(([a,b])=>p.indexOf(a)<p.indexOf(b)));
  const c=compileOrderConstraints(4,edges);
  assert.equal(c.count,BigInt(expected.length));
  expected.forEach((p,i)=>{assert.equal(c.rank(p),BigInt(i));assert.deepEqual(c.unrank(BigInt(i)),p);});
  for(const p of all.filter(p=>!expected.some(x=>x.join()===p.join())))assert.equal(c.rank(p),null);
 }
});
test('no constraints, branch, chain and cycles have distinct meanings',()=>{
 assert.equal(compileOrderConstraints(3,[]).count,6n);
 assert.equal(compileOrderConstraints(3,[[0,1],[0,2]]).count,2n);
 assert.equal(compileOrderConstraints(3,[[0,1],[1,2]]).count,1n);
 assert.equal(describeOrder(3,[[0,1],[1,2]],[0,1,2]).orderConstraintScore,1);
 assert.equal(describeOrder(3,[[0,1],[1,2]],[2,1,0]).orderConstraintScore,0);
 assert.equal(describeOrder(3,[[0,1],[1,2],[2,0]],[0,1,2]).status,'cyclic');
 assert.equal(describeOrder(3,[],[0,1,2]).orderBitsLost,0);
 assert.throws(()=>compileOrderConstraints(17,[]));
 assert.throws(()=>compileOrderConstraints(3,[[0,1],[0,1]]));
 assert.throws(()=>compileOrderConstraints(3,[]).unrank(6n));
});
const bank={schema:'BFL-paraphrase-bank/1',sourceRun:51981473040,groups:Array.from({length:32},(_,i)=>({
 groupId:i.toString(16).padStart(24,'0'),split:i<8?'screen':'holdout',stories:['compact23','control24'].map(codec=>({codec,story:'Carlos opened gates. Snails escaped. Carlos cheered.'}))
}))};
test('blind packet, complete chain, missing and disagreeing votes, cycles, tampering',()=>{
 const {packet,privateIndex}=prepareNarrativeOrder(bank,'screen');
 assert.equal(packet.items.length,16);assert.equal(prepareNarrativeOrder(bank,'holdout').packet.items.length,48);
 assert.ok(!JSON.stringify(packet).includes('compact23'));
 assert.ok(!JSON.stringify(packet).includes('original'));
 const s=packet.items[0],r=privateIndex.records.find(r=>r.id===s.id);
 const ratings=s.pairs.map(p=>({pairId:p.id,label:r.original.indexOf(p.a.charCodeAt(0)-65)<r.original.indexOf(p.b.charCodeAt(0)-65)?'a_before_b':'b_before_a'}));
 const reviews=['one','two'].map(reviewerId=>({reviewerId,packetSha256:reviewDigest(packet),ratings:structuredClone(ratings)}));
 const audit=()=>auditNarrativeOrder(bank,'screen',packet,reviews);
 let a=audit();assert.equal(a.stories[0].linearExtensions,'1');assert.equal(a.stories[0].compatible,true);assert.equal(a.stories[0].reversedCompatible,false);
 assert.equal(a.stories[1].counts.missing,3);assert.equal(a.stories[1].linearExtensions,'6');
 reviews[1].ratings[0].label='either';a=audit();assert.equal(a.stories[0].counts.disagreement,1);
 reviews[1].ratings=[];assert.equal(audit().stories[0].counts.missing,3);
 reviews[1].reviewerId='one';assert.throws(audit);reviews[1].reviewerId='two';
 packet.items[0].clauses[0].text='Changed.';assert.throws(audit,/frozen split/);
});
test('duplicate surfaces are explicit exclusions',()=>{
 const changed=structuredClone(bank);changed.groups[0].stories[0].story='Snails escaped. Snails escaped.';
 const {packet,privateIndex}=prepareNarrativeOrder(changed,'screen');
 assert.equal(packet.items.length,15);assert.equal(privateIndex.excluded.length,1);
});
