// Deterministic, compact, corpus-derived embeddings for offline reward scoring.
// WordNet senses are pooled, not contextually disambiguated. OOV is explicit.
export function validateSemanticEmbeddings(table){
 if(table?.schema!=='BFL-semantic-embeddings/0'||table.method!=='wordnet-verbnet-idf-signed-random-indexing-v0'||table.dimension!==64||table.scale!==127||!table.vectors||typeof table.vectors!=='object'||Array.isArray(table.vectors)||!table.provenance||typeof table.provenance!=='object')throw Error('Invalid semantic embedding manifest');
 const words=Object.keys(table.vectors);
 if(!words.length||words.length>50000||table.provenance.embeddedCount!==words.length||!Number.isSafeInteger(table.provenance.vocabularyCount)||table.provenance.vocabularyCount<words.length||table.provenance.vocabularyCount>50000)throw Error('Invalid embedding counts');
 for(const word of words){
  const v=table.vectors[word];
  if(!/^[a-z]{1,64}$/.test(word)||!Array.isArray(v)||v.length!==64||v.some(x=>!Number.isInteger(x)||x< -127||x>127)||!v.some(x=>x!==0))throw Error('Invalid semantic vector');
 }
 return table;
}
const wordsOf=text=>text.toLowerCase().match(/[a-z]+/g)??[];
export function semanticCoverage(table,text){
 const words=wordsOf(text);
 return {tokens:words.length,covered:words.filter(w=>Object.hasOwn(table.vectors,w)).length};
}
const cosine=(a,b)=>{
 let ab=0,aa=0,bb=0;
 for(let i=0;i<a.length;i++){ab+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}
 return aa&&bb?Math.max(-1,Math.min(1,ab/Math.sqrt(aa*bb))):0;
};
export function semanticFeatures(table,text){
 const words=wordsOf(text),n=words.length||1,dim=table.dimension,scale=table.scale;
 const vs=words.map(w=>Object.hasOwn(table.vectors,w)?table.vectors[w]:null),known=vs.filter(v=>v!==null);
 const f=Object.create(null);
 f['sem:coverage']=known.length/n;
 f['sem:missing']=1-f['sem:coverage'];
 // Mean-pooled signed projection and absolute dispersion. Unknown words
 // have zero contribution; coverage makes absence of evidence explicit.
 const mean=Array(dim).fill(0),spread=Array(dim).fill(0);
 for(const v of known)for(let j=0;j<dim;j++)mean[j]+=v[j]/scale/n;
 for(const v of known)for(let j=0;j<dim;j++)spread[j]+=Math.abs(v[j]/scale-mean[j])/n;
 for(let j=0;j<dim;j++)f['sem:mean:'+j]=mean[j];
 f['sem:dispersion']=spread.reduce((s,x)=>s+x,0)/dim;
 let adj=0,adjN=0,contrast=0,min=1,max=-1;
 for(let i=1;i<vs.length;i++)if(vs[i-1]&&vs[i]){
  const c=cosine(vs[i-1],vs[i]);adj+=c;adjN++;contrast+=Math.abs(c);
  min=Math.min(min,c);max=Math.max(max,c);
 }
 f['sem:adjacentMean']=adjN?adj/adjN:0;f['sem:adjacentAbs']=adjN?contrast/adjN:0;
 f['sem:adjacentMin']=adjN?min:0;f['sem:adjacentMax']=adjN?max:0;
 f['sem:adjacentCoverage']=adjN/Math.max(1,vs.length-1);
 f['sem:firstLast']=vs.length>1&&vs[0]&&vs.at(-1)?cosine(vs[0],vs.at(-1)):0;
 return f;
}
