"""Bounded deterministic selection-order portfolio; conflict rules are unchanged."""
from collections import Counter
from math import prod
from hashlib import sha256
from distinct_palette_exchanges import improve_palette

def conflict_pressure(words, records, strict, near_keys, deletion_keys):
    """Count feature incidences, not distinct conflicting neighbours.

    A neighbour may contribute more than once. This is a ranking proxy,
    deliberately avoids constructing a quadratic conflict graph.
    """
    eligible=sorted(w for w in set(words) if records[w]["phones"] and records[w]["senses"])
    features={}
    counts={k:Counter() for k in ("sense","lemma","phone","similar","near","deletion")}
    for w in eligible:
        row=records[w]
        f={k:set(row[k+"s"]) for k in ("sense","lemma","phone")}
        f["similar"]=set(row.get("similar",()))
        f["near"]=set().union(*(near_keys(p) for p in f["phone"])) if strict else set()
        f["deletion"]=set().union(*(deletion_keys(p) for p in f["phone"])) if strict else set()
        features[w]=f
        for k,values in f.items():counts[k].update(values)
    def hits(f,k,j):
        return sum(counts[j][x]-int(x in f[j]) for x in f[k])
    out={}
    for w,f in features.items():
        n=sum(hits(f,k,k) for k in ("sense","lemma","phone"))
        n+=hits(f,"similar","sense")+hits(f,"sense","similar")
        if strict:n+=hits(f,"near","near")+hits(f,"phone","deletion")+hits(f,"deletion","phone")
        out[w]=n
    return out

def select_portfolio(words, records, strict, priority, slots, select, near_keys, deletion_keys, pair_mass=None, ranking_mass=None):
    """Try deterministic orderings; do not lose previously occupied roles.

    The baseline is always eligible. This is not a maximum independent
    set proof; every alternative uses the same hard conflict selector.
    """
    words=sorted(set(words))
    pressure=conflict_pressure(words,records,strict,near_keys,deletion_keys)
    baseline,rejected=select(words,records,strict,priority)
    slots={k:set(v) for k,v in sorted(slots.items())}
    def occupied(kept):
        return {k for k,v in slots.items() if v.intersection(kept)}
    required=occupied(set(baseline))
    baseline_mass=pair_mass(baseline) if pair_mass is not None else None
    def pair_part(masses):
        return masses[:2] if masses is not None else None
    def actor_part(masses):
        return masses[2:] if masses is not None and len(masses)>2 else None
    def metrics(kept):
        s=set(kept)
        return len(kept),sum(priority.get(w,0) for w in kept),len(occupied(s))
    candidates=[("structure-aware",baseline,rejected)]
    scale=1+max(pressure.values(),default=0)
    rankings={
      "low-pressure":{w:-p for w,p in pressure.items()},
      "role-per-pressure":{w:priority.get(w,0)//(1+p) for w,p in pressure.items()},
      "role-first-low-pressure":{w:priority.get(w,0)*scale-p for w,p in pressure.items()},
    }
    for name,ranking in rankings.items():
        kept,removed=select(words,records,strict,ranking)
        candidates.append((name,kept,removed))
    best=candidates[0]
    receipts=[]
    best_score=None
    for name,kept,removed in candidates:
        present=occupied(set(kept))
        lost=sorted(required-present)
        masses=pair_mass(kept) if pair_mass is not None else None
        admissible=not lost and len(kept)>=len(baseline) and (masses is None or all(x>=y for x,y in zip(masses,baseline_mass)))
        score=metrics(kept) if masses is None else (prod(m+1 for m in masses),*metrics(kept))
        receipts.append({"ordering":name,"kept":len(kept),"occupiedSlots":len(present),"lostBaselineSlots":lost,"roleWeight":metrics(kept)[1],"projectedGroupPairMass":pair_part(masses),"projectedActorTripleMass":actor_part(masses),"admissible":admissible})
        if admissible and (best_score is None or score>best_score):
            best=(name,kept,removed)
            best_score=score
    name,kept,removed=best
    improved,updated,exchange=improve_palette(words,records,strict,kept,slots,priority,select,near_keys,deletion_keys,pair_mass=pair_mass,ranking_mass=ranking_mass)
    before_mass=pair_mass(kept) if pair_mass is not None else None
    if improved is not None:
        after_mass=pair_mass(improved) if pair_mass is not None else None
        accepted=after_mass is None or all(x>=y for x,y in zip(after_mass,before_mass))
        exchange.update({"accepted":accepted,"beforeGroupPairMass":pair_part(before_mass),"afterGroupPairMass":pair_part(after_mass),"beforeActorTripleMass":actor_part(before_mass),"afterActorTripleMass":actor_part(after_mass)})
        if accepted:
            kept,removed=improved,updated
        else:
            exchange["status"]="refused-capacity-regression"
    verified,unexpected=select(kept,records,strict)
    assert verified==kept and not unexpected
    assert len(kept)>=len(baseline) and required<=occupied(set(kept))
    final_mass=pair_mass(kept) if pair_mass is not None else None
    return kept,removed,{"selectedOrdering":name,"baselineWords":len(baseline),"selectedWords":len(kept),"baselineWordsSha256":sha256("\n".join(sorted(baseline)).encode()).hexdigest(),"selectedWordsSha256":sha256("\n".join(sorted(kept)).encode()).hexdigest(),"requiredSlots":sorted(required),"candidates":receipts,"pressureMax":max(pressure.values(),default=0),"exchange":exchange,"pairMassPolicy":"group-union-frequency-syllable-v1" if pair_mass is not None else None,"baselineGroupPairMass":pair_part(baseline_mass),"selectedGroupPairMass":pair_part(final_mass),"actorTripleMassPolicy":"described-plural-actor-join-pre-grounding-v1" if actor_part(baseline_mass) is not None else None,"baselineActorTripleMass":actor_part(baseline_mass),"selectedActorTripleMass":actor_part(final_mass)}
