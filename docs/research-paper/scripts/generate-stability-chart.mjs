import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figure(d){
 const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 410" role="img" aria-labelledby="t d"><title id="t">Historical encoding stability with and without incumbents</title><desc id="d">Both arms change every tested non-incumbent output; lower all-slot fractions are attributable to retaining incumbents.</desc><rect width="1000" height="410" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`;
 s+=t(24,34,"Incumbent retention masks sentence remapping",24,true)+t(24,60,"Historical semantic-floor experiment; equal-weight seed means",16)+t(305,99,"All locked slots",16,true)+t(655,99,"Non-incumbent slots only",16,true);
 for(const [i,p] of d.policies.entries())for(const [j,w] of p.widths.entries()){
  const y=118+i*108+j*45;s+=t(24,y+21,(i?"Floor":"Unconstrained")+" · "+w.bits+" bits",16,j===0);
  for(const [x,v,color] of [[305,w.allChanged,"#92aab6"],[655,w.novelChanged,"#325b70"]])s+=`<rect x="${x}" y="${y}" width="240" height="28" fill="#eee"/><rect x="${x}" y="${y}" width="${240*v}" height="28" fill="${color}"/>`+t(x+250,y+20,(100*v).toFixed(1)+"%",15,true);
 }
 s+=t(24,358,"896/896 non-incumbent seed–genome observations changed; shared policy slots deduplicated.",16,true)+t(24,384,"Normalized token distances among new genomes were 99.97–99.99%. No compatibility inference.",15)+"</g></svg>\n";return s;
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('semantic-floor-stability-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-incumbent-remapping.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
