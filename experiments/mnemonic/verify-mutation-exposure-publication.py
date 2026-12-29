"""Independent integer mutation-exposure publication verification.

Recomputes full-language counts from the original grammar and locks.
Observed trace totals are checked as recorded, not independently replayed.
"""
import argparse
import functools
import hashlib
import json
import math
from pathlib import Path
import statistics

def require(ok, msg):
    if not ok:
        raise ValueError(msg)

def digest(b):
    return hashlib.sha256(b).hexdigest()

def read(path, expected=None):
    b = path.read_bytes()
    require(expected is None or digest(b) == expected, f"Digest mismatch: {path}")
    return json.loads(b)

def close(a,b):
    return math.isclose(a,b,rel_tol=1e-13,abs_tol=0)

def verify(source, artifact, ledger):
    original = read(source/"report.json", ledger["source"]["originalReportSha256"])
    report = read(artifact/"report.json", ledger["source"]["reportSha256"])
    require(report["schema"]=="BFL-mutation-exposure/1", "report schema")
    ref = original["source"]["referenceId"]
    require(ref==ledger["referenceId"]==report["referenceId"], "reference")
    require(report["sourceReportSha256"]==ledger["source"]["originalReportSha256"], "source receipt")
    g = read(source/(ref+".genome.json"))
    require(digest(json.dumps(g,separators=(",",":"),sort_keys=True).encode())==ref,"genome identity")
    xs = [(digest(f"BFL-mutation-exposure/1:{w}:{i}".encode())+digest(f"BFL-mutation-exposure/1:{w}:{i}:extra".encode()))[:2*w]
          for w in (32,33) for i in range(512)]
    require(len(set(xs))==1024 and digest(json.dumps(xs,separators=(",",":")).encode())==report["fixtureSha256"]==ledger["fixtureSha256"],"fixture receipt")
    @functools.lru_cache(None)
    def counts(exclusions):
        bans = {}
        for s,n,e,k in exclusions:
            bans.setdefault((s,n,e),set()).add(k)
        def count(s,graph,w):
            @functools.lru_cache(None)
            def f(n,l):
                if l==0:
                    return int(graph["nodes"][n]["accept"])
                return sum((len(e["words"])-len(bans.get((s,n,i),())))*f(e["to"],l-1)
                           for i,e in enumerate(graph["nodes"][n]["edges"]))
            return f(graph["start"],w)
        return tuple(sum(count(s,t["graph"],w) for s,t in enumerate(g["resources"]["sentences"])) for w in (2,3))
    def cap(A,B,W):
        return sum(math.comb(a+(W-2*a)//3,a)*math.perm(A,a)*math.perm(B,(W-2*a)//3)
                   for a in range(W//2+1) if (W-2*a)%3==0)
    A,B = counts(())
    require((str(A),str(B))==(ledger["shortClauses"],ledger["longClauses"]),"radices")
    expected = []
    require([run["seed"] for run in original["runs"]]==list(range(0x4d464501,0x4d464509)),"seed coverage")
    for run in original["runs"]:
        lock = read(source/f'proposals-{run["seed"]}.json',run["lockSha256"])
        seen = set()
        for c in lock["pool"]:
            if c["status"]=="qualified" and c["id"] not in seen:
                seen.add(c["id"])
                expected.append((run["seed"],c))
    require(len(expected)==len(report["rows"])==127,"candidate coverage")
    for row,(seed,c) in zip(report["rows"],expected):
        require((row["seed"],row["id"],row["edit"],row["localGain"])==(seed,c["id"],c["edit"]["edges"],c["localGain"]),"candidate lock")
        edits=tuple((e["sentence"],e["node"],e["index"],e["rank"]) for e in row["edit"])
        require(len(edits)==2 and len(set(edits))==2,"edit count")
        for (s,n,i,k),e in zip(edits,row["edit"]):
            words=g["resources"]["sentences"][s]["graph"]["nodes"][n]["edges"][i]["words"]
            require(0<=k<len(words) and words[k]==e["before"],"edited rank")
        for w,W in ((32,23),(33,24)):
            q=row["byWidth"][str(w)]
            C=cap(A,B,W)
            require(len(q["perEdit"])==2,"individual edit results")
            for ex,out in [(edits,q["exact"])]+[((z,),o) for z,o in zip(edits,q["perEdit"])]:
                a,b=counts(ex)
                h=C-cap(a,b,W)
                require((A,B,A-a,B-b,C,h)==tuple(int(out[k]) for k in ("shortClauses","longClauses","affectedShortClauses","affectedLongClauses","storyCapacity","affectedStories")),"exact count")
                require(close(h/C,out["fullRankExposure"]),"exposure ratio")
            h=int(q["exact"]["affectedStories"])
            F=1<<(8*w+32)
            P=1<<(8*w)
            require(q["frameBounds"]==dict(allocatedFrameCount=str(F),lowerAffectedFrameCount=str(max(0,F-(C-h))),upperAffectedFrameCount=str(min(F,h)),nativeUpperAffectedPayloadCount=str(min(P,h))),"cardinality bounds")
            for key,n in (("native",512),("priorShared",64)):
                a=q[key]
                require(a["n"]==n and 0<=a["hit"]<=n and len(a["perEdit"])==2,"recorded sample denominator")
                require(max(a["perEdit"])<=a["hit"]<=sum(a["perEdit"]) and all(0<=v<=n for v in a["perEdit"]),"recorded union counts")
    require(report["counts"]==ledger["counts"]==dict(candidates=127,newFixtures=1024,nativeCandidatePayloadPairs=130048,priorSharedPairs=16256),"counts")
    for w in ("32","33"):
        rows=[r["byWidth"][w] for r in report["rows"]]
        vals=[r["exact"]["fullRankExposure"] for r in rows]
        stats=dict(candidates=len(rows),structurallyReachable=sum(x>0 for x in vals),zeroFullRankExposure=sum(x==0 for x in vals),
                   meanFullRankExposure=statistics.mean(vals),nativeObservedCandidates=sum(r["native"]["hit"]>0 for r in rows),
                   nativeHits=sum(r["native"]["hit"] for r in rows),nativePairs=sum(r["native"]["n"] for r in rows),
                   priorSharedHits=sum(r["priorShared"]["hit"] for r in rows),priorSharedPairs=sum(r["priorShared"]["n"] for r in rows))
        for k,v in stats.items():
            require(close(v,report["byWidth"][w][k]) and close(v,ledger["byWidth"][w][k]),f"{w}/{k}")
        for k,v in dict(min=min(vals),median=statistics.median(vals),max=max(vals)).items():
            require(close(v,ledger["byWidth"][w]["distribution"][k]),f"{w}/{k}")
    print("PASS: exact structural counts, source receipts, conservative bounds, recorded sample totals (not native replay)")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("source",type=Path)
    p.add_argument("artifact",type=Path)
    p.add_argument("ledger",type=Path)
    a=p.parse_args()
    verify(a.source,a.artifact,read(a.ledger))
