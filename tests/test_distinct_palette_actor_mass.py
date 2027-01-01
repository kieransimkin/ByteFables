import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"experiments"/"mnemonic"))
from distinct_palette_actor_mass import ActorPairMass
from distinct_palette_pair_mass import PairMass
from distinct_palette_exchanges import improve_palette
from distinct_palette_portfolio import select_portfolio
from build_distinct_palette import select_distinct, near_keys, deletion_keys


class ActorMassTests(unittest.TestCase):
    def test_join_against_brute_force(self):
        groups=[{"id":"broad-adjectival-plural","first":["a","a","b","c"],"second":["b","d","e","f"]},
                {"id":"animate-past-event","first":["b","d","e","g"],"second":["a","c","d","h"]}]
        evidence={w:{"zipf":z,"syllables":n} for w,z,n in
                  [("a",2.50,1),("b",4,3),("c",4,2),("d",4,3),("e",2.53,1),("f",4,2),("g",4,1),("h",4,3)]}
        q=ActorPairMass(groups,evidence)
        words=sorted(evidence)
        for mask in range(1<<len(words)):
            kept={w for i,w in enumerate(words) if mask&(1<<i)}
            expected=[]
            for cap,floor in ((6,2.50),(5,2.53)):
                triples={(a,b,c) for a in groups[0]["first"] for b in groups[0]["second"]
                         for c in groups[1]["second"] if b in groups[1]["first"]
                         and {a,b,c}<=kept and all(evidence[w]["zipf"]>=floor for w in (a,b,c))
                         and sum(evidence[w]["syllables"] for w in (a,b,c))<=cap+2}
                expected.append(len(triples))
            self.assertEqual(q(iter(kept))[2:],tuple(expected))
        with self.assertRaises(ValueError):ActorPairMass(groups[:1],evidence)

    def test_guard_refuses_pair_improvement_that_loses_actor_events(self):
        def rec(sense,phone):
            return {"senses":{sense},"lemmas":set(),"phones":{(phone,)},"zipf":4}
        rows={"old":rec("x","OW"),"new":rec("x","N"),"actor":rec("y","A"),
              "action":rec("z","D"),"bell":rec("b","B"),"drum":rec("c","R")}
        groups=[{"id":"broad-adjectival-plural","first":["old"],"second":["actor"]},
                {"id":"animate-past-event","first":["actor"],"second":["action"]},
                {"id":"other","first":["new"],"second":["bell","drum"]}]
        q=ActorPairMass(groups,{w:{"zipf":4,"syllables":1} for w in rows})
        initial=sorted(set(rows)-{"new"})
        proposed=sorted(set(rows)-{"old"})
        self.assertEqual(q(initial),(2,2,1,1))
        self.assertEqual(q(proposed),(3,3,0,0))
        def run(counter):
            return improve_palette(rows,rows,False,initial,{}, {},
                select_distinct,near_keys,deletion_keys,pair_mass=counter)
        self.assertEqual(run(lambda ws:q(ws)[:2])[0],proposed)
        kept,_,r=run(q)
        self.assertEqual(kept,initial)
        self.assertEqual(r["substitutions"],0)
        self.assertGreater(r["substitutionRefusals"],0)
        self.assertEqual(select_distinct(kept,rows)[1],{})


    def test_portfolio_preserves_join_even_with_all_original_roles_occupied(self):
        words="old new adjective desc-only action-only action bell drum extra".split()
        rows={w:{"senses":{w},"lemmas":set(),"phones":{(w,)},"zipf":4} for w in words}
        rows["new"]["senses"]={"old"}
        groups=[{"id":"broad-adjectival-plural","first":["adjective"],"second":["old","desc-only"]},
                {"id":"animate-past-event","first":["old","action-only"],"second":["action"]},
                {"id":"other","first":["new"],"second":["bell","drum","extra"]}]
        q=ActorPairMass(groups,{w:{"zipf":4,"syllables":1} for w in words})
        initial=sorted(set(words)-{"new"})
        proposed=sorted(set(words)-{"old"})
        slots={g["id"]+":"+side:set(g[side]) for g in groups for side in ("first","second")}
        self.assertTrue(all(v.intersection(proposed) for v in slots.values() if v.intersection(initial)))
        self.assertEqual(q(initial),(4,4,1,1))
        self.assertEqual(q(proposed),(5,5,0,0))
        def run(counter):
            return select_portfolio(words,rows,False,{"old":1},slots,
                select_distinct,near_keys,deletion_keys,pair_mass=counter)
        self.assertEqual(run(lambda ws:q(ws)[:2])[0],proposed)
        kept,_,receipt=run(q)
        self.assertEqual(kept,initial)
        self.assertEqual(receipt["selectedGroupPairMass"],(4,4))
        self.assertEqual(receipt["selectedActorTripleMass"],(1,1))
        self.assertTrue(any(c["projectedGroupPairMass"]==(5,5) and not c["admissible"]
                            and not c["lostBaselineSlots"] for c in receipt["candidates"]))


    def test_candidate_potential_matches_exact_pair_and_actor_insertions(self):
        groups=[{"id":"broad-adjectival-plural","first":["a","a","b","c"],"second":["b","d","e","f"]},
                {"id":"animate-past-event","first":["b","d","e","g"],"second":["a","c","d","h"]}]
        evidence={w:{"zipf":z,"syllables":n} for w,z,n in
                  [("a",2.50,1),("b",4,3),("c",4,2),("d",4,3),
                   ("e",2.53,1),("f",4,2),("g",4,1),("h",4,3)]}
        q=ActorPairMass(groups,evidence)
        words=sorted(evidence)
        for mask in range(1<<len(words)):
            kept={w for i,w in enumerate(words) if mask&(1<<i)}
            baseline=q(kept)
            scores=q.candidate_potential(kept)
            self.assertIsNotNone(scores)
            self.assertEqual(set(scores),set(words)-kept)
            for w in set(words)-kept:
                expected=tuple(a-b for a,b in zip(q(kept|{w}),baseline))
                self.assertEqual(scores[w],expected)

    def test_actor_triple_gain_changes_capped_candidate_order(self):
        def rec(senses,phone):
            return {"senses":set(senses),"lemmas":set(),"phones":{(phone,)},"zipf":4}
        rows={"old":rec({"s1","s2"},"OW"),"low-a":rec({"s1"},"LA"),
              "low-b":rec({"s2"},"LB"),"rich-a":rec({"s1"},"RA"),
              "rich-b":rec({"s2"},"RB"),"adjective":rec({"adj"},"ADJ"),
              "action":rec({"act"},"ACT"),"bell-1":rec({"bell-1"},"BEL1"),
              "bell-2":rec({"bell-2"},"BEL2"),"bell-3":rec({"bell-3"},"BEL3"),
              "bell-4":rec({"bell-4"},"BEL4")}
        groups=[{"id":"broad-adjectival-plural","first":["adjective"],
                 "second":["old","rich-a","rich-b"]},
                {"id":"animate-past-event","first":["old","rich-a","rich-b"],
                 "second":["action"]}]
        groups.extend({"id":"low-pair-"+str(i),"first":["low-a","low-b"],
                       "second":["bell-"+str(i+1)]} for i in range(4))
        evidence={w:{"zipf":4,"syllables":1} for w in rows}
        pair=PairMass(groups,evidence)
        actor=ActorPairMass(groups,evidence)
        initial=["adjective","old","action","bell-1","bell-2","bell-3","bell-4"]
        priority={"low-a":100,"low-b":90}
        def run(ranking_mass):
            return improve_palette(rows,rows,False,initial,{},priority,
                select_distinct,near_keys,deletion_keys,max_candidates=2,
                max_mass_checks=1,max_sweeps=1,allow_substitutions=False,
                pair_mass=actor,ranking_mass=ranking_mass)
        pair_kept,_,pair_receipt=run(pair)
        actor_kept,_,actor_receipt=run(actor)
        self.assertEqual(set(pair_kept),set(initial))
        self.assertEqual(set(actor_kept),{"adjective","action","bell-1","bell-2","bell-3","bell-4","rich-a","rich-b"})
        self.assertEqual(actor(pair_kept)[2:],actor(initial)[2:])
        self.assertEqual(actor(pair_kept)[2:],(1,1))
        self.assertEqual(actor(actor_kept)[2:],(2,2))
        self.assertEqual(pair_receipt["candidateRanking"],"single-insertion-pair-product-v1")
        self.assertEqual(pair_receipt["candidateRankingDimensions"],[2])
        self.assertEqual(pair_receipt["candidateRankingScope"],"pair-only")
        self.assertEqual(pair_receipt["liveCapacityDimensions"],4)
        self.assertEqual(pair_receipt["massRefusals"],1)
        self.assertEqual(actor_receipt["candidateRanking"],"single-insertion-all-capacities-product-v2")
        self.assertEqual(actor_receipt["candidateRankingDimensions"],[4])
        self.assertEqual(actor_receipt["candidateRankingScope"],"all-capacities")
        self.assertEqual(actor_receipt["liveCapacityDimensions"],4)
        self.assertEqual(actor_receipt["massChecks"],1)
        self.assertEqual(select_distinct(actor_kept,rows)[1],{})

    def test_actor_triple_uses_compiler_total_cap_not_pairwise_caps(self):
        groups=[{"id":"broad-adjectival-plural","first":["adjective"],"second":["actor"]},
                {"id":"animate-past-event","first":["actor"],"second":["action"]}]
        evidence={w:{"zipf":4,"syllables":n} for w,n in
                  [("adjective",3),("actor",3),("action",1)]}
        q=ActorPairMass(groups,evidence)
        self.assertEqual(q.actor_mass(set(evidence)),(1,1))
        # The strict base cap is five, but the described-event compiler is
        # invoked with cap+2, so this seven-syllable triple remains eligible.

if __name__=="__main__":unittest.main()
