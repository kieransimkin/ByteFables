import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PANELS,WIDTHS,N,fixtures,collect,summarize} from '../experiments/mnemonic/exposure-coherence-transfer.mjs';
const widths=v=>Object.fromEntries(WIDTHS.map(w=>[w,{coherenceDelta:v}]));
const slot=(index,id,v)=>({index,id,status:'qualified',development:{byWidth:widths(v)}});
test('all qualified slots, including unselected; duplicate identity counted once',()=>{
 const locks=[{seed:1,choices:{exposure:1,'anchor-retain':-1},pool:[slot(0,'a',.1),slot(1,'a',.1),slot(2,'b',-.1),{index:3,status:'rejected'}]}];
 const rows=collect(locks);assert.deepEqual(rows.map(r=>r.slots),[[0,1],[2]]);assert.deepEqual(rows.map(r=>r.selected),[true,false]);
 locks[0].pool[1].development.byWidth=widths(.2);assert.throws(()=>collect(locks));
});
test('fresh panels are unique and width ordered',()=>{
 const h=x=>createHash('sha256').update(x).digest('hex'),xs=PANELS.flatMap(p=>fixtures(p,h));
 assert.equal(xs.length,256);assert.equal(new Set(xs).size,256);assert.deepEqual(fixtures(PANELS[0],h).map(x=>x.length),[...Array(N).fill(64),...Array(N).fill(66)]);
});
function row(seed,id,dev,a,b,selected=true){
 const panel=v=>({obs:WIDTHS.flatMap(width=>Array.from({length:N},(_,index)=>({width,index,coherenceDelta:v})))});
 return {seed,id,slots:[0],selected,development:widths(dev),fresh:{'fresh-a':panel(a),'fresh-b':panel(b)}};
}
test('pooled and within-seed correlations distinguish offsets; signs and empty strata',()=>{
 const rows=[row(1,'a',.1,.1,.3),row(1,'b',.2,.2,.2),row(2,'c',.7,.7,.9),row(2,'d',.8,.8,.8)];
 const s=summarize(rows);const b=s.all.byWidth[32].prefixToPanelB[64];
 assert.ok(b.pooled>.9);assert.ok(Math.abs(b.withinSeed+1)<1e-14);assert.equal(s.all.jointPrefixSigns[8].bothPass,4);
 assert.equal(s.unselected.byWidth[32].freshMean,null);assert.equal(s.unselected.byWidth[32].developmentToFresh.pooled,null);
});
test('sign accounting, constant correlations and prefix lengths',()=>{
 const rows=[row(1,'a',.1,.1,-.1),row(1,'b',-.1,-.1,.1),row(1,'c',0,0,0,false),row(1,'d',-.2,-.2,-.2,false)];
 const s=summarize(rows);assert.deepEqual(s.all.jointPrefixSigns[32],{bothPass:1,predictedPassOnly:1,freshPassOnly:1,bothFail:1});
 const x=row(1,'x',0,0,0);x.fresh['fresh-a'].obs[0].coherenceDelta=1;
 const p=summarize([x]).all.byWidth[32].prefixToPanelB;assert.equal(p[8].pooled,null);assert.equal(p[64].withinSeed,null);
});
