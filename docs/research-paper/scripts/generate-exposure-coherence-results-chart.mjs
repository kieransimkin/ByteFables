import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const t=(x,y,s,z=14,b=false)=>`<text x="${x}" y="${y}" font-size="${z}"${b?' font-weight="700"':''}>${s}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 595" role="img" aria-label="Coherence guard assessment: semantic gains, coherence changes and joint success"><title>Coherence safeguards do not consistently transfer to held-out stories</title><rect width="1100" height="595" fill="white"/><g font-family="Arial,Helvetica,sans-serif" fill="#172735">`+t(24,34,"Coherence safeguards do not consistently transfer",24,true)+t(24,62,"Held-out mean change versus reference (percentage points); eight seeds per policy");
 const zero=380,scale=1060;
 for(const v of [-.1,0,.1,.2,.3,.4,.5])s+=`<path d="M${zero+v*scale} 105V423" stroke="${v===0?'#84949a':'#e1e7e9'}"/>`+t(zero+v*scale-12,96,v.toFixed(1),12);
 s+=t(970,96,"Joint / 8",13,true);
 for(const [i,[arm,r]] of Object.entries(d.summary.byArm).entries()){
 const y=114+i*78;
 s+=t(24,y+28,arm,15,true);
 const values=[["32","nativeDelta","#235f59"],["33","nativeDelta","#4d8d85"],["32","coherenceDelta","#9b652d"],["33","coherenceDelta","#c69b6a"]];
 for(const [j,[w,k,color]] of values.entries()){
 const v=r.byWidth[w][k]*100,xx=zero+v*scale,yy=y+j*15;
 s+=`<rect x="${Math.min(xx,zero).toFixed(2)}" y="${yy}" width="${Math.abs(v*scale).toFixed(2)}" height="11" fill="${color}"/>`+t(v<0?xx-49:xx+5,yy+10,v.toFixed(3),12);
 }
 s+=t(990,y+28,r.bothObjectives+"/8",14,true);
 }
 const legend=[["#235f59","Semantic 256"],["#4d8d85","Semantic 264"],["#9b652d","Coherence 256"],["#c69b6a","Coherence 264"]];
 for(const [j,[col,label]] of legend.entries()){const x=24+j*235;s+=`<rect x="${x}" y="440" width="13" height="13" fill="${col}"/>`+t(x+19,452,label);}
 s+=t(24,481,"Joint success: positive semantic change and nonnegative coherence at both widths.",15,true)+t(24,508,"All guards reduce mean 264-bit coherence loss; none removes it.",15)+t(24,535,"Retained reference contributes zero. Coherence is a model proxy, not a human outcome.",14)+t(24,563,"Source: exposure-coherence-results-v1.json; run 52664209757.",13);
 return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('exposure-coherence-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-exposure-coherence-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
