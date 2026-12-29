import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=(d)=>{
const t=(x,y,v,z=15,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 590" role="img" aria-label="Independent panel selection: development, holdout and remapping"><title>Independent panel selection: development, holdout and remapping</title><rect width="1000" height="590" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,35,"Conservative selection reduces remapping, not semantic loss",23,true)+t(24,64,"Eight matched seeds; changes in semantic distinctiveness (percentage points)",16);
const xs=[245,380,515,650],labs=["256-bit dev.","256-bit holdout","264-bit dev.","264-bit holdout"];
labs.forEach((l,i)=>s+=t(xs[i],104,l,13,true));
s+=t(793,104,"Remapping %",14,true)+t(793,124,"256 / 264 bits",13);
for(const [i,a] of d.arms.entries()){
const y=151+i*65;s+=t(24,y+20,a,17,true);
const vals=[d.development[i][0],d.qualityDelta[i][0][2],d.development[i][1],d.qualityDelta[i][1][2]];
vals.forEach((v,j)=>{s+=t(xs[j],y+20,(v>=0?"+":"")+(100*v).toFixed(3),18,true);});
s+=t(793,y+20,d.distance[i].map(v=>(100*v).toFixed(2)).join(" / "),16,true);
}
const n=d.counts.retainedReferences,total=d.seeds;
s+=`<rect x="24" y="422" width="280" height="28" fill="#788da3"/><rect x="24" y="422" width="${280*n/total}" height="28" fill="#235f59"/>`+t(320,442,`${n}/${total} reference retained; ${total-n}/${total} candidate selected`,17,true);
s+=t(24,486,"All 128 proposals and 32 opportunities qualify; 23 distinct seed/genome assessments.",15)+t(24,511,"Retention halves mean distance by returning the unchanged reference in four seeds.",15)+t(24,536,"Source: panel-retention-results-v1.json; run 52478918256; no human recall inference.",14);
return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('panel-retention-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-panel-retention.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
