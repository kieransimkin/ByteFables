import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figure(d){
const t=(x,y,v,z=15,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 420" role="img" aria-label="Sparse rank mutation and native remapping"><title>Sparse rank mutation and native remapping</title><rect width="960" height="420" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,35,"Far fewer changed ranks, nearly unchanged remapping",24,true)+t(24,65,"16 matched seeds; mean rank count (log scale) and native token edit distance",15)+t(250,110,"Mean changed ranks (log scale)",16,true)+t(600,110,"Native distance (%)",16,true)+t(600,137,"256 bits",14,true)+t(780,137,"264 bits",14,true);
for(const [i,op] of d.operators.entries()){
 const y=163+i*85,v=d.meanChangedRanks[i];s+=t(24,y+20,op,16,true)+`<rect x="250" y="${y}" width="260" height="28" fill="#edf0f2"/><rect x="250" y="${y}" width="${260*Math.log10(v)/Math.log10(2000)}" height="28" fill="#325b70"/>`+t(250,y+49,v.toLocaleString("en-US"),14,true);
 for(const [j,x] of d.rows[i].distance.entries()){const left=600+180*j;s+=`<rect x="${left}" y="${y}" width="125" height="28" fill="#edf0f2"/><rect x="${left}" y="${y}" width="${125*x/.2}" height="28" fill="#92aab6"/>`+t(left,y+49,(100*x).toFixed(2)+"%",14,true);}
}
return s+t(24,359,"99.83% fewer changed ranks; only about 0.09 percentage points less native remapping.",15,true)+t(24,390,"All 3,968 distinct assessment encodings change. Attribution to checksum is pending.",15)+"</g></svg>\n";
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('sparse-rank-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-sparse-ranks.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
