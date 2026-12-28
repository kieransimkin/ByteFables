import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function figures(d){
 const t=(x,y,v,z=16,b=false)=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''}>${v}</text>`;
 const begin=(h,title)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${h}" role="img" aria-label="${title}"><title>${title}</title><rect width="1000" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`;
 const end="</g></svg>\n";
 let b=begin(430,"Native encoding disruption by layout")+t(24,34,"Native checksum-last reduces remapping",24,true)+t(24,60,"Normalized token edit distance; non-incumbent means, four seeds",16)+t(340,99,"Prefix",16,true)+t(665,99,"Suffix",16,true);
 for(const [i,p] of d.mapping.entries())for(const [j,v] of p.distances.entries()){const y=115+i*90+j*40;b+=t(24,y+22,p.policy+" · "+(256+j*8),15,j===0);for(const [k,n] of v.entries()){const x=340+325*k;b+=`<rect x="${x}" y="${y}" width="245" height="27" fill="#eee"/><rect x="${x}" y="${y}" width="${245*n}" height="27" fill="${k?'#325b70':'#92aab6'}"/>`+t(x+252,y+20,(n*100).toFixed(1)+"%",14,true);}}
 b+=t(24,402,"All new-genome outputs changed; reduced edit magnitude, not exact recovery across versions.",15)+end;
 let q=begin(390,"Native placement quality proxy changes")+t(24,34,"Quality proxy changes are mixed",24,true)+t(24,60,"Suffix minus prefix; 17 distinct descendant pairs, percentage points",16);
 const names=["Coherence","Recall distinctiveness","Semantic distinctiveness"],mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
 for(const [k,name] of names.entries()){const y=108+k*85;q+=t(24,y+23,name,17,true);for(let w=0;w<2;w++){const v=mean(d.pairs.slice(1).map(p=>p.delta[w][k]))*100,x=380+w*300;const dx=200*v;q+=t(x-100,y-4,w?'264 bits':'256 bits',14)+`<path d="M${x} ${y}v37" stroke="#888"/><rect x="${x+Math.min(dx,0)}" y="${y+7}" width="${Math.abs(dx)}" height="23" fill="${v>=0?'#325b70':'#b9885e'}"/>`+t(x+110,y+24,(v>=0?'+':'')+v.toFixed(3),15,true);}}
 q+=t(24,376,"Descriptive paired proxy means, not independent human-memory trials or promotion.",15)+end;
 return {"glimmerfable-native-layout-stability.svg":b,"glimmerfable-native-layout-quality.svg":q};
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('native-suffix-panel-results-v1.json',root),'utf8'));
for(const [name,svg] of Object.entries(figures(d))){const p=new URL('figures/'+name,root);if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);}
