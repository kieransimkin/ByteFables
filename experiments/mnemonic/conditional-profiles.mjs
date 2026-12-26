// Hand-curated, research-only semantic seed lists; not independently reviewed.
// These are explicitly ordered word lists. Never alter a published pack in place.
// The frozen original dense and pilot packs remain unchanged.
const split=s=>[...new Set(s.trim().split(/\s+/))];
const diligent=[
  {
    "id": "records",
    "actors": "accountants administrators advisers analysts archivists auditors bankers bookkeepers caseworkers clerks consultants coordinators curators editors examiners executives inspectors investigators librarians managers notaries officers organisers planners registrars researchers reviewers secretaries supervisors translators treasurers",
    "frames": [
      {
        "id": "documents",
        "verbs": "annotated catalogued checked compared corrected crosschecked documented examined filed indexed inspected logged numbered organised recorded reviewed scanned sorted stamped summarised transcribed updated verified",
        "objects": "accounts agendas applications archives articles ballots certificates charts circulars claims contracts correspondence declarations diagrams documents drafts entries files folders forms inventories invoices journals labels ledgers letters lists logs manifests manuals maps memos minutes notes notices orders pages papers policies records registers reports requests schedules statements tables tickets transcripts vouchers",
        "modifiers": "archived confidential dated detailed digital duplicate handwritten incoming official printed revised signed typed updated",
        "followups": "cataloguing checking comparing documenting examining filing indexing logging recording reviewing scanning sorting verifying"
      },
      {
        "id": "communications",
        "verbs": "acknowledged answered approved dispatched forwarded issued processed received rejected sent submitted",
        "objects": "applications certificates claims correspondence documents enquiries forms invitations letters notices orders proposals requests responses statements vouchers",
        "modifiers": "complete formal incoming official pending revised written",
        "followups": "checking documenting filing logging reviewing recording"
      }
    ]
  },
  {
    "id": "technical",
    "actors": "analysts electricians engineers fitters inspectors machinists mechanics operators programmers surveyors technicians testers",
    "frames": [
      {
        "id": "instruments",
        "verbs": "calibrated checked configured connected inspected measured monitored recalibrated tested tuned verified",
        "objects": "actuators adapters amplifiers antennas apparatus batteries cables cameras circuits components computers connectors controls counters detectors displays electrodes equipment fans gauges instruments meters modules monitors motors oscillators panels probes pumps relays sensors switches terminals timers transducers valves wires",
        "modifiers": "analogue calibrated digital electrical electronic faulty portable precision replacement sensitive spare",
        "followups": "calibrating checking inspecting measuring monitoring testing"
      },
      {
        "id": "repairs",
        "verbs": "adjusted assembled cleaned dismantled installed lubricated maintained repaired replaced secured serviced tightened",
        "objects": "bearings belts brackets cables clamps components connectors couplings drives engines fasteners filters fittings gears hinges hoses motors panels pipes pistons plugs pumps rails relays rollers seals shafts springs switches terminals valves wires",
        "modifiers": "damaged defective faulty loose replacement spare worn",
        "followups": "adjusting checking cleaning inspecting installing replacing servicing testing"
      }
    ]
  },
  {
    "id": "laboratory",
    "actors": "biologists chemists clinicians microbiologists pathologists pharmacists physicians scientists toxicologists",
    "frames": [
      {
        "id": "samples",
        "verbs": "analysed catalogued collected compared examined filtered identified labelled measured monitored prepared processed recorded sampled screened separated sorted tested weighed",
        "objects": "aliquots assays batches cultures extracts fluids liquids mixtures particles preparations reagents samples sediments solutions specimens substances tissues trials",
        "modifiers": "collected labelled liquid measured prepared sealed sterile stored",
        "followups": "analysing checking collecting examining labelling measuring preparing recording testing"
      },
      {
        "id": "labtools",
        "verbs": "calibrated cleaned disinfected inspected maintained sterilised",
        "objects": "balances beakers bottles containers cylinders dishes flasks funnels incubators instruments jars microscopes pipettes plates probes slides syringes thermometers tubes",
        "modifiers": "calibrated clean glass laboratory sterile",
        "followups": "checking cleaning inspecting sterilising"
      }
    ]
  },
  {
    "id": "construction",
    "actors": "architects builders carpenters contractors decorators electricians foremen installers joiners masons painters plasterers plumbers roofers welders",
    "frames": [
      {
        "id": "structures",
        "verbs": "assembled built checked connected erected fitted inspected installed levelled measured mounted reinforced repaired replaced secured sealed tested",
        "objects": "beams boards brackets bricks ceilings columns conduits doors ducts fences fittings floors frames foundations joists joints latches panels partitions pipes posts rails roofs supports tiles trusses walls windows",
        "modifiers": "damaged external internal metal prefabricated reinforced replacement structural temporary wooden",
        "followups": "checking fitting inspecting installing measuring reinforcing repairing securing"
      },
      {
        "id": "materials",
        "verbs": "cut drilled fastened marked painted sanded shaped trimmed",
        "objects": "boards brackets frames joists panels planks posts rails sheets strips supports tiles",
        "modifiers": "metal replacement wooden",
        "followups": "checking cutting measuring sanding"
      }
    ]
  },
  {
    "id": "logistics",
    "actors": "buyers couriers dispatchers distributors drivers handlers packers porters purchasers receivers retailers shippers stockkeepers suppliers wholesalers",
    "frames": [
      {
        "id": "stock",
        "verbs": "allocated counted delivered dispatched inventoried labelled loaded moved packed received reordered scanned shipped sorted stacked stored transported unloaded weighed",
        "objects": "bags barrels baskets boxes bundles cartons cases containers crates deliveries goods inventories items packages pallets parcels products sacks shipments stock supplies trays",
        "modifiers": "boxed bulk fragile incoming labelled outgoing packed sealed spare",
        "followups": "checking counting labelling loading packing scanning sorting weighing"
      },
      {
        "id": "equipment",
        "verbs": "checked inspected maintained secured tested",
        "objects": "carts containers forklifts hoists lifts lorries racks ropes straps trailers trolleys vehicles",
        "modifiers": "loaded mechanical replacement transport",
        "followups": "checking inspecting maintaining testing"
      }
    ]
  },
  {
    "id": "safety",
    "actors": "assessors firefighters guards lifeguards rescuers safetyworkers wardens",
    "frames": [
      {
        "id": "safetygear",
        "verbs": "checked counted examined inspected maintained positioned prepared replaced secured tested verified",
        "objects": "alarms barriers blankets extinguishers gloves harnesses helmets hoses ladders lights locks masks ropes signs straps",
        "modifiers": "emergency faulty portable protective replacement spare",
        "followups": "checking inspecting maintaining replacing testing"
      }
    ]
  }
];
const absurd=[
  {
    "id": "personification",
    "actors": "acorns anvils apples aprons armchairs axes backpacks badges bags balloons bananas barrels baskets baths beans bells belts benches berries bikes biscuits blankets boats books boots bottles bowls boxes bricks brushes buckets buns buttons cabbages cakes candles canoes carpets carrots carts chains chairs chests clocks coats coins combs cookies crates crowns cups cushions drums eggs envelopes feathers fences flags flowers forks frames fridges frisbees gloves grapes guitars hats helmets hooks jars jugs kettles keys kites ladders lamps lanterns leaves lemons letters logs mattresses mats medals mirrors mugs needles nets noodles notebooks onions oranges ovens paddles parcels pears pebbles pencils pillows planks plates pots potatoes pumpkins purses quilts radios rings ropes rugs sacks sandals saucers scarves scissors shells shields shoes shovels socks sofas spades spoons stools suitcases swords tables teapots tents tickets tiles toasters tomatoes tools torches towels toys trays trousers trumpets trunks umbrellas vases violins wallets wardrobes wheels whistles windows",
    "frames": [
      {
        "id": "social",
        "verbs": "adored applauded arrested astonished bullied challenged charmed coached comforted congratulated consoled deceived embarrassed flattered fooled greeted harassed hugged humiliated hypnotised impersonated interrogated interviewed invited judged kidnapped kissed lectured mocked offended pestered praised questioned recruited ridiculed scolded shamed startled taught teased terrified tickled tricked welcomed",
        "objects": "actors ants apes astronauts badgers bats bears beavers bees beetles bison builders bulls butterflies camels cats chefs chickens children chimps clowns cobras cooks cows coyotes crabs cranes crickets crocodiles crows dancers dentists dogs dolphins donkeys dragons ducks eagles elephants elves farmers ferrets finches firefighters flamingos foxes frogs geckos geese ghosts goats gorillas gulls hamsters hares hawks hedgehogs herons horses hunters hyenas inventors jaguars jellyfish judges kangaroos kittens koalas lawyers lemurs leopards lions lizards lobsters magicians magpies moles monkeys moose moths mice nurses octopuses otters owls pandas parrots penguins pilots pirates plumbers ponies puppies rabbits raccoons rats ravens reindeer rhinos robins robots sailors seals sheep singers skunks sloths snails snakes sparrows spiders squirrels storks swans teachers tigers toads tortoises turkeys turtles unicorns vultures walruses wasps weasels whales witches wolves wombats wrestlers zebras",
        "modifiers": "angry ashamed astonished bewildered boastful brave cheerful confused curious delighted desperate dizzy embarrassed excited furious grumpy guilty happy hopeful impatient indignant jealous jolly lazy lonely mischievous nervous offended outraged proud relieved restless sad scared sleepy smug suspicious timid worried"
      }
    ],
    "reactions": "apologised blushed boasted burped complained cried danced fainted frowned gasped giggled glared grinned groaned grumbled howled laughed moaned pouted sang screamed shivered sighed smirked sneezed sobbed sulked swore trembled winked yawned yelled"
  }
];
const style={
 absurd:{groups:absurd,modifiers:"angry arrogant ashamed astonished bewildered boastful cheerful confused courageous cranky curious delighted desperate dizzy embarrassed excited foolish frantic furious grumpy guilty happy hopeful impatient indignant jealous jolly lazy lonely mischievous nervous offended outraged proud relieved restless sad scared sleepy smug suspicious timid worried",manner:"angrily awkwardly bashfully boastfully boldly brightly cheerfully clumsily eagerly furiously gently gleefully grumpily hastily loudly proudly quietly ruefully shyly solemnly sternly timidly wildly"},
 diligent:{groups:diligent,modifiers:"accurate attentive careful conscientious consistent dedicated experienced meticulous methodical organised patient precise responsible skilful thorough vigilant",manner:"accurately attentively calmly carefully consistently diligently methodically neatly patiently precisely promptly reliably systematically thoroughly"}
};
function lexicalGroups(style){
  const seen=new Set();
  return style.groups.map(g=>({...g,actors:split(g.actors).filter(w=>{if(seen.has(w))return false;seen.add(w);return true;})}));
}
function buildGraph(id,style){
  if(!["absurd-conditional-en-gb","diligent-conditional-en-gb","balanced-conditional-en-gb"].includes(id))throw Error("Unknown conditional pack");
  const kinds=id.startsWith("absurd")?["absurd"]:id.startsWith("diligent")?["diligent"]:["absurd","diligent"];
  const nodes=Object.create(null);let next=0;
  const node=(accept=false)=>{const k="n"+next++;nodes[k]={accept,edges:[]};return k;};
  const edge=(from,words,to)=>{const list=Array.isArray(words)?words:split(words);if(list.length)nodes[from].edges.push({words:list,to});};
  const root=node(),end=node(true);
  for(const kind of kinds){
    const s=style[kind],actorsOnly=node();
    edge(root,s.modifiers,actorsOnly);
    const finish=node(true);edge(finish,s.manner,end);
    for(const g of lexicalGroups(s)){
      const action=node(),bareAction=node();
      edge(root,g.actors,action);edge(actorsOnly,g.actors,action);
      edge(action,s.manner,bareAction);
      for(const frame of g.frames){
        const chooseObject=node(),afterModifier=node();
        const tail=node(true);
        edge(tail,s.manner,end);
        if(frame.followups){
          const follow=node(),followObject=node();
          edge(tail,["before","after"],follow);
          edge(follow,frame.followups,followObject);
          edge(followObject,frame.objects,end);
        }
        edge(chooseObject,frame.objects,tail);
        edge(chooseObject,frame.modifiers,afterModifier);
        edge(afterModifier,frame.objects,tail);
        edge(action,frame.verbs,chooseObject);edge(bareAction,frame.verbs,chooseObject);
      }
      if(g.reactions){edge(action,g.reactions,finish);edge(bareAction,g.reactions,end);}
    }
    // Diligent groups are exclusively transitive, so do not include a dead
    // or unreachable intransitive finish state in that grammar.
    if(!s.groups.some(g=>g.reactions))delete nodes[finish];
  }
  return {start:root,nodes};
}
export function graphDefinition(id){return buildGraph(id,style);}
export function lexicalAnnotations(){
  const out=new Map();
  function add(role,word,tag){
    const key=role+":"+word;
    if(!out.has(key))out.set(key,new Set());
    out.get(key).add(tag);
  }
  for(const [kind,s] of Object.entries(style)){
    for(const word of split(s.modifiers))add("adjectives",word,kind+":actor-modifier");
    for(const word of split(s.manner))add("adverbs",word,kind+":manner");
    for(const g of lexicalGroups(s)){
      for(const word of g.actors)add("nouns",word,kind+":"+g.id+":actor");
      if(g.reactions)for(const word of split(g.reactions))add("verbs",word,kind+":"+g.id+":intransitive");
      for(const f of g.frames){
        for(const word of split(f.verbs))add("verbs",word,kind+":"+g.id+":"+f.id+":transitive");
        for(const word of split(f.objects))add("nouns",word,kind+":"+g.id+":"+f.id+":object");
        for(const word of split(f.modifiers))add("adjectives",word,kind+":"+g.id+":"+f.id+":object-modifier");
        if(f.followups)for(const word of split(f.followups))add("gerunds",word,kind+":"+g.id+":"+f.id+":followup");
      }
    }
  }
  return [...out.entries()].map(([key,tags])=>{const [role,word]=key.split(":");return {role,word,tags:[...tags]};});
}
export const CONDITIONAL_PACK_IDS=Object.freeze(["absurd-conditional-en-gb","diligent-conditional-en-gb","balanced-conditional-en-gb"]);

export function researchGraphDefinition(id,proposals,minSimilarity=0.5){
  // Research-only candidate. Do not register these model-generated mappings.
  if(!["absurd-conditional-en-gb","diligent-conditional-en-gb"].includes(id)||!Number.isFinite(minSimilarity)||minSimilarity<0||minSimilarity>1)throw Error("Invalid expansion configuration");
  const kind=id.split("-")[0];
  const spec=graphDefinition(id);
  const reserved=new Set(Object.values(spec.nodes).flatMap(n=>n.edges.flatMap(e=>e.words)));
  const copy=JSON.parse(JSON.stringify(style));
  const targets=new Map();
  for(const g of copy[kind].groups){
    targets.set(kind+":"+g.id+":actor",{object:g,field:"actors"});
    for(const f of g.frames)targets.set(kind+":"+g.id+":"+f.id+":object",{object:f,field:"objects"});
  }
  const added=[],seen=new Set(),excluded={reserved:0,duplicate:0,noEligiblePrediction:0};
  for(const p of proposals){
    if(p.status!=="needs-review"||p.role!=="nouns"||p.morphology!=="wordnet-base-match"||p.pronunciation!=="cmudict-exact-spelling"||! /^[a-z]{1,64}$/.test(p.word)||!Array.isArray(p.suggestions))throw Error("Invalid research proposal");
    if(reserved.has(p.word)){excluded.reserved++;continue;}
    if(seen.has(p.word)){excluded.duplicate++;continue;}
    seen.add(p.word);
    // Use the global first prediction, not the best after selecting a style.
    const top=p.suggestions[0];
    const target=top&&targets.get(top.tag);
    if(!target||!Number.isFinite(top.similarity)||top.similarity<minSimilarity||top.similarity>1){excluded.noEligiblePrediction++;continue;}
    target.object[target.field]+=" "+p.word;
    added.push({word:p.word,tag:top.tag,similarity:top.similarity});
  }
  return {spec:buildGraph(id,copy),added,excluded};
}
