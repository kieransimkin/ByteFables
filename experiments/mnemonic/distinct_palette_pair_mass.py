"""Exact distinct Cartesian-group pair counts for palette comparisons.

Exclude the frozen irregular pair graph and anchors: this is a useful
capacity proxy, not the compiled language or its achievable schedule.
"""
from collections import defaultdict, Counter
from math import floor

class PairMass:
    def __init__(self, groups, evidence):
        assert len(groups)<=32
        self.first=defaultdict(int)
        self.second=[]
        for i,g in enumerate(groups):
            for w in g["first"]:self.first[w]|=1<<i
            self.second.append(set(g["second"]))
        self.quality={}
        for w in set(self.first).union(*self.second):
            row=evidence.get(w,{})
            z,n=row.get("zipf"),row.get("syllables")
            if isinstance(z,(int,float)) and isinstance(n,int) and 1<=n<=3:
                self.quality[w]=(floor(z*100+0.5),n)

    def count(self, kept, cap, minimum):
        eligible={w:n for w in kept if w in self.quality
                  for z,n in [self.quality[w]] if z>=minimum}
        roots=Counter((self.first[w],n) for w,n in eligible.items() if w in self.first)
        suffix_bins={}
        mass=0
        for (mask,n),multiplicity in roots.items():
            if mask not in suffix_bins:
                heads=set().union(*(s for i,s in enumerate(self.second) if mask&(1<<i)))
                suffix_bins[mask]=Counter(eligible[w] for w in heads if w in eligible)
            mass+=multiplicity*sum(k for length,k in suffix_bins[mask].items() if length+n<=cap)
        return mass

    def __call__(self, kept):
        return (self.count(kept,6,250),self.count(kept,5,253))
