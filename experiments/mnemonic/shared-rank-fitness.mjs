// Research-only rank coupling. Synthetic fixtures, never a new encoder.
import assert from 'node:assert/strict';
import {compareEncodings} from './encoding-stability.mjs';
import {correlation} from './panel-transfer-diagnostic.mjs';
export const DOMAIN='BFL-shared-rank-fitness/1';
export const PANELS=Object.freeze(['development','assessment']);
export const WIDTHS=Object.freeze([32,33]);
export const PER_WIDTH=32;
export function fixtures(panel,hash){
 assert.ok(PANELS.includes(panel));
 return WIDTHS.flatMap(w=>Array.from({length:PER_WIDTH},(_,i)=>{
  const k=DOMAIN+':'+panel+':'+w+':'+i;
  return (hash(k)+hash(k+':extra')).slice(0,2*w);
 }));
}
export function sharedTag(payload,hash){
 assert.match(payload,/^(?:[a-f0-9]{64}|[a-f0-9]{66})$/);
 return hash(DOMAIN+':tag:'+payload).slice(0,8);
}
export function rankProbe(codec,payload,tag){
 assert.match(payload,/^(?:[a-f0-9]{64}|[a-f0-9]{66})$/);assert.match(tag,/^[a-f0-9]{8}$/);
 const size=BigInt(payload.length/2),frame=BigInt('0x'+payload+tag);
 const words=codec.run('wordsFor',[size]).value;assert.equal(words,size===32n?23n:24n);
 const rank=codec.run('mapRank',[size,frame]).value;assert.ok(typeof rank==='bigint'&&rank>=0n);
 const out=codec.run('mixUnrank',[words,rank]).value;assert.equal(out.tag,'some');
 assert.deepEqual(codec.run('mixRank',[words,out.value]).value,{tag:'some',value:rank});
 assert.deepEqual(codec.run('unmapRank',[size,rank]).value,{tag:'some',value:frame});
 assert.equal(out.value.trim().split(/\s+/).length,Number(words));
 return {rank,text:out.value};
}
export function nativeProbe(codec,payload){
 const tag=codec.run('checksum',[payload]).value;
 const out=rankProbe(codec,payload,tag);
 assert.deepEqual(codec.run('encode',[payload]).value,{tag:'some',value:out.text});
 assert.deepEqual(codec.run('decode',[out.text]).value,{tag:'some',value:payload});
 return out;
}
const mean=xs=>xs.reduce((s,x)=>s+x,0)/xs.length;
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const variance=xs=>{const a=mean(xs);return xs.reduce((s,x)=>s+(x-a)**2,0)/(xs.length-1);};
const corr=(a,b)=>a.length<2||a.every(x=>x===a[0])||b.every(x=>x===b[0])?null:correlation(a,b);
export function summarize(rows){
 assert.equal(rows.length,PER_WIDTH);
 for(const r of rows){
  for(const k of ['nativeReference','nativeCandidate','sharedReference','sharedCandidate'])assert.ok(unit(r[k]));
  for(const k of ['nativeDistance','sharedDistance'])assert.ok(unit(r[k]));
 }
 const native=rows.map(r=>r.nativeCandidate-r.nativeReference),shared=rows.map(r=>r.sharedCandidate-r.sharedReference);
 const nv=variance(native),sv=variance(shared);
 return {n:rows.length,nativeMean:mean(native),sharedMean:mean(shared),nativeVariance:nv,sharedVariance:sv,varianceRatio:nv>0?sv/nv:null,nativeDistance:mean(rows.map(r=>r.nativeDistance)),sharedDistance:mean(rows.map(r=>r.sharedDistance)),nativePositive:native.filter(x=>x>0).length,sharedPositive:shared.filter(x=>x>0).length,sharedUnchanged:rows.filter(r=>r.sharedDistance===0).length};
}
export function distances(nativeRef,nativeCandidate,sharedRef,sharedCandidate){
 assert.equal(sharedRef.rank,sharedCandidate.rank,'Shared allocation differs');
 return {nativeDistance:compareEncodings(nativeRef.text,nativeCandidate.text).normalizedDistance,sharedDistance:compareEncodings(sharedRef.text,sharedCandidate.text).normalizedDistance};
}
export function summarizePool(rows){
 assert.ok(rows.length);
 return Object.fromEntries(WIDTHS.map(w=>{
  const d=rows.map(r=>r.byPanel.development[w]),a=rows.map(r=>r.byPanel.assessment[w]);
  const get=(rs,k)=>rs.map(r=>r[k]),dn=get(d,'nativeMean'),ds=get(d,'sharedMean'),an=get(a,'nativeMean'),as=get(a,'sharedMean');
  const group=(rs)=>{const n=mean(get(rs,'nativeVariance')),s=mean(get(rs,'sharedVariance'));return {nativeMean:mean(get(rs,'nativeMean')),sharedMean:mean(get(rs,'sharedMean')),meanNativeVariance:n,meanSharedVariance:s,pooledVarianceRatio:n>0?s/n:null,nativeDistance:mean(get(rs,'nativeDistance')),sharedDistance:mean(get(rs,'sharedDistance')),sharedUnchanged:get(rs,'sharedUnchanged').reduce((x,y)=>x+y,0),observations:rs.length*PER_WIDTH};};
  return [w,{candidates:rows.length,development:group(d),assessment:group(a),nativeDevelopmentToNativeAssessment:corr(dn,an),sharedDevelopmentToNativeAssessment:corr(ds,an),sharedDevelopmentToSharedAssessment:corr(ds,as),localToNativeAssessment:corr(rows.map(r=>r.localGain),an),sharedNativeAssessmentMeanGap:mean(as.map((x,i)=>x-an[i]))}];
 }));
}
