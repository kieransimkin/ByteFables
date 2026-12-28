import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figure(d){
 const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 485" role="img" aria-labelledby="t d"><title id="t">Checksum placement and sentence remapping</title><desc id="d">Checksum-only and combined edit distances decrease in the suffix diagnostic at both widths.</desc><rect width="1000" height="485" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`;
 s+=t(24,34,"Checksum-last layout localizes rank changes",24,true)+t(24,60,"Mean normalized token edit distance (%); new genomes only, equal-weight seed means",16);
 s+=t(280,93,"Checksum only",16,true)+t(640,93,"Grammar + checksum",16,true)+t(280,114,"Prefix",14)+t(450,114,"Suffix",14)+t(640,114,"Prefix",14)+t(810,114,"Suffix",14);
 for(const [i,[p,w,,,v]] of d.rows.entries()){
  const y=127+i*52;s+=t(24,y+20,p+" · "+w*8,15,i%2===0);
  for(const [j,[l,f]] of [[0,0],[1,0],[0,2],[1,2]].entries()){const x=[280,450,640,810][j],n=v[l][f][1];s+=`<rect x="${x}" y="${y}" width="100" height="24" fill="#eee"/><rect x="${x}" y="${y}" width="${100*n}" height="24" fill="${l?'#325b70':'#92aab6'}"/>`+t(x+105,y+18,(100*n).toFixed(1),14,true);}
 }
 s+=t(24,453,"All 2,176 new-genome observations still change. Magnitude, not exact identity, improves.",15,true)+t(24,473,"Counterfactual suffix rank probe; no implemented suffix codec or security claim in these results.",14)+"</g></svg>\n";return s;
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('checksum-layout-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-checksum-layout.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
