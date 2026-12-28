import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figures(d){
 const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''}>${v}</text>`;
 const begin=(h,title)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${h}" role="img" aria-label="${title}"><title>${title}</title><rect width="1000" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`,end="</g></svg>\n";
 const arms=["prefix-local-random","prefix-local-semantic","suffix-local-random","suffix-local-semantic"],names=["Prefix random","Prefix semantic","Suffix random","Suffix semantic"],mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
 let s=begin(385,"Native layout evolution remapping")+t(24,34,"Checksum-last reduces remapping in fresh evolution",24,true)+t(24,61,"Non-incumbent mean normalized token edit distance; four seeds",16)+t(310,99,"256 bits",16,true)+t(660,99,"264 bits",16,true);
 for(const [i,a] of arms.entries()){const rows=d.rows.filter(r=>r.arm===a),y=120+i*55;s+=t(24,y+21,names[i],17,true);for(let w=0;w<2;w++){const x=310+w*350,v=mean(rows.map(r=>r.mapping[w]));s+=`<rect x="${x}" y="${y}" width="245" height="26" fill="#eee"/><rect x="${x}" y="${y}" width="${245*v}" height="26" fill="${i<2?'#92aab6':'#325b70'}"/>`+t(x+253,y+19,(100*v).toFixed(2)+"%",14,true);}}
 s+=t(24,366,"2,432/2,432 distinct new-genome observations changed; lower distance is not compatibility.",15)+end;
 let q=begin(410,"Fresh layout by targeting quality contrasts")+t(24,34,"Native evolution: quality changes are mixed",24,true)+t(24,61,"All-slot held-out mean differences from own baseline (percentage points)",16);
 const labels=["Coherence","Recall distinctiveness","Semantic distinctiveness"];
 for(let k=0;k<3;k++){const x=250+k*245;q+=t(x,94,labels[k],14,true)+t(x,116,"256 bits",13)+t(x+112,116,"264 bits",13);}
 for(const [i,a] of arms.entries()){const y=130+i*55,rows=d.rows.filter(r=>r.arm===a);q+=t(24,y+24,names[i],16,true);for(let k=0;k<3;k++)for(let w=0;w<2;w++){const x=250+k*245+w*112,v=100*mean(rows.map(r=>r.delta[w][k]));q+=`<rect x="${x}" y="${y}" width="106" height="42" fill="${v>=0?'#d5e5e9':'#f0e2d5'}" stroke="white"/>`+t(x+10,y+26,(v>=0?'+':'')+v.toFixed(3),15,true);}}
 q+=t(24,389,"Baseline-relative proxies, not direct native layout superiority or human-memory evidence.",15)+end;
 return {"glimmerfable-native-evolution-remapping.svg":s,"glimmerfable-native-evolution-quality.svg":q};
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('native-layout-evolution-results-v1.json',root),'utf8'));
for(const [name,svg] of Object.entries(figures(d))){const p=new URL('figures/'+name,root);if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);}
