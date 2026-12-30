import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,s,z=14,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${s}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 625" role="img" aria-label="Native semantic gains for five matched selection policies"><title>Coordinated story selection: stronger mutations, mixed policy advantage</title><rect width="1000" height="625" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,32,"Coordinated story selection: stronger mutations, mixed policy advantage",23,true)+t(24,61,"Native assessment semantic change versus reference (percentage points), eight seeds per arm");
 const zero=430,scale=1500;
 for(const v of [-.1,0,.1,.2,.3])s+=`<path d="M${zero+v*scale} 96V490" stroke="#d9e0e3"/>`+t(zero+v*scale-12,89,v.toFixed(1),12);
 for(const [i,r] of d.arms.entries()){
 const y=110+i*37+(i>=5?18:0);
 s+=t(24,y+14,r.strength+" · "+r.arm,14,true);
 for(const [j,x] of r.nativeDelta.entries()){const v=x*100,xx=zero+v*scale,yy=y+j*14;s+=`<rect x="${Math.min(xx,zero).toFixed(3)}" y="${yy}" width="${Math.abs(v*scale).toFixed(3)}" height="11" fill="${j?"#a36d2d":"#235f59"}"/>`+t(v<0?xx-65:xx+5,yy+10,(v>=0?"+":"")+v.toFixed(3),11);}
 }
 s+=`<rect x="24" y="520" width="12" height="12" fill="#235f59"/>`+t(43,531,"256-bit")+`<rect x="140" y="520" width="12" height="12" fill="#a36d2d"/>`+t(159,531,"264-bit")+t(24,562,"64 qualified proposals · 38 chosen by at least one policy · 26 unselected",15,true)+t(24,586,"Neither story selector beats local selection at both native widths. No promotion.",14)+t(24,608,"Source: coordinated-story-selection-results-v1.json; run 52638972593.",13);return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('coordinated-story-selection-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-coordinated-story-selection-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
