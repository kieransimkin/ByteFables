import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figures(d){
const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''}>${v}</text>`;
const start=(h,title)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${h}" role="img" aria-label="${title}"><title>${title}</title><rect width="1000" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`,end="</g></svg>\n";
let s=start(365,"Replication seed effects")+t(24,34,"The semantic-targeting stability gain does not replicate",24,true)+t(24,60,"Four-objective minus three-objective remapping (percentage points)",16);
for(let j=0;j<8;j++)s+=t(234+j*93,101,"Seed "+(j+1),14,true);
for(const [i,p] of d.policies.entries())for(const [j,w] of p.widths.entries()){const y=115+i*94+j*43;s+=t(24,y+24,p.id+" · "+w.bits,15,j===0);for(const [k,v] of w.paired.entries()){const x=220+k*93;s+=`<rect x="${x}" y="${y}" width="85" height="36" fill="${v<-.01?'#bad4dc':'#edf0f2'}"/>`+t(x+8,y+24,(v*100).toFixed(2),14,true);}}
s+=t(24,338,"Random: one improved seed; semantic: all eight unchanged. All seed pairs eligible.",15)+end;
let q=start(420,"Remapping by mutation ancestry")+t(24,34,"Rotation-only ancestry preserves substantially more tokens",24,true)+t(24,60,"Held-out normalized token edit distance (%); distinct seed-genome pairs",16);
for(const [j,label] of ["Initial 256","Initial 264","Replication 256","Replication 264"].entries())q+=t(245+j*185,103,label,14,true);
for(let i=0;i<3;i++){const y=123+i*81;q+=t(24,y+23,d.lineage.categories[i],16,true);for(let j=0;j<4;j++){const cohort=j<2?"initial":"replication",a=d.lineage[cohort].holdout[i],v=a[1+j%2],x=245+j*185;q+=`<rect x="${x}" y="${y}" width="115" height="27" fill="#edf0f2"/><rect x="${x}" y="${y}" width="${115*v}" height="27" fill="${j<2?'#92aab6':'#325b70'}"/>`+t(x+120,y+20,(v*100).toFixed(1),14,true)+t(x,y+48,"n = "+a[0],13);}}
q+=t(24,393,"Descriptive ancestry groups, not a randomized mutation-operator comparison.",15)+end;
return {"glimmerfable-descendant-replication.svg":s,"glimmerfable-mutation-ancestry.svg":q};
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('descendant-replication-results-v1.json',root),'utf8'));
for(const [name,svg] of Object.entries(figures(d))){const p=new URL('figures/'+name,root);if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);}
