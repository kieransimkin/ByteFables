import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const figure=d=>{
 const text=(x,y,v,size=14,b=false)=>`<text x="${x}" y="${y}" font-size="${size}"${b?' font-weight="700"':''}>${v}</text>`;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 610" role="img" aria-label="Profile feature contributions dominate paired RMS changes; story penalties unchanged"><title>Coherence component magnitudes on fresh panel D</title><rect width="1000" height="610" fill="white"/><g font-family="Arial,sans-serif" fill="#172735">`+text(24,34,"Profile/action features dominate coherence changes",24,true)+text(24,62,"Root-mean-square paired contribution changes (percentage points), fresh D");
 const x=240,scale=280;
 for(const v of [0,.5,1,1.5,2,2.5])s+=`<path d="M${x+v*scale} 100V480" stroke="#e1e7e9"/>`+text(x+v*scale-7,92,String(v),12);
 for(const [i,[key,label]] of [["profiles","Actor/action profiles"],["form","Sentence form"],["lexical","Lexical markers"],["rhythm","Rhythm"],["words","Learned words"],["duplicatePenalty","Duplicate penalty"],["fragmentPenalty","Fragment penalty"],["bigramPenalty","Bigram penalty"]].entries()){
  const y=111+i*46;s+=text(24,y+15,label,14,true);
  for(const [j,w] of [32,33].entries()){
   const v=d.summary[w][key].fresh.rmsB*100;
   s+=`<rect x="${x}" y="${y+j*17}" width="${(v*scale).toFixed(2)}" height="12" fill="${j?'#a36d2d':'#235f59'}"/>`+text(x+v*scale+5,y+j*17+11,v.toFixed(3),12);
  }
 }
 s+=`<rect x="24" y="502" width="13" height="13" fill="#235f59"/>`+text(44,514,"256-bit")+`<rect x="158" y="502" width="13" height="13" fill="#a36d2d"/>`+text(178,514,"264-bit")+text(24,548,"All three penalty contribution deltas are zero on all four panels.",15,true)+text(24,575,"RMS magnitudes are not variance shares; components covary.",14)+text(24,596,"Source: coherence-feature-decomposition-results-v1.json; run 52668941312.",12);
 return s+"</g></svg>\n";
};
const root=new URL('../',import.meta.url),d=JSON.parse(readFileSync(new URL('coherence-feature-decomposition-results-v1.json',root),'utf8')),p=new URL('figures/glimmerfable-coherence-feature-decomposition-results.svg',root),svg=figure(d);
if(process.argv.includes('--check'))assert.equal(readFileSync(p,'utf8'),svg);else writeFileSync(p,svg);
