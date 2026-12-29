import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figures(d){
const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${v}</text>`;
const start=(h,title)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 ${h}" role="img" aria-label="${title}"><title>${title}</title><rect width="960" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`,end="</g></svg>\n";
let s=start(370,"One-step operator remapping")+t(24,36,"Matched rank rotation changes far fewer tokens",24,true)+t(24,62,"Mean normalized edit distance; 16 opportunities per operator and width",16)+t(285,101,"256 bits",16,true)+t(625,101,"264 bits",16,true);
for(const [i,row] of d.rows.entries()){const y=122+i*65;s+=t(24,y+22,d.operators[i],16,true);for(const [j,v] of row.distance.entries()){const x=285+j*340;s+=`<rect x="${x}" y="${y}" width="235" height="27" fill="#e8edf0"/><rect x="${x}" y="${y}" width="${235*v}" height="27" fill="${j?'#325b70':'#92aab6'}"/>`+t(x+242,y+20,(100*v).toFixed(2)+"%",14,true);}}
s+=t(24,335,"All 16 matched seeds favor rotation at both widths; 8 pruning pairs share an identity.",15)+t(24,357,"All 5,120 distinct assessment encodings still change.",15)+end;
let q=start(460,"Seed-level paired disruption")+t(24,36,"Rotation is less disruptive in every matched seed",24,true)+t(24,62,"Pruning minus rotation, percentage points; both pruning policies",16);
const x0=245,step=36,y0=340,scale=2.65;
for(let i=0;i<=100;i+=20){const y=y0-i*scale;q+=`<line x1="215" x2="875" y1="${y}" y2="${y}" stroke="#ddd"/>`+t(177,y+5,i,14);}
for(const [i,row] of d.seedDistances.entries()){const x=x0+i*step;q+=t(x-4,362,i+1,13);for(const [j,v] of [row[2]-row[0],row[3]-row[1],row[4]-row[0],row[5]-row[1]].entries()){q+=`<circle cx="${x+(j-1.5)*5}" cy="${y0-100*v*scale}" r="3.5" fill="${j%2?'#325b70':'#90a9b6'}"/>`;}}
q+=t(24,400,"Each seed uses the same starting genome and vocabulary edge.",16)+t(24,426,"Points are matched contrasts, not independent fixture trials.",15)+end;
return {"glimmerfable-one-step-remapping.svg":s,"glimmerfable-one-step-pairs.svg":q};
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('one-step-results-v1.json',root),'utf8'));
for(const [name,svg] of Object.entries(figures(d))){const p=new URL('figures/'+name,root);if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);}
