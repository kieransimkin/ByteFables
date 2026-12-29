import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,v,z=15,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 710" role="img" aria-label="Shared-rank mapping distances and six selection policy outcomes"><title>Shared-rank fitness removes signal as well as variance</title><rect width="1000" height="710" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,34,"Shared-rank fitness removes signal as well as variance",24,true)+t(24,63,"127 candidates · 128 fixtures · 16,256 pairs · 48 offline selection decisions");
 s+=t(24,105,"Assessment: mean normalized token-edit distance (%)",17,true);
 for(const [i,w] of [32,33].entries()){const q=d.byWidth[w].assessment,y=132+i*66,x=q.nativeDistance*100;s+=t(24,y+15,`${w*8}-bit`,15,true)+t(125,y+15,"Native")+`<rect x="210" y="${y}" width="${(x*32).toFixed(3)}" height="20" fill="#a36d2d"/>`+t(220+x*32,y+15,x.toFixed(2),15,true)+t(125,y+42,"Shared")+t(215,y+42,"0.00",15,true);}
 s+=t(24,283,"Native assessment: mean semantic score change (percentage points)",17,true);
 s+=`<rect x="25" y="302" width="13" height="13" fill="#235f59"/>`+t(45,314,"256-bit",14)+`<rect x="139" y="302" width="13" height="13" fill="#a36d2d"/>`+t(159,314,"264-bit",14);
 const x0=490,scale=560; s+=`<path d="M${x0} 333V613" stroke="#9eaab2"/>`;
 for(const [i,[name,a]] of Object.entries(d.policies.byArm).entries()){const y=340+i*45;s+=t(24,y+19,name,15,true);
 for(const [j,w] of [32,33].entries()){const v=a.byWidth[w].nativeAssessment*100,x=x0+v*scale,yy=y+j*19;s+=`<rect x="${Math.min(x0,x).toFixed(3)}" y="${yy}" width="${Math.abs(v*scale).toFixed(3)}" height="15" fill="${j?'#a36d2d':'#235f59'}"/>`+t(v<0?x-65:x+8,yy+12,(v>=0?"+":"")+v.toFixed(3),13,true);}}
 s+=t(24,644,"All shared-rank pairs have identical text and score. Shared maximin = random (8/8).",15,true)+t(24,668,"Shared retain keeps the reference in all eight pools. No candidate promoted.",15)+t(24,692,"Source: shared-rank-results-v1.json; run 52593005301. Fixed-pool descriptive results.",13);
 return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('shared-rank-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-shared-rank-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
