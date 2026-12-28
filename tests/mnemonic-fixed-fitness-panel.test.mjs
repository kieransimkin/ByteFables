import test from 'node:test';
import assert from 'node:assert/strict';
import {panelFixtures,pairedSummary,METRICS} from '../experiments/mnemonic/fixed-fitness-panel.mjs';
test('fixed fixture domains are deterministic and distinct by size/index',()=>{
 const x=panelFixtures();assert.deepEqual(x,panelFixtures());
 assert.equal(x.length,64);assert.equal(new Set(x.map(x=>x.payload)).size,64);
 for(const row of x)assert.equal(row.payload.length,row.bytes*2);
 assert.throws(()=>panelFixtures(65));
});
test('paired deltas retain size strata and signs; wrong alignment rejects',()=>{
 const row=(bytes,fixture,x)=>({bytes,fixture,...Object.fromEntries(METRICS.map(k=>[k,x]))});
 const a=[row(32,'a',.2),row(32,'b',.5),row(33,'c',.7)];
 const b=[row(32,'a',.4),row(32,'b',.4),row(33,'c',.7)];
 const q=pairedSummary(a,b);
 assert.ok(Math.abs(q[32].coherent.meanDelta-.05)<1e-12);
 assert.deepEqual([q[32].coherent.improved,q[32].coherent.worse,q[32].coherent.tied],[1,1,0]);
 assert.equal(q[33].coherent.tied,1);
 assert.throws(()=>pairedSummary(a,[b[1],b[0],b[2]]));
});
