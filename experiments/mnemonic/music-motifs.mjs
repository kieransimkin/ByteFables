// Music corpus -> reviewed lexical proposal policy. No lyrics are
// concatenated as free text, no runtime site access, no automatic promotion.
import {createHash} from 'node:crypto';
import {canonicalJSON} from './functional-ir.mjs';
const allowed='mangoes bananas pears frogs bugs ponds streams brooks lakes pools logs rocks reeds seeds wings cardigans candles stars moons diamonds clouds rainbows shadows snowflakes bells drums guitars fiddles spoons dishes clocks sheep lambs ducks snakes bats snails weasels monkeys cats dogs mice cows horses bees butterflies birds feathers petals posies puddles flowers trees leaves roses carrots apples oranges berries strawberries marshmallows crackers biscuits cakes chocolates sweets hats shoes boots trainers gloves headphones turntables records basslines beats breakbeats speakers synthesisers lights lasers strobes balloons ribbons glowsticks discs mirrors baskets cups kettles plates toys dolls puppets robots rockets cars bicycles buses trains boats ships bridges crowns pennies coins dreams songs melodies rhythms harmonies sparks flames fireworks lanterns torches rivers mountains hills waves oceans shells beaches sand castles cities gardens meadows fields windows doors keys books maps letters postcards screens phones chargers cables buttons chips sausages sandwiches toast butter cheese chocolate candy clay glitter gold silver dust grains threads needles spools bricks walls ladders wheels chains ropes magnets'.split(' ');
const modifiers='golden silver emerald purple pink blue green yellow red bright tiny giant little shiny fluffy sparkly sparkling glowing muddy snowy icy wooden velvet wobbly colourful crunchy juicy gooey mossy speckled silly happy dancing musical neon'.split(' ');
const verbs=['imagined','sketched','photographed','remembered'];
const hash=x=>createHash('sha256').update(canonicalJSON(x)).digest('hex');
export function musicPolicy(base,corpus){
 if(corpus?.schema!=='BFL-music-corpus/0'||!Array.isArray(corpus.pages)||!corpus.pages.length||corpus.errors?.length!==0||corpus.pagesDiscovered!==corpus.pages.length)throw Error('Incomplete music snapshot');
 const seen=new Set(),byWord=new Map();
 for(const p of corpus.pages){
  if(typeof p.url!=='string'||!p.url.startsWith('https://kieransimkin.co.uk/')||seen.has(p.url)||!['Kieran Simkin','Bass Ben & Friends'].includes(p.artist))throw Error('Invalid music page');
  seen.add(p.url);
  for(const [kind,map] of [['title',p.titleWords],['lyrics',p.lyricWords]]){
   if(!map||typeof map!=='object'||Array.isArray(map))throw Error('Invalid music words');
   for(const [w,n] of Object.entries(map)){
    if(!/^[a-z]{2,64}$/.test(w)||!Number.isSafeInteger(n)||n<1)throw Error('Invalid source count');
    if(!byWord.has(w))byWord.set(w,[]);
    byWord.get(w).push({url:p.url,artist:p.artist,kind,count:n});
   }
  }
 }
 const objects=[...new Set(allowed)].filter(w=>byWord.has(w)).sort(),adjectives=modifiers.filter(w=>byWord.has(w)&&!base.modifiers.includes(w)&&!objects.includes(w)).sort();
 if(!objects.length)throw Error('No reviewed music objects found');
 // Preserve original groups, but remove any new modifier that overlaps
 // an existing target. Otherwise deterministic grammar roots collide.
 const usedObjects=new Set(base.groups.flatMap(g=>g.objects));
 const safeMods=adjectives.filter(w=>!usedObjects.has(w));
 const priorVerbs=new Set(base.groups.flatMap(g=>g.verbs));
 if(verbs.some(v=>priorVerbs.has(v)))throw Error('Music action overlaps');
 const policy={...base,groups:[...base.groups,{id:'music-motifs',verbs,objects:objects.filter(w=>!base.modifiers.includes(w))}],modifiers:[...base.modifiers,...safeMods]};
 if(!policy.groups.at(-1).objects.length)throw Error('Empty music group');
 const evidence=Object.fromEntries([...new Set([...policy.groups.at(-1).objects,...safeMods])].sort().map(w=>[w,byWord.get(w)]));
 return {policy,audit:{schema:'BFL-music-motif-audit/0',corpusSha256:hash(corpus),policySha256:hash(policy),objects:policy.groups.at(-1).objects,modifiers:safeMods,evidence,unreviewedWordCount:byWord.size-Object.keys(evidence).length,warning:'Authored lexical allowlist, not automatic semantic acceptance. New words outside the list remain research candidates.'}};
}
