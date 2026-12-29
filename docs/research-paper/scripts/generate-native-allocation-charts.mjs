import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figure(p,modes,operators){
 const short=p.profile!=='long',max=short?.2:.04;
 const t=(x,y,v,z=15,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 410" role="img" aria-label="Native allocation matched stability"><title>Native allocation matched stability</title><rect width="1000" height="410" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,35,short?(p.profile==="replication"?"Independent replication confirms 264-bit stability gain":"Native payload-block spread improves 264-bit stability"):"Long-width stability favors payload-block spread at 2,112 bits",24,true)+t(24,64,`${p.seeds} matched seeds per operator and allocation; mean normalized token distance (%)`,15);
 for(const [i,m] of modes.entries())s+=t(300+i*225,105,m,15,true);
 for(const [i,op] of operators.entries())for(const [j,w] of p.widths.entries()){
  const y=125+i*100+j*45;s+=t(24,y+20,op+" · "+(w*8).toLocaleString("en-US")+" bits",16,true);
  for(const [k,m] of modes.entries()){
   const x=300+k*225,v=p.distances[k][i][j];s+=`<rect x="${x}" y="${y}" width="142" height="27" fill="#edf0f2"/><rect x="${x}" y="${y}" width="${142*v/max}" height="27" fill="${['#92aab6','#648c9c','#325b70'][k]}"/>`+t(x+150,y+20,(v*100).toFixed(2)+"%",14,true);
  }
 }
 return s+t(24,351,short?"All 16 matched seeds improve at 264 bits for both alternatives versus native spread.":"All eight matched seeds improve at 2,112 bits for block spread versus either alternative.",15,true)+t(24,380,"All distinct assessed encodings change; cohorts are separate, not pooled.",15)+"</g></svg>\n";
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('native-allocation-results-v1.json',root),'utf8'));
for(const p of d.panels){const url=new URL('figures/glimmerfable-native-allocation-'+p.profile+'.svg',root),svg=figure(p,d.modes,d.operators);if(process.argv.includes('--check'))assert.equal(readFileSync(url,'utf8'),svg);else writeFileSync(url,svg);}
