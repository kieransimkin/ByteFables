// Experimental public/synthetic-data-only research. Not a production secret backup.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PROFILE_PACK_IDS, profileDefinition } from './profiles.mjs';
import { compileCountedGrammar } from './counted-grammar.mjs';
import { CONDITIONAL_PACK_IDS, graphDefinition } from './conditional-profiles.mjs';
import { makeAlternatingPack, planMachine, unrankMachineStory, rankMachineStory } from './alternating.mjs';
import { PHONETIC_PACK_IDS, getPronunciationPack } from './phonetic.mjs';

export function compile(id, roles, templates) {
  if (!/^[a-z0-9-]+$/.test(id)) throw Error("Bad pack id");
  const dict = new Map();
  for (const [name,words] of Object.entries(roles)) {
    if (!words.length || words.some(w=>! /^[a-z]+$/.test(w)) || new Set(words).size!==words.length) throw Error("Invalid dictionary: "+name);
    dict.set(name,{words:[...words],indices:new Map(words.map((w,i)=>[w,i]))});
  }
  const rows = templates.map(t=>{
    const parts=t.split(" ").map(p=>{
      if(p.startsWith("@")) {const d=dict.get(p.slice(1));if(!d)throw Error("Unknown role: "+p);return {words:d.words,indices:d.indices};}
      if(!/^[a-z]+$/.test(p)) throw Error("Bad literal");
      return {words:[p],indices:new Map([[p,0]])};
    });
    return {parts,words:parts.length,capacity:parts.reduce((n,p)=>n*BigInt(p.words.length),1n)};
  });
  if(!rows.length)throw Error("Empty grammar");
  for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++){
    const a=rows[i],b=rows[j];
    if(a.words===b.words && a.parts.every((p,k)=>p.words.some(w=>b.parts[k].indices.has(w)))) throw Error("Ambiguous grammar rows "+i+"/"+j);
  }
  return {id,rows};
}

export function plan(pack,bits){
  if(pack.machine)return planMachine(pack,bits);
  if(!Number.isSafeInteger(bits)||bits<1||bits>2144)throw Error("Bad frame size");
  const target=1n<<BigInt(bits), counts=[1n];let capacity=0n;
  for(let w=1;w<=1024;w++){
    let c=0n;
    for(const row of pack.rows)if(row.words<=w)c+=row.capacity*counts[w-row.words];
    counts.push(c);capacity+=c;
    if(capacity>=target)return {pack,bits,target,counts,capacity,maxWords:w};
  }
  throw Error("Insufficient grammar capacity");
}

export function unrankStory(p,rank){
  if(p.pack.machine)return unrankMachineStory(p,rank);
  if(typeof rank!=="bigint"||rank<0n||rank>=p.capacity)throw Error("Rank out of bounds");
  let remaining=1;
  while(rank>=p.counts[remaining]){rank-=p.counts[remaining];remaining++;}
  const sentences=[];
  while(remaining){
    let chosen=false;
    for(const row of p.pack.rows){
      if(row.words>remaining)continue;
      const tails=p.counts[remaining-row.words],block=row.capacity*tails;
      if(rank>=block){rank-=block;continue;}
      let n=rank/tails;rank%=tails;
      const words=row.unrankWords?row.unrankWords(n):Array(row.words);
      if(!row.unrankWords)for(let i=row.parts.length-1;i>=0;i--){
        const part=row.parts[i],radix=BigInt(part.words.length);
        words[i]=part.words[Number(n%radix)];n/=radix;
      }
      const sentence=words.join(" ");
      sentences.push(sentence[0].toUpperCase()+sentence.slice(1)+".");
      remaining-=row.words;chosen=true;break;
    }
    if(!chosen)throw Error("Internal rank failure");
  }
  return sentences.join(" ");
}

export function rankStory(p,story){
  if(p.pack.machine)return rankMachineStory(p,story);
  if(typeof story!=="string"||story.length>65536||!story.endsWith("."))throw Error("Invalid story");
  const sentences=story.slice(0,-1).split(". ").map(s=>{
    if(!/^[A-Z][a-z]*(?: [a-z]+)*$/.test(s))throw Error("Noncanonical sentence");
    return (s[0].toLowerCase()+s.slice(1)).split(" ");
  });
  let remaining=sentences.reduce((n,s)=>n+s.length,0);
  if(!remaining||remaining>p.maxWords)throw Error("Word count out of bounds");
  let rank=0n;
  for(let w=1;w<remaining;w++)rank+=p.counts[w];
  for(const words of sentences){
    let chosen=false;
    for(const row of p.pack.rows){
      if(row.words>remaining)continue;
      const tails=p.counts[remaining-row.words];
      if(row.words!==words.length){rank+=row.capacity*tails;continue;}
      let n;
      if(row.rankWords)n=row.rankWords(words);
      else if(words.every((w,i)=>row.parts[i].indices.has(w))){
        n=0n;for(let i=0;i<words.length;i++)n=n*BigInt(row.parts[i].words.length)+BigInt(row.parts[i].indices.get(words[i]));
      }else n=null;
      if(n===null){rank+=row.capacity*tails;continue;}
      rank+=n*tails;remaining-=row.words;chosen=true;break;
    }
    if(!chosen)throw Error("No matching grammar row");
  }
  if(remaining!==0||rank>=p.capacity)throw Error("Rank out of bounds");
  return rank;
}

export function encodeRank(p,x){
  if(typeof x!=="bigint"||x<0n||x>=p.target)throw Error("Frame integer out of bounds");
  return unrankStory(p,x*p.capacity/p.target);
}

export function decodeRank(p,story){
  const r=rankStory(p,story),x=(r*p.target+p.capacity-1n)/p.capacity;
  if(x>=p.target||x*p.capacity/p.target!==r)throw Error("Unused story rank");
  return x;
}

const pilot = {
  "adj": [
    "angry",
    "ancient",
    "awake",
    "bald",
    "bitter",
    "black",
    "blue",
    "brave",
    "bright",
    "brown",
    "busy",
    "calm",
    "cheerful",
    "chilly",
    "clumsy",
    "cold",
    "colourful",
    "confused",
    "crooked",
    "curious",
    "damp",
    "dark",
    "dizzy",
    "dry",
    "dusty",
    "eager",
    "empty",
    "enormous",
    "fierce",
    "filthy",
    "floppy",
    "foggy",
    "foolish",
    "fragile",
    "frantic",
    "fresh",
    "friendly",
    "fuzzy",
    "gentle",
    "giant",
    "golden",
    "graceful",
    "green",
    "grey",
    "grumpy",
    "happy",
    "hairy",
    "heavy",
    "hungry",
    "icy",
    "jealous",
    "joyful",
    "lazy",
    "little",
    "lonely",
    "loud",
    "lucky",
    "muddy",
    "nervous",
    "orange",
    "pale",
    "pink",
    "playful",
    "proud",
    "purple",
    "quiet",
    "red",
    "round",
    "rusty",
    "sad",
    "scared",
    "shiny",
    "short",
    "sleepy",
    "slippery",
    "slow",
    "small",
    "smoky",
    "soft",
    "sore",
    "spotted",
    "square",
    "sticky",
    "strange",
    "striped",
    "sunny",
    "sweet",
    "tall",
    "tame",
    "thirsty",
    "tiny",
    "tired",
    "tough",
    "warm",
    "weak",
    "wet",
    "white",
    "wild",
    "wise",
    "wooden",
    "yellow",
    "young"
  ],
  "subject": [
    "actors",
    "ants",
    "apes",
    "astronauts",
    "badgers",
    "bats",
    "bears",
    "beavers",
    "bees",
    "beetles",
    "bison",
    "builders",
    "bulls",
    "butterflies",
    "camels",
    "cats",
    "chefs",
    "chickens",
    "children",
    "chimps",
    "cobras",
    "cooks",
    "cows",
    "coyotes",
    "crabs",
    "cranes",
    "crickets",
    "crocodiles",
    "crows",
    "dancers",
    "deer",
    "dentists",
    "dogs",
    "dolphins",
    "donkeys",
    "dragons",
    "ducks",
    "eagles",
    "elephants",
    "elves",
    "farmers",
    "ferrets",
    "finches",
    "firefighters",
    "flamingos",
    "foxes",
    "frogs",
    "geckos",
    "ghosts",
    "goats",
    "gorillas",
    "gulls",
    "hamsters",
    "hares",
    "hawks",
    "hedgehogs",
    "herons",
    "horses",
    "hunters",
    "hyenas",
    "inventors",
    "jaguars",
    "jellyfish",
    "kangaroos",
    "kittens",
    "koalas",
    "lawyers",
    "lemurs",
    "leopards",
    "lions",
    "lizards",
    "lobsters",
    "magicians",
    "magpies",
    "moles",
    "monkeys",
    "moose",
    "moths",
    "mice",
    "nurses",
    "octopuses",
    "otters",
    "owls",
    "pandas",
    "parrots",
    "penguins",
    "pilots",
    "pirates",
    "plumbers",
    "ponies",
    "puppies",
    "rabbits",
    "raccoons",
    "rats",
    "ravens",
    "reindeer",
    "rhinos",
    "robins",
    "robots",
    "sailors",
    "seals",
    "sheep",
    "singers",
    "skunks",
    "sloths",
    "snails",
    "snakes",
    "sparrows",
    "spiders",
    "squirrels",
    "storks",
    "swans",
    "teachers",
    "tigers",
    "toads",
    "tortoises",
    "turkeys",
    "turtles",
    "unicorns",
    "vultures",
    "walruses",
    "wasps",
    "weasels",
    "whales",
    "witches",
    "wolves",
    "wombats",
    "wrestlers",
    "zebras"
  ],
  "object": [
    "acorns",
    "apples",
    "aprons",
    "armchairs",
    "arrows",
    "axes",
    "badges",
    "bags",
    "balloons",
    "bananas",
    "baskets",
    "baths",
    "beans",
    "bells",
    "belts",
    "benches",
    "berries",
    "bikes",
    "biscuits",
    "blankets",
    "boats",
    "books",
    "boots",
    "bottles",
    "bowls",
    "boxes",
    "bricks",
    "brushes",
    "buckets",
    "buttons",
    "cabbages",
    "cakes",
    "candles",
    "canoes",
    "carpets",
    "carrots",
    "carts",
    "chains",
    "chairs",
    "chests",
    "clocks",
    "coats",
    "coins",
    "combs",
    "cookies",
    "crates",
    "crowns",
    "cups",
    "cushions",
    "drums",
    "eggs",
    "envelopes",
    "feathers",
    "fences",
    "flags",
    "flowers",
    "forks",
    "frames",
    "frisbees",
    "gloves",
    "grapes",
    "guitars",
    "hats",
    "helmets",
    "hooks",
    "jars",
    "jugs",
    "keys",
    "kites",
    "ladders",
    "lanterns",
    "leaves",
    "lemons",
    "letters",
    "logs",
    "mats",
    "medals",
    "mirrors",
    "mugs",
    "needles",
    "nets",
    "noodles",
    "notebooks",
    "onions",
    "oranges",
    "paddles",
    "parcels",
    "pears",
    "pebbles",
    "pencils",
    "pillows",
    "planks",
    "plates",
    "pots",
    "pumpkins",
    "purses",
    "quilts",
    "radios",
    "rings",
    "ropes",
    "rugs",
    "sacks",
    "sandals",
    "scarves",
    "shells",
    "shields",
    "shoes",
    "shovels",
    "socks",
    "spades",
    "spoons",
    "stools",
    "suitcases",
    "swords",
    "tables",
    "tents",
    "tickets",
    "tiles",
    "tomatoes",
    "tools",
    "torches",
    "towels",
    "toys",
    "trays",
    "trousers",
    "trumpets",
    "trunks",
    "umbrellas",
    "vases",
    "violins",
    "wallets",
    "wheels",
    "whistles",
    "windows"
  ],
  "trans": [
    "abandoned",
    "admired",
    "balanced",
    "battered",
    "borrowed",
    "broke",
    "brushed",
    "bumped",
    "buried",
    "carried",
    "caught",
    "chased",
    "chewed",
    "collected",
    "counted",
    "covered",
    "crushed",
    "decorated",
    "delivered",
    "dented",
    "discovered",
    "dragged",
    "dropped",
    "dusted",
    "examined",
    "found",
    "grabbed",
    "greeted",
    "guarded",
    "hammered",
    "handled",
    "hid",
    "hugged",
    "inspected",
    "juggled",
    "kicked",
    "kissed",
    "lifted",
    "lost",
    "moved",
    "nudged",
    "packed",
    "painted",
    "passed",
    "picked",
    "poked",
    "polished",
    "protected",
    "pulled",
    "punched",
    "pushed",
    "rattled",
    "rescued",
    "rolled",
    "rubbed",
    "saved",
    "scattered",
    "scratched",
    "shook",
    "shoved",
    "smashed",
    "smelled",
    "snapped",
    "sorted",
    "squeezed",
    "stacked",
    "stole",
    "stored",
    "stroked",
    "swallowed",
    "swept",
    "tapped",
    "tickled",
    "tipped",
    "tossed",
    "touched",
    "trapped",
    "twisted",
    "uncovered",
    "washed",
    "watched",
    "weighed",
    "wiped",
    "wrapped",
    "wrecked"
  ],
  "intrans": [
    "ambled",
    "arrived",
    "awoke",
    "barked",
    "blinked",
    "bounced",
    "bowed",
    "breathed",
    "burped",
    "camped",
    "cheered",
    "clapped",
    "climbed",
    "coughed",
    "crawled",
    "cried",
    "danced",
    "darted",
    "dived",
    "dozed",
    "dreamed",
    "drifted",
    "drooled",
    "fainted",
    "fell",
    "fled",
    "floated",
    "flew",
    "frowned",
    "galloped",
    "gasped",
    "giggled",
    "glared",
    "grinned",
    "groaned",
    "growled",
    "grumbled",
    "hid",
    "hissed",
    "hopped",
    "howled",
    "hurried",
    "jumped",
    "knelt",
    "laughed",
    "leapt",
    "limped",
    "listened",
    "loitered",
    "marched",
    "mumbled",
    "nodded",
    "napped",
    "panted",
    "paused",
    "peeped",
    "posed",
    "pranced",
    "raced",
    "rested",
    "roared",
    "rocked",
    "rolled",
    "rushed",
    "sang",
    "scampered",
    "screamed",
    "shivered",
    "sighed",
    "skipped",
    "slept",
    "slipped",
    "slithered",
    "smiled",
    "sneezed",
    "snored",
    "sobbed",
    "spun",
    "squinted",
    "staggered",
    "stared",
    "stayed",
    "stepped",
    "stopped",
    "strolled",
    "stumbled",
    "swam",
    "swooned",
    "trembled",
    "tripped",
    "tumbled",
    "vanished",
    "waited",
    "walked",
    "wandered",
    "waved",
    "wept",
    "whistled",
    "winked",
    "yawned",
    "yelled"
  ],
  "adverb": [
    "abruptly",
    "angrily",
    "awkwardly",
    "boldly",
    "bravely",
    "briefly",
    "calmly",
    "carefully",
    "cheerfully",
    "clumsily",
    "cautiously",
    "eagerly",
    "gently",
    "happily",
    "hastily",
    "loudly",
    "merrily",
    "nervously",
    "noisily",
    "politely",
    "proudly",
    "quickly",
    "quietly",
    "sadly",
    "sharply",
    "shyly",
    "silently",
    "slowly",
    "softly",
    "suddenly",
    "timidly",
    "wildly"
  ]
};
const pilotTemplates = [
  "@subject @intrans",
  "@subject @intrans @adverb",
  "@adj @subject @intrans",
  "@subject @trans @object",
  "@adj @subject @trans @object",
  "@subject @trans @adj @object",
  "@adj @subject @trans @adj @object",
  "@subject @intrans near @object",
  "@subject @trans @object near @object",
  "@subject @intrans while @subject @intrans",
  "@subject @trans @object and @subject @intrans",
  "@adj @subject @intrans @adverb",
  "@subject @trans @object @adverb"
];
const denseTemplates = [
  "the @noun @verb the @noun",
  "the @adj @noun @verb the @noun",
  "the @noun @verb the @adj @noun",
  "the @adj @noun @verb the @adj @noun",
  "the @noun @verb the @noun near the @noun",
  "the @noun @verb the @noun and the @noun",
  "near the @noun the @noun @verb the @noun",
  "the @adj @noun @verb the @adj @noun near the @noun"
];
export const SIZES=Object.freeze([32,33,256,264]);
export const PACK_IDS=Object.freeze(['dense-en-gb','pilot-en-gb',...PROFILE_PACK_IDS,...CONDITIONAL_PACK_IDS,'alternating-conditional-en-gb',...PHONETIC_PACK_IDS]);
export function getPack(id){
  let p;
  if(id==='pilot-en-gb')p=compile(id,pilot,pilotTemplates);
  else if(id==='dense-en-gb'){
    const roles={};
    for(const [role,file,count] of [['noun','nouns',16396],['adj','adjectives',10569],['verb','verbs',3554]]){
      roles[role]=readFileSync(new URL('../../src/grammar/wordlists/large-v1/'+file+'.en-gb.txt',import.meta.url),'utf8').trimEnd().split(/\r?\n/);
      if(roles[role].length!==count)throw Error('Dense dictionary count changed');
    }
    p=compile(id,roles,denseTemplates);
  }else if(PROFILE_PACK_IDS.includes(id)){
    const {roles,templates}=profileDefinition(id);
    p=compile(id,roles,templates);
  }else if(CONDITIONAL_PACK_IDS.includes(id))p=compileCountedGrammar(id,graphDefinition(id));
  else if(id==='alternating-conditional-en-gb')p=makeAlternatingPack(id,graphDefinition('absurd-conditional-en-gb'),graphDefinition('diligent-conditional-en-gb'));
  else if(PHONETIC_PACK_IDS.includes(id))p=getPronunciationPack(id);
  else throw Error('Unknown research pack');
  // Return a fresh copy rather than expose mutable shared dictionaries. No cache.
  return p;
}
function label(id,size){return 'BFM0:'+id+':'+size;}
function check(header,bytes){return createHash('sha256').update(header+'\n','ascii').update(bytes).digest().subarray(0,4);}
export function encodeSyntheticMnemonic(bytes,id='pilot-en-gb'){
  if(!(bytes instanceof Uint8Array)||!SIZES.includes(bytes.length))throw Error('Unsupported input length');
  const b=Buffer.from(bytes),header=label(id,b.length),p=plan(getPack(id),b.length*8+32);
  const x=BigInt('0x'+Buffer.concat([b,check(header,b)]).toString('hex'));
  return header+'\n'+encodeRank(p,x);
}
export function decodeSyntheticMnemonic(text){
  if(typeof text!=='string'||text.length>65600)throw Error('Invalid mnemonic');
  const match=/^BFM0:([a-z0-9-]+):(32|33|256|264)\n([^\n]+)$/.exec(text);
  if(!match||match[0]!==text||!PACK_IDS.includes(match[1]))throw Error('Invalid mnemonic header');
  const id=match[1],size=Number(match[2]),header=label(id,size),p=plan(getPack(id),size*8+32);
  const x=decodeRank(p,match[3]);
  const frame=Buffer.from(x.toString(16).padStart((size+4)*2,'0'),'hex');
  const b=frame.subarray(0,size);
  if(!check(header,b).equals(frame.subarray(size)))throw Error('Checksum mismatch');
  if(encodeSyntheticMnemonic(b,id)!==text)throw Error('Noncanonical mnemonic');
  return Uint8Array.from(b);
}
