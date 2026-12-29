import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figure(d){
 const t=(x,y,v,z=15,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 420" role="img" aria-label="Rank-block allocation diagnostic"><title>Rank-block allocation diagnostic</title><rect width="1000" height="420" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,35,"Payload-block allocation reduces 264-bit remapping",24,true)+t(24,64,"Combined token edit distance (%) on 16 matched sparse-panel seeds",16);
 for(const [j,mode] of d.modes.entries())s+=t(285+j*235,105,mode,15,true);
 for(const [i,op] of d.operators.entries())for(const [j,w] of op.widths.entries()){
  const y=125+i*108+j*45;s+=t(24,y+21,op.id+" · "+w.bits+" bits",15,true);
  for(const [k,v] of w.combined.entries()){const x=285+k*235;s+=`<rect x="${x}" y="${y}" width="155" height="27" fill="#edf0f2"/><rect x="${x}" y="${y}" width="${155*v/.2}" height="27" fill="${['#92aab6','#648c9c','#325b70'][k]}"/>`+t(x+162,y+20,(100*v).toFixed(2)+"%",14,true);}
 }
 return s+t(24,358,"264 bits: both alternatives improve every matched seed; 256-bit gains are small.",15,true)+t(24,389,"Read-only ranks with original native tags. Native qualification and quality evaluation remain separate.",15)+"</g></svg>\n";
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('checksum-rank-block-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-checksum-rank-blocks.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
