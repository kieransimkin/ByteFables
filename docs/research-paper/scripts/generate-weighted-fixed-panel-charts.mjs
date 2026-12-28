import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function figures(d){
 const start=(h,title,desc)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${h}" width="1000" height="${h}" role="img" aria-labelledby="t d"><title id="t">${title}</title><desc id="d">${desc}</desc><rect width="1000" height="${h}" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`,t=(x,y,s,z=16,b=false,a="")=>`<text x="${x}" y="${y}" font-size="${z}" ${b?'font-weight="700"':''} ${a}>${s}</text>`,end="</g></svg>\n";
 const finalists=d.models.filter(x=>x.role==="weighted-search-finalist"),n=finalists.length;
 const names=["Coherence","Recall distinctiveness","Semantic distinctiveness"];
 let bar=start(350,"Number of finalists improving each proxy","At 256 bits, ten of eleven improve recall distinctiveness and none improve semantic distinctiveness. At 264 bits, nine improve recall and seven improve semantic distinctiveness.");
 bar+=t(24,35,"Common panel: recall gain, semantic trade-off",24,true)+t(24,60,"Number of 11 distinct finalists improving over frozen NubFable Compact23",16);
 for(let k=0;k<3;k++){
  const y=95+k*72;bar+=t(24,y+29,names[k],16,true);
  for(let w=0;w<2;w++){
   const count=finalists.filter(m=>m.delta[w][k]>1e-12).length,x=280+w*340,ww=240*count/n;
   bar+=`<rect x="${x}" y="${y+9}" width="240" height="28" fill="#eeeeee"/>`;
   if(ww)bar+=`<rect x="${x}" y="${y+9}" width="${ww}" height="28" fill="#325b70"/>`;
   bar+=t(x+250,y+29,count+" / "+n,16,true)+t(x,y+3,w===0?"256 bits":"264 bits",13);
  }
 }
 bar+=t(24,328,"64 fresh public fixtures per width and model; finalist counts are descriptive, not independent trials.",15)+end;
 let mat=start(755,"Paired mean changes for all thirteen locked models","Both frozen baselines and all eleven distinct finalists, all three proxies and both widths.");
 mat+=t(24,35,"Common panel: every locked candidate",24,true)+t(24,60,"Percentage-point differences relative to Compact23; 64 fixtures per width",16);
 for(let k=0;k<3;k++){const x=248+k*240;mat+=t(x+108,93,names[k],15,true,'text-anchor="middle"')+t(x+54,116,"256",14,false,'text-anchor="middle"')+t(x+162,116,"264",14,false,'text-anchor="middle"');}
 for(const [i,m] of d.models.entries()){const y=128+i*43;mat+=t(24,y+26,i<2?m.role:m.id.slice(0,8),16,i<2);for(let k=0;k<3;k++)for(let w=0;w<2;w++){const v=m.delta[w][k]*100,x=248+k*240+w*108,a=Math.abs(v).toFixed(2);mat+=`<rect x="${x}" y="${y}" width="108" height="39" fill="${a==='0.00'?'#eee':v>0?'#d5e5e9':'#f0e2d5'}" stroke="white"/>`+t(x+54,y+25,a==='0.00'?a:(v<0?'−':'+')+a,16,true,'text-anchor="middle"');}}
 mat+=t(24,719,"Positive values improve the proxy; negative values worsen it.",15)+t(24,742,"No human-memory evidence or promotion decision; all 13 models retained.",15)+end;
 return {"glimmerfable-common-panel-improvements.svg":bar,"glimmerfable-common-panel-deltas.svg":mat};
}
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('weighted-fixed-panel-results-v1.json',root),'utf8'));
for(const [name,svg] of Object.entries(figures(d))){const p=new URL('figures/'+name,root);if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);}
