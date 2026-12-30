// Engineering parity benchmark, no new selection or fitness experiment.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {canonicalJSON} from './functional-ir.mjs';
import {compileGenome} from './functional-genome.mjs';
import {createSemanticDistinctivenessScorer,createSemanticDistinctivenessWorkspace} from './semantic-distinctiveness.mjs';
import {nativeProbe,rankProbe} from './shared-rank-fitness.mjs';
import {SEEDS,fixtures} from './coordinated-story-selection.mjs';
const [local,qualification,source,out]=process.argv.slice(2);assert.ok(local&&qualification&&source&&out);
const hash=x=>createHash('sha256').update(x).digest('hex');
function read(p,h){const b=readFileSync(p);if(h)assert.equal(hash(b),h,p);return JSON.parse(b);}
const ledger=read(new URL('../../docs/research-paper/native-payload-block-qualification-results-v1.json',import.meta.url));
const m=ledger.models.find(x=>x.mode==='payload-block-spread'),ref=read(join(qualification,m.id+'.genome.json'),m.fileSha256);
assert.equal(hash(canonicalJSON(ref)),m.id);
const localReport=read(join(local,'fitness-results','report.json'),'ff5adeeb462be376c2377b5f572c6728b9df9519b324c0ef3963d1975b892e07');
const evidence=read(join(local,'fitness-evidence','semantic-embeddings.json'),localReport.source.evidenceSha256.embeddings);
const report=read(join(source,'report.json'),'9b8dd7ea26f89bfa85aca1e60bce88ab56e7a29e48af804ed794b449f5663193');
assert.equal(report.referenceId,m.id);
// Fixed first two seed pools, both strengths, first qualified slot only. No quality ranking.
const genomes=[{id:m.id,g:ref}];
for(const seed of SEEDS.slice(0,2)){
 const name='seed-'+seed+'/lock.json',locks=read(join(source,'shards',name),report.files[name]);
 for(const lock of locks){
  const p=lock.pool?.find(x=>x.status==='qualified');assert.ok(p);
  const file='seed-'+seed+'/'+p.id+'.genome.json',g=read(join(source,'shards',file),report.files[file]);
  assert.equal(hash(canonicalJSON(g)),p.id);genomes.push({id:p.id,g});
 }
}
const payloads=fixtures(SEEDS[0],'assessment',8,hash);
const examples=genomes.map(({id,g})=>{
 const c=compileGenome(g);assert.equal(c.id,id);
 return {id,g,texts:payloads.flatMap(x=>[nativeProbe(c,x).text,rankProbe(c,x,hash('BFL-workspace-parity/1:'+x).slice(0,8)).text])};
});
function isolated(){return examples.map(({g,texts})=>{const s=createSemanticDistinctivenessScorer(g,evidence);return texts.map(t=>s.score(t));});}
function shared(){const w=createSemanticDistinctivenessWorkspace(evidence);const values=examples.map(({g,texts})=>{const s=w.scorer(g);return texts.map(t=>s.score(t));});return {values,stats:w.stats()};}
const trials=[];let parity=null;
for(let i=0;i<2;i++){
 let legacy,workspace,legacyMs,workspaceMs;
 const l=()=>{const t=performance.now();legacy=isolated();legacyMs=performance.now()-t;};
 const w=()=>{const t=performance.now();workspace=shared();workspaceMs=performance.now()-t;};
 if(i===0){l();w();}else{w();l();}
 assert.deepEqual(workspace.values,legacy);assert.ok(workspace.stats.hits>0);
 const digest=hash(JSON.stringify(legacy));if(parity===null)parity=digest;else assert.equal(digest,parity);
 trials.push({order:i===0?'isolated-first':'workspace-first',isolatedMs:legacyMs,workspaceMs,workspaceStats:workspace.stats});
}
const receipt={schema:'BFL-semantic-workspace-parity/1',genomeIds:examples.map(e=>e.id),payloads:payloads.length,stories:examples.reduce((s,e)=>s+e.texts.length,0),scoreSha256:parity,trials,limitations:'Exact parity on fixed public fixtures; timings environment-dependent, no speed threshold or new fitness evidence.'};
writeFileSync(out,JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(receipt,null,2));
