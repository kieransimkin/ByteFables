import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figures(d){
 const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''}>${v}</text>`;
 const start=(h,title)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${h}" role="img" aria-label="${title}"><title>${title}</title><rect width="1000" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`,end="</g></svg>\n";
 let s=start(390,"Descendant-only stability objective")+t(24,34,"Stability improves without incumbent retention",24,true)+t(24,60,"Held-out normalized token edit distance (%); four matched seeds",16)+t(310,98,"Three objectives",16,true)+t(665,98,"Four objectives",16,true);
 for(const [i,p] of d.policies.entries())for(const [j,w] of p.widths.entries()){const y=118+i*103+j*42;s+=t(24,y+20,p.id+" · "+w.bits+" bits",15,j===0);for(const [k,v] of w.distance.entries()){const x=310+k*355;s+=`<rect x="${x}" y="${y}" width="245" height="25" fill="#eee"/><rect x="${x}" y="${y}" width="${245*v}" height="25" fill="${k?'#325b70':'#92aab6'}"/>`+t(x+252,y+19,(100*v).toFixed(2)+"%",14,true);}}
 s+=t(24,350,"32/32 descendant slots filled; every new-genome observation still changes.",15,true)+t(24,375,"Lower edit magnitude, not cross-version compatibility.",15)+end;
 let q=start(400,"Per-seed matched stability effects")+t(24,34,"Semantic stability gain is concentrated in two seeds",24,true)+t(24,60,"Four objectives minus three; normalized distance change (percentage points)",16);
 for(let j=0;j<4;j++)q+=t(300+j*155,100,"Seed "+(j+1),16,true);
 for(const [i,p] of d.policies.entries())for(const [j,w] of p.widths.entries()){const y=120+i*108+j*47;q+=t(24,y+24,p.id+" · "+w.bits,15,j===0);for(const [k,v] of w.paired.entries()){const x=285+k*155;q+=`<rect x="${x}" y="${y}" width="140" height="38" fill="${v<-.1?'#bad4dc':v<0?'#dce8eb':'#edf0f2'}"/>`+t(x+12,y+24,(v*100).toFixed(2),15,true);}}
 q+=t(24,376,"Two semantic seed pairs improve substantially; two are unchanged. Replication required.",15)+end;
 return {"glimmerfable-descendant-stability.svg":s,"glimmerfable-descendant-paired.svg":q};
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('descendant-front-results-v1.json',root),'utf8'));
for(const [name,svg] of Object.entries(figures(d))){const p=new URL('figures/'+name,root);if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);}
