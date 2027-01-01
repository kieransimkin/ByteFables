"""Bounded cardinality and capacity improvements under existing lexical rules."""
from collections import defaultdict
from itertools import combinations
from math import prod

def improve_palette(words, records, strict, kept, slots, priority, select, near_keys, deletion_keys,
                    max_candidates=24, max_checks=200000, pair_mass=None, max_mass_checks=128, max_sweeps=3,
                    allow_substitutions=True, rank_capacity=True, ranking_mass=None):
    assert 2 <= max_candidates <= 64 and 1 <= max_checks <= 1000000
    assert 1 <= max_mass_checks <= 1024
    assert 1 <= max_sweeps <= 8
    current=set(kept)
    current_mass=pair_mass(current) if pair_mass is not None else None
    mass_checks=mass_refusals=0
    mass_budget_exhausted=False
    features={}
    for w in sorted(set(words)):
        row=records[w]
        if not row["phones"] or not row["senses"]:
            continue
        f={k:set(row[k+"s"]) for k in ("sense","lemma","phone")}
        f["similar"]=set(row.get("similar",()))
        f["near"]=set().union(*(near_keys(p) for p in f["phone"])) if strict else set()
        f["deletion"]=set().union(*(deletion_keys(p) for p in f["phone"])) if strict else set()
        features[w]=f
    relations=[("sense","sense"),("lemma","lemma"),("phone","phone"),
               ("similar","sense"),("sense","similar")]
    if strict:
        relations += [("near","near"),("phone","deletion"),("deletion","phone")]
    indexes={k:defaultdict(set) for k in ("sense","lemma","phone","similar","near","deletion")}
    membership=defaultdict(set)
    for slot,ws in slots.items():
        for w in ws:membership[w].add(slot)
    occupied=defaultdict(int)
    def insert(w):
        for k,values in features[w].items():
            for v in values:indexes[k][v].add(w)
        for slot in membership[w]:occupied[slot]+=1
    def remove(w):
        for k,values in features[w].items():
            for v in values:
                indexes[k][v].remove(w)
                if not indexes[k][v]:del indexes[k][v]
        for slot in membership[w]:occupied[slot]-=1
    for w in sorted(current):insert(w)
    required={s for s,n in occupied.items() if n}
    def blockers(w):
        result=set()
        f=features[w]
        for a,b in relations:
            for v in f[a]:
                result.update(indexes[b].get(v,()))
                if len(result)>1:return result
        return result
    def compatible(x,y):
        return not any(features[x][a]&features[y][b] for a,b in relations)
    # Rebuild the single-blocker buckets after productive sweeps. A word
    # blocked by two selected words can become available after one swap.
    # Global check budgets are shared across all sweeps, never reset.
    checks=0; exchanges=[]; truncated=0; exhausted=False
    sweep_counts=[]
    substitutions=[]; substitution_refusals=0; substitution_checks=0
    sweep_substitutions=[]
    ranked_sweeps=[]
    ranking_dimensions=[]
    ranking_counter=ranking_mass if ranking_mass is not None else pair_mass
    potential_fn=getattr(ranking_counter,"candidate_potential",None) if rank_capacity else None
    for _ in range(max_sweeps):
        if checks>=max_checks or (pair_mass is not None and mass_checks>=max_mass_checks):
            exhausted=checks>=max_checks
            mass_budget_exhausted=pair_mass is not None and mass_checks>=max_mass_checks
            break
        start=len(exchanges)
        buckets=defaultdict(list)
        for w in sorted(set(features)-current):
            hits=blockers(w)
            if len(hits)==1:buckets[next(iter(hits))].append(w)
        potential=potential_fn(current) if potential_fn is not None and buckets else None
        ranked_sweeps.append(potential is not None and bool(potential))
        dimensions=len(next(iter(potential.values()))) if potential else 0
        ranking_dimensions.append(dimensions)
        def candidate_key(w):
            gains=potential.get(w,()) if potential is not None else ()
            return (-prod(g+1 for g in gains),-priority.get(w,0),-records[w]["zipf"],w)
        for old in sorted(buckets):
            if old not in current:continue
            candidates=sorted(buckets[old],key=candidate_key)
            if len(candidates)>max_candidates:truncated+=1
            candidates=[w for w in candidates[:max_candidates] if w not in current and blockers(w)=={old}]
            critical={s for s in membership[old] if occupied[s]==1}
            for x,y in combinations(candidates,2):
                if checks>=max_checks:
                    exhausted=True
                    break
                checks+=1
                if not critical <= membership[x]|membership[y] or not compatible(x,y):continue
                if pair_mass is not None:
                    if mass_checks>=max_mass_checks:
                        mass_budget_exhausted=True
                        break
                    mass_checks+=1
                    proposed=pair_mass((current-{old})|{x,y})
                    if any(a<b for a,b in zip(proposed,current_mass)):
                        mass_refusals+=1
                        continue
                    current_mass=proposed
                remove(old);current.remove(old)
                insert(x);insert(y);current.update((x,y))
                exchanges.append({"removed":old,"added":[x,y]})
                break
            if exhausted or mass_budget_exhausted:break
        sweep_counts.append(len(exchanges)-start)
        # Prefer cardinality growth. Only on a stalled sweep, try replacing
        # one blocker with one alternative that strictly improves capacity.
        # The same global budgets, role guard and live blocker checks apply.
        sub_start=len(substitutions)
        if (allow_substitutions and pair_mass is not None and not sweep_counts[-1]
                and not exhausted and not mass_budget_exhausted):
            for old in sorted(buckets):
                if old not in current:continue
                candidates=sorted(buckets[old],key=candidate_key)
                for x in candidates[:max_candidates]:
                    if checks>=max_checks:
                        exhausted=True
                        break
                    if mass_checks>=max_mass_checks:
                        mass_budget_exhausted=True
                        break
                    checks+=1
                    if x in current or blockers(x)!={old}:continue
                    critical={s for s in membership[old] if occupied[s]==1}
                    if not critical<=membership[x]:continue
                    mass_checks+=1;substitution_checks+=1
                    proposed=pair_mass((current-{old})|{x})
                    if proposed==current_mass or any(a<b for a,b in zip(proposed,current_mass)):
                        substitution_refusals+=1
                        continue
                    current_mass=proposed
                    remove(old);current.remove(old)
                    insert(x);current.add(x)
                    substitutions.append({"removed":old,"added":[x]})
                    break
                if exhausted or mass_budget_exhausted:break
        sweep_substitutions.append(len(substitutions)-sub_start)
        if exhausted or mass_budget_exhausted or not (sweep_counts[-1] or sweep_substitutions[-1]):break
    # Refill the complete original pool. The supplied selector remains
    # authoritative for every conflict and all final rejection witnesses.
    # Alias-priority wrappers can alter this ordering; refuse any result
    # which does not retain the verified exchanged set.
    priority2={w:int(w in current) for w in words}
    final,rejected=select(words,records,strict,priority2)
    mass_receipt={"massChecks":mass_checks,"massRefusals":mass_refusals,
                  "massCheckBudget":max_mass_checks if pair_mass is not None else None,
                  "candidateCap":max_candidates,
                  "massCheckBudgetExhausted":mass_budget_exhausted,
                  "sweepBudget":max_sweeps,"sweepExchanges":sweep_counts,
                  "sweepBudgetReached":len(sweep_counts)==max_sweeps and bool(sweep_counts[-1] or sweep_substitutions[-1]),
                  "substitutions":len(substitutions),"substitutionChecks":substitution_checks,
                  "substitutionRefusals":substitution_refusals,"sweepSubstitutions":sweep_substitutions,
                  "substitutionExamples":substitutions[:16],
                  "candidateRanking":("single-insertion-all-capacities-product-v2" if any(n>2 for n in ranking_dimensions)
                                      else "single-insertion-pair-product-v1" if any(n==2 for n in ranking_dimensions)
                                      else "role-frequency"),
                  "candidateRankingDimensions":ranking_dimensions,
                  "candidateRankingScope":("all-capacities" if any(n>2 for n in ranking_dimensions)
                                           else "pair-only" if any(n==2 for n in ranking_dimensions)
                                           else "role-frequency"),
                  "liveCapacityDimensions":len(current_mass) if current_mass is not None else 0,
                  "capacityRankedSweeps":ranked_sweeps}
    if not current<=set(final):
        return None,None,{"status":"refused-refill-order","exchanges":len(exchanges),"checks":checks,**mass_receipt}
    verified,unexpected=select(final,records,strict)
    assert verified==final and not unexpected
    assert len(final)>=len(kept)+len(exchanges)
    assert required<={s for w in final for s in membership[w]}
    return final,rejected,{"status":"complete","initialWords":len(kept),"finalWords":len(final),
        "exchanges":len(exchanges),"refilled":len(final)-len(current),"checks":checks,"checkBudget":max_checks,
        "truncatedBuckets":truncated,"checkBudgetExhausted":exhausted,"examples":exchanges[:16],**mass_receipt}
