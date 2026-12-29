import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,v,z=15,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 490" role="img" aria-label="Exact full-language mutation exposure and observed native activation"><title>Single-word exchange exposure is extremely sparse</title><rect width="1000" height="490" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,34,"Single-word exchange exposure is extremely sparse",23,true)+t(24,64,"127 frozen edits · exact full-language counts · 1,024 new native reference payloads");
 const x=240,scale=19;
 s+=t(24,103,"Full-language exposure per million uniformly ranked stories",17,true);
 for(const i of [0,5,10,15,20,25,30,35]){const xx=x+i*scale;s+=`<path d="M${xx} 125V337" stroke="#dde3e6"/>`+t(xx-5,119,i,12);}
 for(const [i,k] of ["min","median","mean","max"].entries()){const y=134+i*52;s+=t(24,y+19,k[0].toUpperCase()+k.slice(1),15,true);
 for(const [j,ww] of [32,33].entries()){const q=d.byWidth[ww],v=(k==="mean"?q.meanFullRankExposure:q.distribution[k])*1e6,yy=y+j*20;s+=`<rect x="${x}" y="${yy}" width="${(v*scale).toFixed(3)}" height="16" fill="${j?"#a36d2d":"#235f59"}"/>`+t(x+v*scale+6,yy+13,v.toFixed(2),13,true);}}
 s+=`<rect x="24" y="360" width="13" height="13" fill="#235f59"/>`+t(45,372,"256-bit",14)+`<rect x="145" y="360" width="13" height="13" fill="#a36d2d"/>`+t(166,372,"264-bit",14);
 s+=t(24,408,"127/127 edits structurally reachable at both widths; 0/130,048 observed native activations.",15,true)+t(24,433,"0/16,256 prior shared-rank activations. Zero observed hits do not imply zero native exposure.",15)+t(24,460,"Source: mutation-exposure-results-v1.json; run 52630317379. Full-language counts are not native probabilities.",13);
 return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('mutation-exposure-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-mutation-exposure-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
