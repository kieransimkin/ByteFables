import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {cases,SPLITS,KINDS} from './relational-contrast-cases.mjs';
import {knowledge,assess,LABELS} from './narrative-relations.mjs';
const [out]=process.argv.slice(2);assert.ok(out,'Usage: assess-relational-contrasts.mjs OUTPUT');
const bytes=readFileSync(new URL('./relational-scenarios-v1.json',import.meta.url)),manifest=JSON.parse(bytes),rows=cases(manifest);
const results=rows.map(r=>{
 const gold=knowledge(r.facts).classify(r.query),text=assess(r.context,r.claim);
 return {...r,structured:gold,text};
});
function stats(rs){
 const confusion=Object.fromEntries(LABELS.map(k=>[k,Object.fromEntries([...LABELS,'unsupported','invalid-context'].map(t=>[t,0]))]));
 let structuredCorrect=0,extractionExact=0;
 for(const r of rs){
  confusion[r.expected][r.text.label??r.text.status]++;
  structuredCorrect+=Number(r.structured===r.expected);
  extractionExact+=Number(JSON.stringify(r.text.facts)===JSON.stringify(r.facts)&&JSON.stringify(r.text.query)===JSON.stringify(r.query));
 }
 const evaluated=rs.filter(r=>r.text.status==='evaluated').length;
 return {n:rs.length,evaluated,structuredCorrect,extractionExact,textCorrect:rs.filter(r=>r.text.label===r.expected).length,confusion};
}
const summary=Object.fromEntries(SPLITS.map(s=>[s,{overall:stats(results.filter(r=>r.split===s)),byKind:Object.fromEntries(KINDS.map(k=>[k,stats(results.filter(r=>r.split===s&&r.kind===k))]))}]));
// Explicit out-of-language controls; these are coverage tests, not semantic gold labels.
const controls=manifest.families.flatMap(f=>{
 const [a,b]=f.actors,[x]=f.items,[t,u]=f.events,[c,d]=f.causes;
 return [
  {family:f.id,kind:'assigned',context:[x+' was assigned to '+a+'.'],claim:a+' looked after '+x+'.'},
  {family:f.id,kind:'before',context:[t+' happened before '+u+'.'],claim:'Long after '+t+' came '+u+'.'},
  {family:f.id,kind:'causes',context:[c+' caused '+d+'.'],claim:'It may have been '+c+' that led to '+d+'.'}
 ].map(r=>({...r,result:assess(r.context,r.claim)}));
});
const report={schema:'BFL-relational-contrast-diagnostic/1',manifestSha256:createHash('sha256').update(bytes).digest('hex'),counts:{families:manifest.families.length,cases:results.length,unsupportedControls:controls.length},rows:results,summary,controls,limitations:'Synthetic controlled language; parser and renderer share a declared grammar, not a held-out natural-language task. Structured and text tests are distinct; no human coherence, causality discovery, codec qualification or promotion.'};
writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({counts:report.counts,summary,unsupportedControls:controls.filter(r=>r.result.status==='unsupported').length},null,2));
