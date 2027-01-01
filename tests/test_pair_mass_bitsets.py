import random
import sys
import unittest
from pathlib import Path
from math import floor
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"experiments"/"mnemonic"))
from distinct_palette_pair_mass import PairMass


class PairMassBitsetTests(unittest.TestCase):
    def test_overlaps_dual_roles_quality_and_fallback(self):
        class SetsOnly(PairMass):
            MAX_BITSET_BYTES=0
        groups=[{"first":["a","a","b","c"],"second":["a","d","e"]},
                {"first":["a","d"],"second":["b","d","f"]},
                {"first":["b","f","g"],"second":["c","e","g"]}]
        evidence={w:{"zipf":z,"syllables":n} for w,z,n in
                  [("a",2.495,1),("b",2.525,2),("c",2.49,3),("d",4,3),
                   ("e",3,2),("f",3,4)]}
        words=list("abcdefg")+["outside"]
        fast=PairMass(groups,evidence)
        slow=SetsOnly(groups,evidence)
        self.assertIsNotNone(fast.bitsets)
        self.assertIsNone(slow.bitsets)
        for mask in range(1<<len(words)):
            kept=[w for i,w in enumerate(words) if mask&(1<<i)]
            kept+=kept[:2]
            for cap,minimum in [(1,250),(4,200),(5,253),(6,250),(7,400)]:
                eligible={w for w in kept if w in evidence and
                          1<=evidence[w]["syllables"]<=3 and
                          floor(evidence[w]["zipf"]*100+0.5)>=minimum}
                expected=len({(x,y) for g in groups for x in g["first"] for y in g["second"]
                              if x in eligible and y in eligible and
                              evidence[x]["syllables"]+evidence[y]["syllables"]<=cap})
                self.assertEqual(fast.count(iter(kept),cap,minimum),expected)
                self.assertEqual(slow.count(iter(kept),cap,minimum),expected)
            self.assertEqual(fast(iter(kept)),slow(iter(kept)))

    def test_random_groups_and_empty_pool(self):
        rng=random.Random(403)
        self.assertEqual(PairMass([],{})(["outside"]),(0,0))
        words=[str(i) for i in range(24)]
        evidence={w:{"zipf":rng.choice([2.49,2.50,2.53,4]),"syllables":rng.randrange(1,4)} for w in words}
        for count in (1,4,16,32):
            groups=[{side:rng.sample(words,rng.randrange(1,24)) for side in ("first","second")} for _ in range(count)]
            q=PairMass(groups,evidence)
            for _ in range(24):
                kept=rng.sample(words,rng.randrange(25))
                for cap,minimum in ((6,250),(5,253)):
                    self.assertEqual(q.count(kept,cap,minimum),q._count_sets(kept,cap,minimum))


    def test_candidate_potential_matches_exact_insertion(self):
        class SetsOnly(PairMass):
            MAX_BITSET_BYTES=0
        groups=[{"first":["a","a","b","c"],"second":["a","d","e"]},
                {"first":["a","d"],"second":["b","d","f"]},
                {"first":["b","f","g"],"second":["c","e","g"]}]
        evidence={w:{"zipf":z,"syllables":n} for w,z,n in
                  [("a",2.495,1),("b",2.525,2),("c",2.49,3),("d",4,3),
                   ("e",3,2),("f",3,4),("g",4,1)]}
        words=list("abcdefg")+["outside"]
        q=PairMass(groups,evidence)
        self.assertIsNone(SetsOnly(groups,evidence).candidate_potential(words))
        for mask in range(1<<len(words)):
            kept={w for i,w in enumerate(words) if mask&(1<<i)}
            baseline=q(kept)
            scores=q.candidate_potential(iter(kept))
            self.assertEqual(set(scores),set(q.quality)-kept)
            for w in set(words)-kept:
                expected=tuple(a-b for a,b in zip(q(kept|{w}),baseline))
                self.assertEqual(scores.get(w,(0,0)),expected)

if __name__=="__main__":unittest.main()
