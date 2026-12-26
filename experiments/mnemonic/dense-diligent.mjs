// Research-only authored expansions of the methodical style. Existing packs
// remain immutable; these new lexical groups are explicit hypotheses.
import { lexicalAnnotations } from './conditional-profiles.mjs';
const words=s=>s.trim().split(/\s+/);
const ordered=(...xs)=>[...new Set(xs.flat())].sort();
const modifiers=words('accurate attentive careful conscientious consistent dedicated diligent experienced meticulous methodical organised painstaking precise responsible skilful systematic thorough vigilant');
const groups=[
 {id:'records',sources:['records'],actors:'accountants actuaries administrators advisers analysts appraisers archivists assessors auditors bankers bookkeepers brokers bursars caseworkers cashiers clerks commissioners consultants controllers coordinators copyeditors curators editors examiners executives factcheckers inspectors investigators librarians managers mediators notaries officers organisers paralegals planners proofreaders publishers recorders registrars researchers reviewers secretaries statisticians supervisors taxonomists transcribers translators treasurers typists underwriters',
  verbs:'annotated audited catalogued checked compared corrected crosschecked documented examined filed indexed inspected logged numbered organised proofread recorded reviewed scanned sorted stamped summarised transcribed updated verified',
  objects:'abstracts accounts agendas agreements almanacs announcements applications archives articles assignments ballots bibliographies blueprints bulletins bylaws calendars catalogues certificates chapters charts checklists circulars citations claims codes columns comments complaints contracts correspondences declarations deeds diagrams diaries directories disclosures dossiers drafts drawings ebooks editions emails entries envelopes essays estimates evaluations excerpts extracts files folders forecasts forms handbooks indexes instructions inventories invoices journals labels ledgers leaflets leases letters licences lists logs magazines manifests manuscripts manuals maps memos minutes notebooks notes notices orders outlines pages pamphlets papers passports permits petitions plans policies portfolios posters programmes proposals publications questionnaires quotations receipts records references registers reports requests resolutions resumes rosters schedules spreadsheets statements summaries surveys tables tariffs tickets timetables transcripts translations vouchers warrants worksheets',
  objectMods:'archived confidential dated detailed digital duplicate handwritten incoming official printed revised signed typed updated'},
 {id:'inspection',sources:['technical','construction','logistics','safety'],actors:'architects armourers assemblers buyers carpenters contractors conservators decorators electricians engineers examiners fabricators farmers fitters foremen gardeners inspectors installers joiners keepers locksmiths machinists masons mechanics millers operators packers painters plumbers porters programmers repairers roofers sailors shippers stockkeepers storekeepers surveyors technicians testers upholsterers warehousekeepers welders',
  verbs:'catalogued checked compared counted examined identified inspected labelled listed logged measured monitored numbered organised recorded sampled scanned sorted tested verified',
  objects:'actuators adapters alarms amplifiers anchors antennas axles badges bags bearings belts benches blocks boards bolts boxes brackets brakes bricks buckets cables cameras canisters cartons casings chains circuits clamps clips coils components computers conduits connectors containers controls counters couplings crates cylinders detectors dials discs displays doors drains drills drives ducts engines fans fasteners fences filters fittings flanges flasks frames fuses gauges gears generators grips handles harnesses hinges hooks hoses housings instruments insulators joints keys ladders lamps latches levers lifters locks machines magnets meters microphones modules monitors motors nozzles packages packets panels parts pedals pipes pistons plates plugs poles posts probes pulleys pumps racks rails relays rings rods rollers ropes routers rulers sacks samples scales scanners screws seals sensors shafts sheets shelves shields shims sockets springs stacks stands straps supports switches tablets tanks terminals thermometers tiles timers tools transducers trays tubes valves vents washers wheels windows wires',
  objectMods:'boxed damaged labelled new numbered old packed replacement spare stored'},
 {id:'laboratory',sources:['laboratory'],actors:'analysts assistants bacteriologists biochemists biologists botanists chemists clinicians ecologists epidemiologists geneticists geologists immunologists microbiologists mineralogists neuroscientists pathologists pharmacists physicians physicists researchers scientists technicians toxicologists virologists zoologists',
  verbs:'analysed catalogued checked compared examined identified labelled logged measured monitored numbered prepared recorded sampled screened separated sorted tested verified weighed',
  objects:'aliquots assays batches beads beakers bottles capsules cells compounds containers cultures cylinders dishes enzymes extracts fibres films flasks fluids fragments grains jars liquids materials mixtures particles preparations reagents samples sediments slides solutions specimens substances tablets tissues trials tubes vials',
  objectMods:'collected labelled liquid measured prepared sealed sterile stored'}
];
export function denseDiligentVocabulary(){
 const rows=lexicalAnnotations(),seen=new Set();
 return {modifiers:[...modifiers],groups:groups.map(g=>{
  const get=role=>rows.filter(r=>r.tags.some(t=>g.sources.some(s=>t.startsWith('diligent:'+s+':'))&&t.endsWith(role))).map(r=>r.word);
  const actors=ordered(words(g.actors),get(':actor')).filter(w=>{
   if(seen.has(w)||modifiers.includes(w))return false;seen.add(w);return true;
  });
  // Keep the authored verb lists, not a cross-product of all original
  // valencies. Target pools are broad, but still review hypotheses.
  const verbs=ordered(words(g.verbs));
  const objects=ordered(words(g.objects),get(':object')).filter(w=>!['apparatus','equipment','correspondence','correspondences','ebooks','resumes'].includes(w));
  const objectMods=ordered(words(g.objectMods)).filter(w=>!objects.includes(w));
  return {id:g.id,actors,verbs,objects,objectMods};
 })};
}
export function denseDiligentGraph({triplesOnly=false}={}){
 const {modifiers,groups}=denseDiligentVocabulary(),nodes={root:{accept:false,edges:[]},end:{accept:true,edges:[]}};
 const edge=(a,words,to)=>nodes[a].edges.push({words,to});
 if(!triplesOnly){nodes.actor={accept:false,edges:[]};edge('root',modifiers,'actor');}
 for(const group of groups){
  const {id,actors,verbs,objects,objectMods}=group,action=id+'-action',object=id+'-object',target=id+'-target';
  nodes[action]={accept:false,edges:[]};nodes[object]={accept:false,edges:[]};
  edge('root',actors,action);if(!triplesOnly)edge('actor',actors,action);
  edge(action,verbs,object);edge(object,objects,'end');
  if(!triplesOnly){nodes[target]={accept:false,edges:[]};edge(object,objectMods,target);edge(target,objects,'end');}
 }
 return {start:'root',nodes};
}
