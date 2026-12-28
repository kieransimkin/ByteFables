import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function figures(d){
 const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''}>${v}</text>`;
 const start=(h,title,desc)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${h}" width="1000" height="${h}" role="img" aria-labelledby="t d"><title id="t">${title}</title><desc id="d">${desc}</desc><rect width="1000" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`,end="</g></svg>\n";
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 let bars=start(400,"Local semantic weighting changes selected similarity","Twelve pruning attempts per arm, selected known pair cosines and edge removals.");
 bars+=t(24,34,"Local targeting and mutation scope",24,true)+t(24,61,"12 pruning attempts per arm, excluding rotations; all qualified",16);
 bars+=t(24,101,"Policy",16,true)+t(280,101,"Mean selected cosine (0–1)",16,true)+t(760,101,"Edge removals",16,true);
 for(const [i,p] of d.runs[0].arms.entries()){const a=d.runs.flatMap(r=>r.arms[i].pruning),known=a.filter(v=>v.selectedCosine!==null),y=125+i*75;bars+=t(24,y+24,p.policy,17,true);
 if(known.length){const v=mean(known.map(x=>x.selectedCosine));bars+=`<rect x="280" y="${y}" width="380" height="30" fill="#eee"/><rect x="280" y="${y}" width="${380*v}" height="30" fill="#325b70"/>`+t(670,y+22,v.toFixed(3),16,true)+t(280,y+49,known.length+"/"+a.length+" known pairs",14);}
 else bars+=t(280,y+23,"Not sampled",17);
 bars+=t(760,y+23,a.reduce((s,v)=>s+v.edgeCount,0),19,true);}
 bars+=t(24,373,"Edge removals are summed across proposals, not unique edges or changed encoded sentences.",15)+t(24,392,"Cosines measure the existing embedding proxy, not human confusion probabilities.",14)+end;
 let mat=start(390,"Scope-matched local semantic minus local random differences","All four seed pairs and equal-weight mean, in percentage points.");
 mat+=t(24,34,"Local semantic minus local random",24,true)+t(24,60,"Held-out proxy differences, percentage points; all locked slots included",16);
 const rows=d.runs.map(r=>[0,1].map(w=>[0,1,2,3].map(k=>100*(mean(r.arms[2].finalists.map(f=>f.delta[w][k]))-mean(r.arms[1].finalists.map(f=>f.delta[w][k]))))));
 const avg=[0,1].map(w=>[0,1,2,3].map(k=>mean(rows.map(v=>v[w][k]))));
 for(const [k,name] of ["Coherence","Recall distinctiveness","Semantic distinctiveness","Homophone exposure"].entries()){const x=190+k*200;mat+=t(x,91,name,14,true)+t(x,112,"256 bits",13)+t(x+92,112,"264 bits",13);}
 for(const [i,r] of [...rows,avg].entries()){const y=125+i*43;mat+=t(24,y+26,i===4?"Seed mean":"Seed "+(i+1),16,i===4);for(let k=0;k<4;k++)for(let w=0;w<2;w++){const v=r[w][k],x=190+k*200+w*92,n=Math.abs(v).toFixed(2);mat+=`<rect x="${x}" y="${y}" width="92" height="39" fill="${n==='0.00'?'#eee':(k===3?-v:v)>0?'#d5e5e9':'#f0e2d5'}" stroke="white"/>`+t(x+14,y+25,n==='0.00'?n:(v<0?"−":"+")+n,16,true);}}
 mat+=t(24,367,"Lower homophone exposure is favorable; other proxies are higher-is-better. No human-memory inference.",15)+end;
 return {"glimmerfable-local-pruning-targets.svg":bars,"glimmerfable-local-pruning-deltas.svg":mat};
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('local-semantic-results-v1.json',root),'utf8'));
for(const [name,svg] of Object.entries(figures(d))){const p=new URL('figures/'+name,root);if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);}
