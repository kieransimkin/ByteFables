"""Pre-grounding capacity of the described plural-actor event join."""
from distinct_palette_pair_mass import PairMass


class ActorPairMass(PairMass):
    """Pair union plus adjective/actor/action join counts at both settings.

    The two adjacent pairs must meet their original syllable cap; the
    triple must meet cap+2. No anchors, root reservations or story states
    are modelled here, so this is a proxy, not compiled capacity.
    """

    def __init__(self, groups, evidence):
        super().__init__(groups,evidence)
        descriptions=[g for g in groups if g["id"]=="broad-adjectival-plural"]
        actions=[g for g in groups if g["id"]=="animate-past-event"]
        if len(descriptions)!=1 or len(actions)!=1:
            raise ValueError("actor proxy requires unique description and action groups")
        d,a=descriptions[0],actions[0]
        self.actor_roles=(set(d["first"]),set(d["second"])&set(a["first"]),set(a["second"]))

    def actor_mass(self, kept):
        # Each group is Cartesian. Count distinct tokens once per role,
        # with independent role choices as in the existing actor join.
        bins=[[0]*4 for _ in range(3)]
        strict=[[0]*4 for _ in range(3)]
        for i,role in enumerate(self.actor_roles):
            for w in role.intersection(kept):
                if w not in self.quality:continue
                z,n=self.quality[w]
                if z>=250:bins[i][n]+=1
                if z>=253:strict[i][n]+=1
        return self._count_actor_bins(bins,6),self._count_actor_bins(strict,5)

    @staticmethod
    def _count_actor_bins(rows,cap):
        return sum(rows[0][a]*rows[1][b]*rows[2][c]
                   for a in (1,2,3) for b in (1,2,3) for c in (1,2,3)
                   if a+b<=cap and b+c<=cap and a+b+c<=cap+2)

    def candidate_potential(self,kept):
        """Append exact one-insertion actor-triple gains to the pair gains.

        Scores are a fixed selected-set snapshot for ranking only. The live
        full-capacity check remains authoritative during an exchange.
        """
        pair_scores=super().candidate_potential(kept)
        if pair_scores is None:return None
        kept=set(kept)
        actor_scores={}
        for cap,minimum in ((6,250),(5,253)):
            bins=[[0]*4 for _ in range(3)]
            for i,role in enumerate(self.actor_roles):
                for w in role.intersection(kept):
                    if w in self.quality:
                        z,n=self.quality[w]
                        if z>=minimum:bins[i][n]+=1
            before=self._count_actor_bins(bins,cap)
            for w,(z,n) in self.quality.items():
                if w in kept:continue
                gain=0
                if z>=minimum and any(w in role for role in self.actor_roles):
                    proposed=[row.copy() for row in bins]
                    for i,role in enumerate(self.actor_roles):
                        if w in role:proposed[i][n]+=1
                    gain=self._count_actor_bins(proposed,cap)-before
                actor_scores.setdefault(w,[]).append(gain)
        return {w:(*pair, *actor_scores[w]) for w,pair in pair_scores.items()}

    def __call__(self, kept):
        kept=set(kept)
        return (*super().__call__(kept),*self.actor_mass(kept))
