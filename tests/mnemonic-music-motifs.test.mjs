import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {musicPolicy} from '../experiments/mnemonic/music-motifs.mjs';
import {makeNamedCastSeed} from '../experiments/mnemonic/named-cast.mjs';
import {verifyConstruction} from '../experiments/mnemonic/functional-certificate.mjs';
const policy=JSON.parse(readFileSync(new URL('../experiments/mnemonic/named-cast-policy-v0.json',import.meta.url)));
const corpus={schema:'BFL-music-corpus/0',pagesDiscovered:2,errors:[],pages:[{url:'https://kieransimkin.co.uk/new-song/',artist:'Kieran Simkin',titleWords:{emerald:1},lyricWords:{lanterns:2,unreviewed:1}},{url:'https://kieransimkin.co.uk/bass-ben/album/',artist:'Bass Ben & Friends',titleWords:{frogs:1},lyricWords:{ponds:3}}]};
test('music evidence retains both artist sources and only admits reviewed motifs',()=>{
 const x=musicPolicy(policy,corpus);
 assert.deepEqual(x.audit.objects,['frogs','lanterns','ponds']);
 assert.equal(x.audit.evidence.lanterns[0].artist,'Kieran Simkin');
 assert.equal(x.audit.evidence.frogs[0].artist,'Bass Ben & Friends');
 assert.ok(x.audit.modifiers.includes('emerald'));assert.equal(policy.groups.length,4);
 assert.equal(verifyConstruction(makeNamedCastSeed(x.policy)).status,'construction-verified');
 assert.throws(()=>musicPolicy(policy,{...corpus,errors:[{}]}),/Incomplete/);
});
