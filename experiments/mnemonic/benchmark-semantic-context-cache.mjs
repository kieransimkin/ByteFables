// Compare the exact historical scorer with the current scorer on frozen inputs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createSemanticDistinctivenessScorer as next} from './semantic-distinctiveness.mjs';
const [legacyPath,genomePath,evidencePath]=process.argv.slice(2);
assert.ok(legacyPath&&genomePath&&evidencePath,'Usage: benchmark-semantic-context-cache.mjs LEGACY_MODULE GENOME EMBEDDINGS');
const hash=x=>createHash('sha256').update(x).digest('hex');
const raw=readFileSync(legacyPath);
assert.equal(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex'),'e6c884f03bf0af231152eb5f9b14277815ab0363');
const {createSemanticDistinctivenessScorer:old}=await import(pathToFileURL(resolve(legacyPath)));
function checked(path,sha){const b=readFileSync(path);assert.equal(hash(b),sha);return JSON.parse(b);}
const genome=checked(genomePath,'ac3536a56831958ac9b6200e81bea179e103e0e42a822cf4c2145480d591b03f');
const evidence=checked(evidencePath,'c74dee8a22a088143b5ef6b623a688e152b6f9c17c2fc06075266f8fd75ef435');
let state=0x4d464301;const draw=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/2**32*n);};
const graphs=genome.resources.sentences.map(s=>s.graph);
function clause(){
 const g=graphs[draw(graphs.length)];let node=g.nodes[g.start],ws=[];
 while(!node.accept){assert.ok(node.edges.length&&ws.length<20);const e=node.edges[draw(node.edges.length)];ws.push(e.words[draw(e.words.length)]);node=g.nodes[e.to];}
 return ws.join(' ')+'.';
}
const stories=Array.from({length:128},()=>Array.from({length:9},clause).join(' '));
const run=make=>{const scorer=make(genome,evidence);const t=performance.now();const rows=stories.map(s=>scorer.score(s));return {scorer,rows,ms:performance.now()-t};};
const a=run(old),b=run(next);assert.deepEqual(b.rows,a.rows);
let slots=0;
for(const story of stories.slice(0,16))for(const c of story.split('.').filter(s=>s.trim())){
 const ws=c.trim().split(' ');for(let i=0;i<ws.length;i++){assert.deepEqual([...b.scorer.alternatives(ws,i)],[...a.scorer.alternatives(ws,i)]);slots++;}
}
const warm=scorer=>{const t=performance.now();const rows=stories.map(s=>scorer.score(s));assert.deepEqual(rows,a.rows);return performance.now()-t;};
const wa=warm(a.scorer),wb=warm(b.scorer);
const corpusSha256=hash(JSON.stringify(stories)),scoreSha256=hash(JSON.stringify(a.rows));
assert.equal(corpusSha256,'1568532c723acddb9e5d177672d696e1329d51eb29f36703732682056bd8a80a');
assert.equal(scoreSha256,'0ea57cd9e114913087e6d8e1748d2f24a22bdb631c6ec7f3039a0828c647444e');
console.log(JSON.stringify({stories:stories.length,clauses:stories.length*9,checkedAlternativeSlots:slots,corpusSha256,scoreSha256,coldMs:{legacy:a.ms,cached:b.ms,speedup:a.ms/b.ms},warmMs:{legacy:wa,cached:wb,speedup:wa/wb}},null,2));
