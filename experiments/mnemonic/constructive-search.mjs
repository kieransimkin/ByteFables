// Opt-in constructive search over independently recognised 32-bit checksum
// programs and their exact declared language resources. Public research.
import { corpusFounders } from './corpus-source-packs.mjs';
import { constructionVariants } from './prefix-bands.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
export function constructiveCatalogue(pack){
 if(pack?.schema!=='BFL-corpus-packs/1')throw Error('Constructive search requires a valency pack');
 const variants=constructionVariants(),rows=[];
 for(const founder of corpusFounders(pack)){
  for(const variant of variants){
   const syntax=pack.profiles.find(p=>p.id===founder.id)?.syntax,compact=Boolean(syntax),max=syntax==='caption-v1'?2:compact?6:5;
   for(const cap of new Set(variant.id==='local-spread'?[compact?2:3,max]:[max])){
    rows.push({id:founder.id+'-'+variant.id+'-'+cap,family:variant.family,mode:founder.mode,genes:null,build(){
     const g=founder.build();
     for(const story of g.resources.stories)for(const state of story.states)for(const edge of state.edges)edge.maxWords=cap;
     g.program=copy(variant.program);
     return g;
    }});
   }
  }
 }
 return rows;
}
export function switchConstruction(genome,rand){
 const out=copy(genome),variants=constructionVariants();
 out.program=copy(variants[rand(variants.length)].program);
 return out;
}
export function rotateWordRanks(genome,rand){
 const out=copy(genome),edges=out.resources.sentences.flatMap(s=>Object.values(s.graph.nodes).flatMap(n=>n.edges)).filter(e=>e.words.length>1);
 if(!edges.length)return out;
 const e=edges[rand(edges.length)],n=1+rand(e.words.length-1);
 e.words=[...e.words.slice(n),...e.words.slice(0,n)];
 return out;
}
export function pruneWordRanks(genome,rand){
 const out=copy(genome),edges=out.resources.sentences.flatMap(s=>Object.values(s.graph.nodes).flatMap(n=>n.edges)).filter(e=>e.words.length>2);
 if(!edges.length)return out;
 const e=edges[rand(edges.length)],n=Math.max(1,Math.floor(e.words.length/8)),start=rand(e.words.length);
 const excluded=new Set(Array.from({length:n},(_,i)=>(start+i)%e.words.length));
 e.words=e.words.filter((_,i)=>!excluded.has(i));
 return out;
}
export function changeWordBudget(genome,rand){
 const out=copy(genome),edges=out.resources.stories.flatMap(s=>s.states.flatMap(state=>state.edges));
 if(edges.length){const edge=edges[rand(edges.length)],compact=edge.grammar.includes('-compact-');edge.maxWords=compact?2+rand(5):3+rand(3);}
 return out;
}
