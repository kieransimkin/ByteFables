import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {nativeAllocationConfig,addAllocationFixtures} from '../experiments/mnemonic/native-allocation-config.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
test('initial config is unchanged and replication has independent seeds',()=>{
 const a=nativeAllocationConfig(),b=nativeAllocationConfig('replication');
 assert.deepEqual(a,{seeds:Array.from({length:16},(_,i)=>0x4d463f01+i),modes:['native-spread','direct','payload-block-spread'],operators:['rotation','transposition'],gatePerSize:32,assessmentPerSize:64,rngDomain:'BFL-native-allocation-panel/1'});
 assert.deepEqual({...b,seeds:a.seeds},a);
 assert.equal(b.seeds[0],0x4d464001);assert.equal(b.seeds.at(-1),0x4d464010);
 assert.equal(new Set([...a.seeds,...b.seeds].map(seed=>hash(a.rngDomain+':'+seed+':rng').slice(0,8))).size,32);
 assert.throws(()=>nativeAllocationConfig('unknown'));
 const seen=new Set();assert.equal(addAllocationFixtures(seen,'initial',hash),3072);assert.equal(addAllocationFixtures(seen,'replication',hash),6144);
 assert.throws(()=>addAllocationFixtures(seen,'initial',hash));
});
