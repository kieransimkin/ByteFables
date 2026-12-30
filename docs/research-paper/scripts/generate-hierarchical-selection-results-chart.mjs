import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,s,z=14,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${s}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 680" role="img" aria-label="Nine hierarchical selection policies: native gains and two-width success counts"><title>Exposure control is a strong comparator for hierarchical selection</title><rect width="1100" height="680" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,34,"Hierarchical selection: exposure control remains competitive",24,true)+t(24,63,"Native semantic change versus reference (percentage points); eight seeds per policy");
 const zero=255,scale=1350;
 for(const v of [0,.1,.2,.3,.4,.5])s+=`<path d="M${zero+v*scale} 108V540" stroke="${v===0?'#84949a':'#e1e7e9'}"/>`+t(zero+v*scale-9,99,v.toFixed(1),12);
 s+=t(995,99,"Both +",13,true);
 for(const [i,[arm,r]] of Object.entries(d.summary.byArm).entries()){
 const y=118+i*46;
 s+=t(24,y+16,arm,15,true);
 for(const [j,w] of [32,33].entries()){
 const v=r.byWidth[w].nativeDelta*100,xx=zero+v*scale,yy=y+j*17;
 s+=`<rect x="${Math.min(xx,zero).toFixed(2)}" y="${yy}" width="${Math.abs(v*scale).toFixed(2)}" height="13" fill="${j?'#a36d2d':'#235f59'}"/>`+t(xx+5,yy+12,v.toFixed(3),12);
 }
 s+=t(1002,y+17,r.bothWidthsPositive+"/8",14,true);
 }
 s+=`<rect x="24" y="553" width="13" height="13" fill="#235f59"/>`+t(45,565,"256-bit")+`<rect x="160" y="553" width="13" height="13" fill="#a36d2d"/>`+t(181,565,"264-bit")+t(24,596,"Exposure alone improves both widths in 7/8 seeds; native hierarchy does so in 4/8.",16,true)+t(24,622,"All nine policies have positive mean gains at both widths. No promotion from this pilot.",15)+t(24,651,"Source: hierarchical-selection-results-v1.json; run 52647053855. Descriptive, not human recall.",13);return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('hierarchical-selection-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-hierarchical-selection-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
