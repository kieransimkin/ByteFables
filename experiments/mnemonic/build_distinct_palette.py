"""Distinct lexical palette and structurally varied pair research controls."""
import json
import re
import sys
from pathlib import Path
from functools import lru_cache
from distinct_palette_portfolio import select_portfolio
from distinct_palette_actor_mass import ActorPairMass
from distinct_palette_pair_mass import PairMass
from alias_pronunciation_evidence import supplement_alias_phones, alias_outcomes, pinned_cmu, alias_priority
from nltk.corpus import wordnet as wn
from build_compact_clauses import WORD, MODALS, EXCLUDED, CLASSES
from build_valency_packs import FLAG
from build_frame_screened_openings import EVIDENCE_SHA, sha, tense

def deletion_keys(seq):
    return {seq[:i]+seq[i+1:] for i in range(len(seq))}

def near_keys(seq):
    # Substitution at a fixed position; insert/delete handled separately.
    return {seq[:i]+("*",)+seq[i+1:] for i in range(len(seq))}

def select_distinct(words, records, strict=False, priority=None):
    """Deterministic maximal independent set under explicit conflict rules.
    Only selected words populate indexes; no transitive synonym clustering.
    """
    selected, rejected = [], {}
    indexes = {k:{} for k in ("sense","lemma","phone","similar","near","deletion")}
    priority = priority or {}
    for w in sorted(words,key=lambda w:(-priority.get(w,0),-records[w]["zipf"],w)):
        row=records[w]
        if not row["phones"] or not row["senses"]:
            rejected[w]={"reason":"missing-evidence","with":None}
            continue
        features={k:set(row[k+"s"]) for k in ("sense","lemma","phone")}
        matches=[]
        for k in ("sense","lemma","phone"):
            for x in features[k]:
                if x in indexes[k]:matches.append((k,indexes[k][x]))
        for x in row.get("similar",()):
            if x in indexes["sense"]:matches.append(("direct-adjective-similarity",indexes["sense"][x]))
        for x in features["sense"]:
            if x in indexes["similar"]:matches.append(("direct-adjective-similarity",indexes["similar"][x]))
        if strict:
            for seq in features["phone"]:
                for x in near_keys(seq):
                    if x in indexes["near"]:matches.append(("one-phone-substitution",indexes["near"][x]))
                for x in deletion_keys(seq):
                    if x in indexes["phone"]:matches.append(("one-phone-deletion",indexes["phone"][x]))
                if seq in indexes["deletion"]:matches.append(("one-phone-insertion",indexes["deletion"][seq]))
        if matches:
            kind,other=min(matches)
            rejected[w]={"reason":kind,"with":other}
            continue
        selected.append(w)
        for k in ("sense","lemma","phone"):
            for x in features[k]:indexes[k][x]=w
        for x in row.get("similar",()):indexes["similar"].setdefault(x,w)
        if strict:
            for seq in features["phone"]:
                for x in near_keys(seq):indexes["near"].setdefault(x,w)
                for x in deletion_keys(seq):indexes["deletion"].setdefault(x,w)
    return sorted(selected),rejected

def role_priorities(groups, opening_slots, records):
    """Prefer scarce evidenced grammatical slots, not synonymous alternatives.

    Each role contributes integer inverse cardinality; memberships are
    deduplicated per role. This is a ranking heuristic, not a recall score.
    """
    slots = {}
    for g in groups:
        for side in ("first","second"):
            slots["group:"+g["id"]+":"+side] = set(g[side])
    for name, words in opening_slots.items():
        slots["opening:"+name] = set(words)
    result = {}
    for name, words in sorted(slots.items()):
        live = {w for w in words if w in records and records[w]["phones"] and records[w]["senses"]}
        if not live:
            continue
        weight = max(1, 1000000 // len(live))
        for w in live:
            result[w] = result.get(w,0) + weight
    return result

def opening_slot_sets(resources):
    """Record reachable opening slots by graph and token depth."""
    result = {}
    ids = {e["grammar"] for e in resources["stories"][0]["states"][0]["edges"]}
    for sentence in resources["sentences"]:
        if sentence["id"] not in ids:
            continue
        graph = sentence["graph"]
        todo = [(graph["start"],0)]
        visited = set()
        while todo:
            node,depth = todo.pop()
            if (node,depth) in visited:
                continue
            visited.add((node,depth))
            assert depth <= 3
            for edge in graph["nodes"][node]["edges"]:
                result.setdefault(sentence["id"]+":"+str(depth),set()).update(edge["words"])
                todo.append((edge["to"],depth+1))
    return result

def build(evidence, manifest, frozen, roles, scene, wordnet, opening_words=(), opening_slots=None, strategy="frequency", all_senses=False, scene_markers=False, alias_dictionary=None, alias_tokens=(), alias_receipt=None, owner_pronunciations=None, pair_only_ranking_control=False):
    assert strategy in ("frequency","structure-aware","conflict-portfolio")
    excluded=MODALS|EXCLUDED|set(roles["extraExclude"])|set(scene["exclude"])
    @lru_cache(maxsize=None)
    def allowed(w):
        return bool(w and WORD.fullmatch(w) and w not in excluded and not any(FLAG.search(s.definition()) for s in wordnet.synsets(w)))
    nouns={}
    for a in manifest["audit"]:
        nouns.update(a["second"])
    animate=sorted(w for w,r in nouns.items() if r["lexname"] in {"noun.person","noun.animal"})
    objects=sorted(w for w,r in nouns.items() if r["lexname"] not in {"noun.person","noun.animal"})
    past_animate,past_object,command_animate,command_object=[],[],[],[]
    for w,e in sorted(evidence["words"].items()):
        z,syll=e.get("zipf"),e.get("syllables")
        if not isinstance(z,(int,float)) or z<2.5 or not isinstance(syll,int) or not 1<=syll<=3 or not allowed(w):continue
        lemma=wordnet.morphy(w,"v")
        if not allowed(lemma):continue
        ss,ws=wordnet.synsets(lemma,pos="v"),wordnet.synsets(w,pos="v")
        if not ss or not ws or ss[0]!=ws[0] or ss[0].lexname() not in CLASSES:continue
        frames={f for l in ss[0].lemmas() if l.name()==lemma for f in l.frame_ids()}
        if tense(w,lemma)=="past":
            if 2 in frames:past_animate.append(w)
            if 1 in frames:past_object.append(w)
        if w==lemma:
            if 9 in frames:command_animate.append(w)
            if 8 in frames:command_object.append(w)
    def cap(ws):return sorted(sorted(set(ws),key=lambda w:(-evidence["words"][w]["zipf"],w))[:6000])
    proposed=[
        ("animate-past-event",animate,past_animate),
        ("object-past-event",objects,past_object),
        ("animate-object-command",command_animate,animate),
        ("concrete-object-command",command_object,objects)]
    new=[{"id":name,"first":cap(a),"second":cap(b)} for name,a,b in proposed if a and b]
    assert new
    words={w for g in manifest["groups"]+new for side in ("first","second") for w in g[side]}
    # Conservatively include all frozen source tokens. The JS census
    # independently projects the exact two-word language.
    words.update(w for s in frozen["resources"]["sentences"] for n in s["graph"]["nodes"].values() for e in n["edges"] for w in e["words"])
    words.update(opening_words)
    if all_senses:
        words.update(w for w in ('then','before','while') if allowed(w))
    if scene_markers:
        assert all_senses
        marker_words={w for w in ('above','behind','beside','inside','near','outside','under') if allowed(w)}
        words.update(marker_words)
        opening_slots={**(opening_slots or {}), 'scene-prefix-marker':marker_words}
    records={}
    for w in sorted(words):
        e=evidence["words"].get(w,{})
        senses,lemmas,similar=set(),set(),set()
        for pos in ("n","v","a","r"):
            lemma=wordnet.morphy(w,pos)
            ss=wordnet.synsets(w,pos=pos)
            if lemma and ss:
                lemmas.add(pos+":"+lemma)
                for sense in (ss if all_senses else ss[:1]):
                    senses.add(sense.name())
                    if pos=="a":similar.update(s.name() for s in sense.similar_tos())
        phones={tuple(p.split()) for p in (e.get("phones") or []) if isinstance(p,str) and p.split()}
        if all_senses:
            phones={tuple(re.sub(r"[012]$", "", p) for p in seq) for seq in phones}
        z=e.get("zipf",0)
        records[w]={"zipf":z if isinstance(z,(float,int)) else 0,"senses":senses,"lemmas":lemmas,"phones":phones,"similar":similar}
    supplemental=None
    if alias_dictionary is not None:
        assert all_senses and alias_receipt is not None
        supplemental=supplement_alias_phones(records,alias_tokens,alias_dictionary,owner_pronunciations)
        alias_receipt["aliases"]=supplemental
    arms=[]
    priority = role_priorities(manifest["groups"]+new, opening_slots or {}, records) if strategy!="frequency" else {}
    # All orderings must consider evidenced character aliases before ordinary
    # tokens. Conflicts between aliases still use the exact same hard screen.
    protected=set(alias_tokens) if supplemental is not None else set()
    def select_with_alias_priority(words, records, strict=False, priority=None):
        ranked=alias_priority(words,priority,protected)
        return select_distinct(words,records,strict,ranked)
    pair_mass=ActorPairMass(manifest['groups']+new,evidence['words']) if strategy=='conflict-portfolio' else None
    ranking_mass=PairMass(manifest['groups']+new,evidence['words']) if strategy=='conflict-portfolio' and pair_only_ranking_control else None
    for strict in (False,True):
        portfolio=None
        if strategy=='conflict-portfolio':
            slots={g['id']+':'+side:set(g[side]) for g in manifest['groups']+new for side in ('first','second')}
            slots.update({'opening:'+k:set(v) for k,v in (opening_slots or {}).items()})
            slots['connectives']={'then','before','while'}
            slots.update({'protected-alias:'+w:{w} for w in protected})
            selected,rejected,portfolio=select_portfolio(words,records,strict,priority,slots,select_with_alias_priority,near_keys,deletion_keys,pair_mass=pair_mass,ranking_mass=ranking_mass)
        else:
            selected,rejected=select_with_alias_priority(words,records,strict,priority)
        # Recheck every survivor with the unchanged frequency-order hard
        # screen; ordering cannot make a conflict legal.
        verified,unexpected=select_distinct(selected,records,strict)
        assert verified==selected and not unexpected
        arm={"mode":"near-phone" if strict else "exact","allowed":selected,"rejected":rejected}
        if supplemental is not None:arm["aliasEvidence"]=alias_outcomes(supplemental,selected,rejected)
        if portfolio is not None:arm["portfolio"]=portfolio
        if strategy!="frequency":
            arm["strategy"]=strategy
            kept=set(selected)
            arm["roleCoverage"]={g["id"]:{side:len(kept & set(g[side])) for side in ("first","second")} for g in manifest["groups"]+new}
            arm["openingSlotCoverage"]={name:len(kept & ws) for name,ws in sorted((opening_slots or {}).items())}
        arms.append(arm)
    return new,arms,len(words)

def main():
    args=sys.argv[1:]
    strategy='conflict-portfolio' if '--conflict-portfolio' in args else 'structure-aware' if '--structure-aware' in args else 'frequency'
    all_senses='--all-senses' in args
    scene_markers='--scene-markers' in args
    supplement='--supplement-opening-phones' in args
    pair_only_ranking_control='--pair-only-ranking-control' in args
    assert not pair_only_ranking_control or strategy=='conflict-portfolio'
    args=[a for a in args if a not in ('--structure-aware','--all-senses','--scene-markers','--conflict-portfolio','--supplement-opening-phones','--pair-only-ranking-control')]
    evidence_path,manifest_path,frozen_path,roles_path,scene_path,out,*opening_paths=args
    raw=Path(evidence_path).read_bytes();mraw=Path(manifest_path).read_bytes();fraw=Path(frozen_path).read_bytes()
    assert sha(raw)==EVIDENCE_SHA and wn.get_version()=="3.0"
    evidence,manifest,frozen=map(json.loads,[raw,mraw,fraw])
    assert manifest["schema"]=="BFL-broad-tail-census/1" and manifest["evidenceSha256"]==EVIDENCE_SHA
    assert len(manifest["groups"])==24
    roles,scene=[json.loads(Path(p).read_bytes()) for p in (roles_path,scene_path)]
    opening_words=set(); opening_hashes=[]; opening_slots={}
    for path in opening_paths:
        opraw=Path(path).read_bytes(); op=json.loads(opraw); opening_hashes.append(sha(opraw))
        res=op['resources']; ids={e['grammar'] for e in res['stories'][0]['states'][0]['edges']}
        opening_words.update(w for s in res['sentences'] if s['id'] in ids for n in s['graph']['nodes'].values() for e in n['edges'] for w in e['words'])
        for name,ws in opening_slot_sets(res).items():opening_slots.setdefault(name,set()).update(ws)
    alias_dictionary=None;alias_tokens=();alias_receipt=None;owner_pronunciations=None
    if supplement:
        assert all_senses and opening_paths
        alias_raw=Path(__file__).with_name("bass-ben-universe-scenes-v1.json").read_bytes()
        alias_tokens={word:character for character,word in json.loads(alias_raw)["aliases"].items()}
        owner_raw=Path(__file__).with_name("bass-ben-alias-pronunciations-v1.json").read_bytes()
        owner=json.loads(owner_raw)
        assert owner["schema"]=="BFL-bass-ben-alias-pronunciations/1"
        owner_pronunciations=owner["entries"]
        alias_dictionary,alias_receipt=pinned_cmu()
        alias_receipt["aliasPackSha256"]=sha(alias_raw)
        alias_receipt["ownerPronunciationsSha256"]=sha(owner_raw)
    new,arms,count=build(evidence,manifest,frozen,roles,scene,wn,opening_words,opening_slots,strategy,all_senses,scene_markers,alias_dictionary,alias_tokens,alias_receipt,owner_pronunciations,pair_only_ranking_control)
    result={"schema":"BFL-distinct-palette/1","evidenceSha256":EVIDENCE_SHA,"manifestSha256":sha(mraw),"frozenSha256":sha(fraw),"wordnetVersion":"3.0","rolePolicySha256":sha(Path(roles_path).read_bytes()),"scenePolicySha256":sha(Path(scene_path).read_bytes()),"candidateRankingControl":"pair-only" if pair_only_ranking_control else "four-dimensional" if strategy=="conflict-portfolio" else "not-applicable","candidateRankingGuard":"four-dimensional" if strategy=="conflict-portfolio" else "not-applicable","inputWords":count,"newGroups":new,"arms":arms,"limitations":"Global tail-vocabulary exclusion is a conservative proxy, not contextual synonym judgment. Primary senses and CMU pronunciation variants miss many confusions; broad frame classes are not reviewed narrative semantics."}
    if strategy!='frequency':result['strategy']=strategy
    if all_senses:result['sensePolicy']='all-attested'
    if scene_markers:result['sceneMarkerPolicy']='screened-prepositions-v1'
    if supplement:result['aliasPronunciationEvidence']=alias_receipt
    if supplement:result['aliasPolicy']='canonical-character-identity-priority-v1'
    if opening_paths:
        result['openingSha256']=opening_hashes
        result['openingWords']=sorted(opening_words)
        result['limitations']='Global opening and tail lexical proxy; missing evidence excluded, including aliases. No contextual or human validation.'
    if all_senses:result['limitations']='All attested WordNet senses, established character identities and stress-normalized pronunciation variants screened; lexical evidence remains incomplete. No contextual or human validation.'
    Path(out).write_text(json.dumps(result,sort_keys=True,separators=(",",":"))+"\n")
    print(json.dumps({"inputWords":count,"newGroups":[{"id":g["id"],"first":len(g["first"]),"second":len(g["second"])} for g in new],"arms":[{"mode":a["mode"],"kept":len(a["allowed"]),"removed":len(a["rejected"])} for a in arms]},indent=2))
if __name__=="__main__":
    main()
