import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"experiments"/"mnemonic"))
from distinct_palette_pair_mass import PairMass
from distinct_palette_portfolio import select_portfolio
from build_distinct_palette import select_distinct, near_keys, deletion_keys

class PairMassTests(unittest.TestCase):
    def test_union_deduplicates_and_filters_by_quality(self):
        groups=[{"first":["red","blue"],"second":["bells","drums"]},
                {"first":["red","green"],"second":["bells","stars"]}]
        evidence={w:{"zipf":4,"syllables":n} for w,n in
                  {"red":1,"blue":2,"green":3,"bells":3,"drums":2,"stars":3}.items()}
        evidence["stars"]["zipf"]=2.50
        kept=set(evidence)
        q=PairMass(groups,evidence)
        self.assertEqual(q(kept),(7,4))
        for mask in range(1<<len(kept)):
            selected={w for i,w in enumerate(sorted(kept)) if mask&(1<<i)}
            for cap,minimum in [(6,250),(5,253)]:
                expected={(x,y) for g in groups for x in g["first"] for y in g["second"]
                          if x in selected and y in selected and
                          all(evidence[w]["zipf"]*100>=minimum for w in (x,y)) and
                          evidence[x]["syllables"]+evidence[y]["syllables"]<=cap}
                self.assertEqual(q.count(selected,cap,minimum),len(expected))

    def test_portfolio_rejects_larger_alphabet_with_lower_useful_mass(self):
        def rec(senses,phone,z):
            return {"senses":set(senses),"lemmas":set(),"phones":{tuple(phone.split())},"zipf":z}
        rows={"hub":rec(["a","b"],"HH AH B",9),
              "leaf":rec(["a"],"L IY F",4),
              "branch":rec(["b"],"B R AE N CH",4),
              "bell":rec(["c"],"B EH L",4)}
        evidence={w:{"zipf":4,"syllables":1} for w in rows}
        q=PairMass([{"first":["hub"],"second":["bell"]}],evidence)
        kept,removed,receipt=select_portfolio(rows,rows,False,{},{"role":set(rows)},
            select_distinct,near_keys,deletion_keys,pair_mass=q)
        self.assertEqual(kept,["bell","hub"])
        self.assertEqual(receipt["baselineGroupPairMass"],(1,1))
        self.assertEqual(receipt["selectedGroupPairMass"],(1,1))
        self.assertEqual(receipt["exchange"]["status"],"refused-pair-mass-regression")
        self.assertEqual(select_distinct(kept,rows)[1],{})

if __name__=="__main__":unittest.main()
