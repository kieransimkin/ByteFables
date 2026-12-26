// Public, reviewed baselines and role-scoped rejections for source experiments.
import { founderCatalogue } from './functional-founders.mjs';
import { reviewedAbsurdVocabulary,reviewedDiligentVocabulary,sourceReview } from './reviewed-source.mjs';
const vocabulary=new Set();
for(const row of founderCatalogue())for(const s of row.build().resources.sentences)for(const node of Object.values(s.graph.nodes))for(const e of node.edges)for(const w of e.words)vocabulary.add(w);
console.log(JSON.stringify({schema:'BFL-source-pack-input/0',absurd:reviewedAbsurdVocabulary(),diligent:reviewedDiligentVocabulary(),vocabulary:[...vocabulary].sort(),
 rejected:sourceReview().decisions.filter(r=>r.decision==='reject').map(({tag,word})=>({tag,word}))}));
