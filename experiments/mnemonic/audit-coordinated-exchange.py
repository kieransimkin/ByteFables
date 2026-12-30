"""Independent structural, lock and recorded-observation audit.

Does not replay random proposal sampling, embedding scores, native encodings,
or finite corruption tests. The source report digest must be obtained separately.
"""
import argparse
from collections import Counter
from copy import deepcopy
from functools import lru_cache
import hashlib
import json
import math
from pathlib import Path
from statistics import mean

DOMAIN = "BFL-coordinated-exchange/1"
SEEDS = list(range(0x4d464901, 0x4d464909))
STRENGTHS = [64, 256]
ARMS = ["random", "semantic"]
WIDTHS = [32, 33]
N = 64
KEYS = ["nativeDelta", "sharedDelta", "nativeDistance", "sharedDistance",
        "sharedHits", "coherenceDelta"]
STORY_HASHES = [mode+role+"Sha256" for mode in ("native","shared")
                for role in ("Reference","Candidate")]

def require(ok, message):
    if not ok:
        raise ValueError(message)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def canonical(x):
    return json.dumps(x, sort_keys=True, ensure_ascii=False, separators=(",",":")).encode()

def read(path, expected=None):
    raw = path.read_bytes()
    actual = sha(raw)
    require(expected is None or actual == expected, f"digest mismatch: {path}")
    return json.loads(raw), actual

def hex64(x):
    return isinstance(x,str) and len(x)==64 and all(c in "0123456789abcdef" for c in x)

def finite(x):
    return type(x) in (int,float) and math.isfinite(x)

def equal(a,b,path="report"):
    if finite(a) and finite(b):
        require(math.isclose(a,b,rel_tol=1e-12,abs_tol=1e-14),f"{path}: {a} != {b}")
    elif isinstance(a,dict):
        require(isinstance(b,dict) and a.keys()==b.keys(),f"{path}: keys")
        for k,v in a.items():
            equal(v,b[k],f"{path}.{k}")
    elif isinstance(a,list):
        require(isinstance(b,list) and len(a)==len(b),f"{path}: length")
        for i,(v,w) in enumerate(zip(a,b)):
            equal(v,w,f"{path}[{i}]")
    else:
        require(type(a)==type(b) and a==b,f"{path}: mismatch")

def fixtures(seed,split,n):
    xs=[]
    for w in WIDTHS:
        for i in range(n):
            key=f"{DOMAIN}:{seed}:{split}:{w}:{i}"
            xs.append((sha(key.encode())+sha((key+":extra").encode()))[:2*w])
    return xs

def edge_at(g,key):
    s,n,e=key
    return g["resources"]["sentences"][s]["graph"]["nodes"][n]["edges"][e]

def outgoing(g,key):
    s,n,_=key
    return {w for e in g["resources"]["sentences"][s]["graph"]["nodes"][n]["edges"] for w in e["words"]}

def reconstruct(reference, edits, strength):
    require(len(edits)==2*strength,"changed-position count")
    result=deepcopy(reference)
    positions=set()
    edge_counts=Counter()
    outgoing_cache={}
    for edit in edits:
        require(set(edit)=={"sentence","node","index","rank","before","after"},"edit schema")
        key=(edit["sentence"],edit["node"],edit["index"])
        rank=edit["rank"]
        require(type(rank) is int and rank>=0,"position")
        pos=(*key,rank)
        require(pos not in positions,"duplicate changed position")
        positions.add(pos)
        words=edge_at(reference,key)["words"]
        require(rank<len(words) and words[rank]==edit["before"] and edit["before"]!=edit["after"],"original word")
        if key not in outgoing_cache:
            outgoing_cache[key]=outgoing(reference,key)
        require(edit["after"] not in outgoing_cache[key],"nonexclusive replacement")
        edge_at(result,key)["words"][rank]=edit["after"]
        edge_counts[key]+=1
    require(len(edge_counts)==2 and set(edge_counts.values())=={strength},"matched edge multiplicities")
    a,b=list(edge_counts)
    require(a[0]==b[0] and a[1]!=b[1],"edge compatibility")
    ea,eb=edge_at(reference,a),edge_at(reference,b)
    require(ea["to"]==eb["to"] and 2*min(len(ea["words"]),len(eb["words"]))>=max(len(ea["words"]),len(eb["words"])),"edge target/cardinality")
    sa,sb=set(ea["words"]),set(eb["words"])
    require(2*len(sa&sb)>=len(sa|sb),"edge overlap")
    left=[e for e in edits if (e["sentence"],e["node"],e["index"])==a]
    right=[e for e in edits if (e["sentence"],e["node"],e["index"])==b]
    require(Counter(e["before"] for e in left)==Counter(e["after"] for e in right)
            and Counter(e["before"] for e in right)==Counter(e["after"] for e in left),"reciprocal words")
    # Pilot records the swaps as adjacent reciprocal pairs.
    for x,y in zip(edits[::2],edits[1::2]):
        require((x["sentence"],x["node"],x["index"])==a and (y["sentence"],y["node"],y["index"])==b,"pair order")
        require(x["before"]==y["after"] and y["before"]==x["after"],"swap inverse")
    for s,n,_ in (a,b):
        words=[w for e in result["resources"]["sentences"][s]["graph"]["nodes"][n]["edges"] for w in e["words"]]
        require(len(words)==len(set(words)),"outgoing collision")
    return result,edge_counts

def clause_counts(reference,excluded):
    def count(s,graph,w):
        @lru_cache(None)
        def visit(node,left):
            if left==0:
                return int(graph["nodes"][node]["accept"])
            return sum((len(e["words"])-excluded.get((s,node,i),0))*visit(e["to"],left-1)
                       for i,e in enumerate(graph["nodes"][node]["edges"]))
        return visit(graph["start"],w)
    return tuple(sum(count(s,t["graph"],w) for s,t in enumerate(reference["resources"]["sentences"])) for w in (2,3))

def capacity(A,B,W):
    return sum(math.comb(a+(W-2*a)//3,a)*math.perm(A,a)*math.perm(B,(W-2*a)//3)
               for a in range(W//2+1) if (W-2*a)%3==0)

def check_exposure(reference,counts,exposure,radices):
    A,B=radices
    a,b=clause_counts(reference,counts)
    require(len(exposure)==2,"exposure widths")
    for W,out in zip((23,24),exposure):
        C=capacity(A,B,W)
        H=C-capacity(a,b,W)
        expected=dict(shortClauses=str(A),longClauses=str(B),affectedShortClauses=str(A-a),
                      affectedLongClauses=str(B-b),storyCapacity=str(C),affectedStories=str(H),
                      fullRankExposure=H/C)
        equal(expected,out,"exact exposure")

def summarize_observations(obs,baseline):
    require(len(obs)==2*N,"observation count")
    for i,r in enumerate(obs):
        w=WIDTHS[i//N]
        require(r["width"]==w and r["index"]==i%N,"fixture order")
        require(set(r)==set(["width","index",*STORY_HASHES,*KEYS]),"observation fields")
        require(all(hex64(r[k]) for k in STORY_HASHES),"story digest")
        for k in ("nativeDelta","sharedDelta","coherenceDelta"):
            require(finite(r[k]) and -1<=r[k]<=1,"score delta")
        for mode in ("native","shared"):
            d=r[mode+"Distance"]
            require(finite(d) and 0<=d<=1,"mapping distance")
            W=23 if w==32 else 24
            require(abs(d*W-round(d*W))<=1e-12,"token edit lattice")
            require((d==0)==(r[mode+"ReferenceSha256"]==r[mode+"CandidateSha256"]),"text identity")
        require(type(r["sharedHits"]) is int and r["sharedHits"]==int(r["sharedDistance"]>0),"trace/text agreement")
        base=(r["nativeReferenceSha256"],r["sharedReferenceSha256"])
        require(baseline.setdefault(i,base)==base,"reference drift")
    return {str(w):{k:sum(r[k] for r in rows) if k=="sharedHits" else mean(r[k] for r in rows)
                     for k in KEYS}
            for w in WIDTHS for rows in [obs[WIDTHS.index(w)*N:(WIDTHS.index(w)+1)*N]]}

def summarize(rows):
    out={}
    for k in STRENGTHS:
        stratum=[r for r in rows if r["strength"]==k]
        available=[r for r in stratum if r["status"]=="proposed"]
        arms={}
        for arm in ARMS:
            aa=[r["attempts"][arm] for r in available]
            ok=[r for r in aa if r["status"]=="qualified"]
            arms[arm]=dict(qualified=len(ok),rejected=len(aa)-len(ok),
                           byWidth={str(w):{key:mean(r["byWidth"][str(w)][key] for r in ok) for key in KEYS}
                                    if ok else None for w in WIDTHS})
        paired=[r for r in available if all(r["attempts"][a]["status"]=="qualified" for a in ARMS)]
        out[str(k)]=dict(seeds=len(stratum),available=len(available),byArm=arms,
            paired={str(w):dict(n=len(paired),**{
                "semanticMinusRandom"+name:mean(r["attempts"]["semantic"]["byWidth"][str(w)][key]-
                                                r["attempts"]["random"]["byWidth"][str(w)][key] for r in paired)
                if paired else None for name,key in (("Native","nativeDelta"),("Shared","sharedDelta"))})
                for w in WIDTHS})
    return out

def audit(qualification,artifact,expected,planning,qualified_ledger):
    require(hex64(expected),"independent report SHA-256 required")
    ref=planning["referenceId"]
    model=next(m for m in qualified_ledger["models"] if m["mode"]=="payload-block-spread")
    require(ref==model["id"],"reference ledger identity")
    read(qualification/"report.json",qualified_ledger["source"]["reportSha256"])
    read(qualification/"lock.json",qualified_ledger["source"]["lockSha256"])
    reference,_=read(qualification/(ref+".genome.json"),model["fileSha256"])
    require(sha(canonical(reference))==ref,"canonical reference")
    report,report_sha=read(artifact/"report.json",expected)
    require(report["schema"]==DOMAIN and report["seeds"]==SEEDS and report["strengths"]==STRENGTHS and report["arms"]==ARMS,"protocol")
    require(report["source"]==dict(referenceId=ref,qualificationReportSha256=qualified_ledger["source"]["reportSha256"],localReportSha256=planning["source"]["localReportSha256"]),"source receipts")
    require([(r["seed"],r["strength"]) for r in report["rows"]]==[(s,k) for s in SEEDS for k in STRENGTHS],"seed/strength coverage")
    radices=clause_counts(reference,{})
    require(tuple(map(str,radices))==(qualified_ledger["shortRadix"],qualified_ledger["longRadix"]),"reference radices")
    files={"report.json":report_sha}
    seen=set()
    qualified=0
    for seed in SEEDS:
        filename=f"lock-{seed}.json"
        locks,files[filename]=read(artifact/filename)
        require([(r["seed"],r["strength"]) for r in locks]==[(seed,k) for k in STRENGTHS],"lock order")
        xs=fixtures(seed,"assessment",N)
        for split,n in (("gate",8),("assessment",N)):
            for x in fixtures(seed,split,n):
                require(x not in seen,"duplicate pilot fixture")
                seen.add(x)
        fixture_sha=sha(json.dumps(xs,separators=(",",":")).encode())
        baseline={}
        for lock,row in zip(locks,[r for r in report["rows"] if r["seed"]==seed]):
            require(row["lockSha256"]==files[filename],"lock digest")
            plan=planning["strengths"][str(row["strength"])]
            k=row["strength"]
            require(lock["eligiblePairs"]==plan["eligiblePairs"],"eligible pair count")
            if lock["status"]=="unavailable":
                require(plan["eligiblePairs"]==0 and row==dict(lock,lockSha256=files[filename]),"unavailable receipt")
                continue
            require(lock["status"]==row["status"]=="proposed","proposal status")
            require(row["fixtureSha256"]==fixture_sha,"assessment fixture digest")
            require({k:v for k,v in row.items() if k not in ("attempts","lockSha256","fixtureSha256")}==
                    {k:v for k,v in lock.items() if k!="attempts"},"locked metadata")
            require(lock["topPairs"]==len(plan["topEight"]),"top pair count")
            gains=lock["poolGains"]
            require(len(gains)==4 and all(finite(x) and -1<=x<=1 for x in gains),"pool gains")
            anchor,best=lock["anchor"],lock["best"]
            require(type(anchor) is int and 0<=anchor<4,"random anchor")
            winner=anchor
            for i,v in enumerate(gains):
                if v>gains[winner]:
                    winner=i
            require(best==winner,"semantic maximum and tie rule")
            require(list(lock["attempts"])==list(row["attempts"])==ARMS,"arm coverage")
            edge_pair=None
            for arm,index in zip(ARMS,(anchor,best)):
                a=lock["attempts"][arm]
                result=row["attempts"][arm]
                require(a["index"]==index and a["localGain"]==gains[index],"selected proposal")
                g,counts=reconstruct(reference,a["edits"],k)
                require(hex64(a["id"]) and a["id"]!=ref and sha(canonical(g))==a["id"],"candidate identity")
                pair=[list(e) for e in counts]
                chosen=[p for p in plan["topEight"] if p["edges"]==pair]
                require(len(chosen)==1,"planned edge pair")
                require(edge_pair is None or edge_pair==pair,"matched edges")
                edge_pair=pair
                check_exposure(reference,counts,a["exposure"],radices)
                equal([x["fullRankExposure"] for x in a["exposure"]],chosen[0]["fullRankExposure"],"planned exposure")
                require(a["status"] in ("qualified","rejected"),"gate status")
                if a["status"]=="rejected":
                    require(result==a and isinstance(a["reason"],str) and bool(a["reason"]),"rejected record")
                    continue
                require({key:v for key,v in result.items() if key not in ("obs","byWidth")}==a,"locked qualified record")
                cert=a["certificate"]
                require(cert["status"]=="construction-verified" and cert["checksumBits"]==32 and cert["scheme"]=="mixed-width-distinct-permutation+payload-block-spread","construction certificate")
                require([(s["size"],s["maxWords"]) for s in cert["sizes"]]==list(zip(qualified_ledger["widths"],qualified_ledger["caps"])),"width caps")
                for s in cert["sizes"]:
                    require(int(s["capacity"])==capacity(*radices,s["maxWords"]),"certificate capacity")
                v=a["validation"]
                require(type(v["tests"]) is int and v["tests"]>=16 and type(v["mutations"]) is int and v["mutations"]>0 and v["mutationAccepts"]==0,"recorded finite qualification")
                name=a["id"]+".genome.json"
                stored,d=read(artifact/name)
                require(stored==g,"stored genome inverse reconstruction")
                require(files.setdefault(name,d)==d,"genome file drift")
                equal(summarize_observations(result["obs"],baseline),result["byWidth"],"arm summary")
                qualified+=1
        require(len(baseline) in (0,2*N),"reference observations")
    require(len(seen)==8*(16+128),"fixture coverage")
    require({p.name for p in artifact.iterdir()}==set(files),"artifact membership")
    summary=summarize(report["rows"])
    equal(summary,report["summary"],"aggregate")
    return dict(schema="BFL-coordinated-exchange-independent-audit/1",reportSha256=report_sha,
                counts=dict(seeds=8,strengths=2,opportunities=32,qualified=qualified,observations=qualified*2*N),
                files=files,summary=summary,
                limitations="Independent reconstruction, structural exposure, receipts and recorded arithmetic only; no native rank, semantic score, RNG or corruption-test replay.")

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("qualification",type=Path)
    parser.add_argument("artifact",type=Path)
    parser.add_argument("report_sha256")
    parser.add_argument("output",type=Path)
    args=parser.parse_args()
    root=Path(__file__).resolve().parents[2]/"docs/research-paper"
    planning,_=read(root/"coordinated-exchange-planning-v1.json")
    ledger,_=read(root/"native-payload-block-qualification-results-v1.json")
    result=audit(args.qualification,args.artifact,args.report_sha256,planning,ledger)
    with args.output.open("x") as f:
        json.dump(result,f,indent=2,allow_nan=False)
        f.write("\n")
    print(json.dumps(result["counts"],indent=2))
