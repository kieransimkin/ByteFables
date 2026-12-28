import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figure(d){
 const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 490" role="img" aria-labelledby="t d"><title id="t">Checksum and grammar remapping attribution</title><desc id="d">Non-incumbent normalized token edit distances at both widths. Checksum-only distances are near one; grammar-only distances vary by policy.</desc><rect width="1000" height="490" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`;
 s+=t(24,34,"Checksum changes dominate observed token remapping",24,true)+t(24,61,"Mean normalized token edit distance (%); non-incumbent slots, equal seed weights",16);
 const factors=["grammarOnly","checksumOnly","both"],names=["Grammar only","Checksum only","Both (native)"],colors=["#92aab6","#325b70","#b9885e"];
 for(let i=0;i<3;i++){s+=`<rect x="${295+225*i}" y="83" width="14" height="14" fill="${colors[i]}"/>`+t(315+225*i,96,names[i],15,true);}
 for(const [i,r] of d.rows.entries()){
  const y=117+i*55;s+=t(24,y+22,r.policy+" · "+r.width*8+" bits",15,i%2===0);
  for(let k=0;k<3;k++){const x=295+225*k,v=r.metrics[factors[k]].meanNormalizedDistance;
  s+=`<rect x="${x}" y="${y}" width="150" height="24" fill="#eee"/><rect x="${x}" y="${y}" width="${150*v}" height="24" fill="${colors[k]}"/>`+t(x+157,y+18,(100*v).toFixed(2)+"%",14,true);}
 }
 s+=t(24,463,"All 2,176 distinct new-genome observations changed with checksum-only and native probes.",15,true)+t(24,481,"Crossed distances are not additive; no claim of compatibility, security change or human recall.",14)+"</g></svg>\n";return s;
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('remapping-attribution-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-remapping-attribution.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
