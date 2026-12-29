import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figure(d){
 const t=(x,y,v,z=15,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 405" role="img" aria-label="Native allocation migration distances"><title>Native allocation migration distances</title><rect width="960" height="405" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,35,"Payload-block spread preserves more of the original encoding",24,true)+t(24,64,"Migration from native spread; normalized token edit distance (%)",16)+t(235,103,"Direct allocation",16,true)+t(600,103,"Payload-block spread",16,true);
 for(const [i,w] of d.widths.entries()){
  const y=121+i*50;s+=t(24,y+20,(w*8).toLocaleString('en-US')+" bits",16,true);
  for(const [j,mode] of ["direct","payload-block-spread"].entries()){
   const x=235+j*365,v=d.mapping[mode][i];s+=`<rect x="${x}" y="${y}" width="245" height="27" fill="#edf0f2"/><rect x="${x}" y="${y}" width="${245*v}" height="27" fill="${j?'#325b70':'#92aab6'}"/>`+t(x+252,y+20,(v*100).toFixed(2)+"%",14,true);
  }
 }
 return s+t(24,352,"19 public qualification fixtures per width; every tested encoding changes.",15,true)+t(24,379,"Migration distance is not cross-version compatibility or within-layout mutation stability.",15)+"</g></svg>\n";
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('native-payload-block-qualification-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-native-payload-block-migration.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
