"""Exact distinct Cartesian-group pair counts for palette comparisons.

Exclude the frozen irregular pair graph and anchors: this is a useful
capacity proxy, not the compiled language or its achievable schedule.
"""
from collections import defaultdict, Counter
from math import floor

class PairMass:
    # Bound persistent bitset storage; unusual highly overlapping inputs
    # retain the original exact set-based counting path.
    MAX_BITSET_BYTES = 8 * 1024 * 1024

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
        self.index={w:i for i,w in enumerate(sorted(self.quality))}
        self.byte_count=(len(self.index)+7)//8
        patterns=defaultdict(list)
        for w,mask in self.first.items():
            if w in self.index:patterns[mask].append(w)
        self.bitsets=None
        # Conservative allowance for Python int storage plus container
        # overhead; count both stored patterns and temporary group masks.
        estimate=(2*len(patterns)+2*len(groups)+12)*(2*self.byte_count+128)
        if estimate<=self.MAX_BITSET_BYTES:
            suffixes=[self._bits(ws) for ws in self.second]
            self.bitsets=[]
            for mask,ws in sorted(patterns.items()):
                suffix=0
                for i,bits in enumerate(suffixes):
                    if mask&(1<<i):suffix|=bits
                self.bitsets.append((self._bits(ws),suffix))
            self.syllables=tuple(self._bits(w for w,(_,n) in self.quality.items() if n==length)
                                 for length in (1,2,3))
            self.thresholds={minimum:self._bits(w for w,(z,_) in self.quality.items() if z>=minimum)
                             for minimum in (250,253)}

    def _bits(self, words):
        data=bytearray(self.byte_count)
        for w in words:
            i=self.index.get(w)
            if i is not None:data[i//8]|=1<<(i%8)
        return int.from_bytes(data,"little")

    def candidate_potential(self, kept):
        """Exact single-insertion pair gain against a fixed selected set.

        This is a ranking snapshot, not an exchange acceptance test:
        removing a blocker or adding another candidate can change the gain.
        Return None on the memory-bounded set-only path.
        """
        if self.bitsets is None:return None
        kept=set(kept)
        selected=self._bits(kept)
        # Root/suffix membership signatures deduplicate group overlap.
        reverse=defaultdict(int)
        for i,ws in enumerate(self.second):
            for w in ws:
                if w in self.quality:reverse[w]|=1<<i
        roots=[self._bits(w for w in kept if self.first.get(w,0)&(1<<i))
               for i in range(len(self.second))]
        suffixes=[self._bits(w for w in kept if w in ws) for ws in self.second]
        scores={}
        for cap,minimum in ((6,250),(5,253)):
            eligible=selected&self.thresholds[minimum]
            limits={n:0 for n in (1,2,3)}
            for n in limits:
                for m,bits in enumerate(self.syllables,1):
                    if n+m<=cap:limits[n]|=eligible&bits
            cache={}
            def partners(mask,n,side):
                key=(mask,n,side)
                if key not in cache:
                    union=0
                    for i,bits in enumerate(suffixes if side==0 else roots):
                        if mask&(1<<i):union|=bits
                    cache[key]=(union&limits[n]).bit_count()
                return cache[key]
            for w,(z,n) in self.quality.items():
                if w in kept:continue
                value=0
                if z>=minimum:
                    a,b=self.first.get(w,0),reverse.get(w,0)
                    value=partners(a,n,0)+partners(b,n,1)
                    # Neither orientation above contains the new word.
                    # Count a legal self-pair exactly once.
                    if a&b and 2*n<=cap:value+=1
                scores.setdefault(w,[]).append(value)
        return {w:tuple(v) for w,v in scores.items()}

    def _count_sets(self, kept, cap, minimum):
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

    def _count_bits(self, selected, cap, minimum):
        threshold=self.thresholds.get(minimum)
        if threshold is None:
            threshold=self._bits(w for w,(z,_) in self.quality.items() if z>=minimum)
        eligible=selected&threshold
        bins=tuple(eligible&bits for bits in self.syllables)
        mass=0
        for roots,suffixes in self.bitsets:
            a=roots&eligible
            b=suffixes&eligible
            if not a or not b:continue
            if cap>=6:
                mass+=a.bit_count()*b.bit_count()
            else:
                for n,root_bin in enumerate(bins,1):
                    count=(a&root_bin).bit_count()
                    if count:
                        mass+=count*sum((b&suffix_bin).bit_count()
                                        for m,suffix_bin in enumerate(bins,1) if n+m<=cap)
        return mass

    def count(self, kept, cap, minimum):
        if self.bitsets is None:return self._count_sets(kept,cap,minimum)
        return self._count_bits(self._bits(kept),cap,minimum)

    def __call__(self, kept):
        if self.bitsets is None:
            # Materialise once so an iterator can supply both settings.
            kept=set(kept)
            return (self._count_sets(kept,6,250),self._count_sets(kept,5,253))
        selected=self._bits(kept)
        return (self._count_bits(selected,6,250),self._count_bits(selected,5,253))
