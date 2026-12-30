import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,s,z=14,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${s}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 690" role="img" aria-label="Targeted exposure allocation improves native semantic gains across selectors"><title>Exposure allocation and ranking at matched proposal budgets</title><rect width="1100" height="690" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,34,"Exposure allocation and ranking at matched proposal budgets",24,true)+t(24,63,"Native semantic change versus reference (percentage points); eight seeds per policy");
 const zero=320,scale=900;
 for(const v of [-.1,0,.1,.2,.3,.4,.5,.6,.7])s+=`<path d="M${zero+v*scale} 108V536" stroke="${v===0?'#84949a':'#e1e7e9'}"/>`+t(zero+v*scale-10,99,v.toFixed(1),12);
 s+=t(990,99,"Both +",13,true);
 for(const [i,[arm,r]] of Object.entries(d.summary.byArm).entries()){
 const y=116+i*52+(i>=4?8:0);
 s+=t(24,y+17,arm,15,true);
 for(const [j,w] of [32,33].entries()){
 const v=r.byWidth[w].nativeDelta*100,xx=zero+v*scale,yy=y+j*17;
 s+=`<rect x="${Math.min(xx,zero).toFixed(2)}" y="${yy}" width="${Math.abs(v*scale).toFixed(2)}" height="13" fill="${j?'#a36d2d':'#235f59'}"/>`+t(v<0?xx-53:xx+5,yy+12,v.toFixed(3),12);
 }
 s+=t(997,y+17,r.bothWidthsPositive+"/8",14,true);
 }
 s+=`<rect x="24" y="555" width="13" height="13" fill="#235f59"/>`+t(45,567,"256-bit")+`<rect x="155" y="555" width="13" height="13" fill="#a36d2d"/>`+t(176,567,"264-bit")+t(24,598,"Targeted exposure, native and shared ranking: 8/8 both-width positive seeds.",16,true)+t(24,624,"Exposure-only decision uses zero semantic score inputs; ranking uses 4,096 per policy.",15)+t(24,650,"Source: exposure-budget-results-v1.json; recovered run 52657845390. Not a runtime benchmark.",13);
 return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('exposure-budget-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-exposure-budget-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
