import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
const html=readFileSync(new URL('../experiments/mnemonic/codec-review.html',import.meta.url),'utf8');
const source=html.split('// BEGIN PURE LOGIC')[1].split('// END PURE LOGIC')[0];
const logic=runInNewContext(source+'\n({validatePacket,restore,progress,samePresentation});');
const rubric=JSON.parse(readFileSync(new URL('../docs/research-paper/syntaxfable-codec-review-rubric-v1.json',import.meta.url)));
const fixture=()=>({schema:'BFL-codec-review-packet/1',rubric:structuredClone(rubric),items:[1,2].map(i=>({itemId:String(i).repeat(64),text:'Synthetic story '+i+'.',ratings:{grammar:null,coherence:null,absurdity:null,clarity:null}}))});
test('blank original and partial response roundtrip, including uncertain',()=>{
 const p=fixture(),r=structuredClone(p);
 r.items[0].ratings={grammar:5,coherence:4,absurdity:3,clarity:'uncertain'};
 r.items[1].ratings.grammar=2;
 assert.deepEqual(JSON.parse(JSON.stringify(logic.restore(p,r))),r);
 assert.deepEqual(JSON.parse(JSON.stringify(logic.progress(r))),{complete:1,entered:5,uncertain:1,total:2});
 assert.throws(()=>logic.validatePacket(r,true),/Invalid rating/);
});
test('tampered text, item order, rubric and ID cannot be resumed',()=>{
 for(const mutate of [r=>r.items[0].text='Changed',r=>r.items.reverse(),r=>r.rubric.note='Changed',r=>r.items[0].itemId='a'.repeat(64)]){
  const p=fixture(),r=structuredClone(p);mutate(r);assert.throws(()=>logic.restore(p,r),/exact packet/);
 }
});
test('reject invalid scale, values, duplicate stories and extra metadata',()=>{
 for(const mutate of [r=>r.items[0].ratings.grammar=true,r=>r.items[0].ratings.grammar=6,r=>r.items[0].ratings.grammar='3',r=>r.items[0].ratings.grammar=3.5,r=>r.items[1].text=r.items[0].text,r=>r.items[0].genomeId='private',r=>r.rubric.scale.last=7]){
  const p=fixture();mutate(p);assert.throws(()=>logic.validatePacket(p));
 }
});
test('canonical rubric order is immaterial, text and order are exact',()=>{
 const p=fixture(),r=structuredClone(p);
 r.rubric=Object.fromEntries(Object.entries(r.rubric).reverse());
 assert.equal(logic.samePresentation(p,r),true);
 r.items[0].text+=' ';assert.equal(logic.samePresentation(p,r),false);
});
test('standalone offline page declares restrictive network policy and uses text nodes',()=>{
 assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);
 assert.match(html,/\$\("story"\)\.textContent=row\.text/);
 assert.doesNotMatch(html,/\.innerHTML\s*=|fetch\s*\(|XMLHttpRequest|localStorage|sessionStorage|<script\s+src=/);
});
