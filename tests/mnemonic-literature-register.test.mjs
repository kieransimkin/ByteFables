import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../docs/research-paper/'+p,import.meta.url),'utf8');
test('expanded search register matches stable manuscript citations and discloses search limits',()=>{
 const r=JSON.parse(read('literature-sources-expanded-2026-12-28.json'));
 const m=read('manuscript.md');
 const refs=m.slice(m.indexOf('## References'));
 assert.equal(r.sources.length,32);
 assert.equal(r.search.queries.length,66);
 assert.equal(new Set(r.search.queries).size,r.search.queries.length);
 for(const [i,s] of r.sources.entries()){
  assert.equal(s.id,27+i);
  assert.ok(refs.includes('['+s.id+'] '+s.citation+' '+s.url));
  assert.ok(s.reviewLevel&&s.support&&s.accessed);
 }
 assert.equal(r.search.nativeExportAttempts.length,3);
 assert.ok(r.search.nativeExportAttempts.every(s=>s.status==='unavailable'));
 assert.match(r.status,/not-exhaustive/);
 assert.ok(r.leads.every(s=>s.reviewLevel&&s.disposition));
 assert.ok(m.includes('Diffie and Woods [27]'));
});
