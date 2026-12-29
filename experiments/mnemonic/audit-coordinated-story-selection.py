"""Audit coordinated story selection independently of the JavaScript aggregator.

Reconstructs locked candidates, exact exposure, panel receipts, and policies.
Recorded observations are verified, not regenerated; no scorer or RNG replay.
"""
import argparse
import importlib.util
import json
from pathlib import Path

spec = importlib.util.spec_from_file_location("exchange_audit", Path(__file__).with_name("audit-coordinated-exchange.py"))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
require, equal, read, sha, canonical = base.require, base.equal, base.read, base.sha, base.canonical
DOMAIN = "BFL-coordinated-story-selection/1"
SEEDS = list(range(0x4d464a01, 0x4d464a09))
STRENGTHS = [64, 256]
WIDTHS = [32, 33]
ARMS = ["random", "local", "shared-story", "native-story", "native-retain"]
DEV, ASSESS = 32, 64
METRICS = ["nativeDelta", "sharedDelta", "nativeDistance", "sharedDistance", "coherenceDelta", "sharedHit"]
CONTRASTS = [("local","random"), ("shared-story","local"), ("native-story","local"),
             ("native-story","shared-story"), ("native-retain","native-story")]


def mean(xs):
    # Explicit left-to-right addition matches the stored binary64 means.
    # Python 3.12 sum uses compensated summation for floats.
    xs = list(xs)
    if not xs:
        return None
    total = 0.0
    for x in xs:
        total += x
    return total / len(xs)


def fixtures(seed, split, n):
    out = []
    for w in WIDTHS:
        for i in range(n):
            key = f"{DOMAIN}:{seed}:{split}:{w}:{i}"
            out.append((sha(key.encode()) + sha((key+":extra").encode()))[:2*w])
    return out


def fixture_digest(xs):
    return sha(json.dumps(xs, separators=(",",":")).encode())


def summarize_observations(obs, n, baseline):
    require(len(obs) == 2*n, "observation count")
    for i,r in enumerate(obs):
        w = WIDTHS[i//n]
        require(set(r) == {"width","index",*base.STORY_HASHES,*METRICS}, "observation schema")
        require(r["width"] == w and r["index"] == i%n, "observation order")
        require(all(base.hex64(r[k]) for k in base.STORY_HASHES), "story digest")
        for k in ("nativeDelta","sharedDelta","coherenceDelta"):
            require(base.finite(r[k]) and -1<=r[k]<=1, "score range")
        for mode in ("native","shared"):
            d = r[mode+"Distance"]
            W = 23 if w==32 else 24
            require(base.finite(d) and 0<=d<=1 and abs(d*W-round(d*W))<=1e-12, "edit distance")
            require((d==0) == (r[mode+"ReferenceSha256"]==r[mode+"CandidateSha256"]), "text identity")
        require(type(r["sharedHit"]) is int and r["sharedHit"]==int(r["sharedDistance"]>0), "activation")
        ref = (r["nativeReferenceSha256"],r["sharedReferenceSha256"])
        require(baseline.setdefault(i,ref)==ref, "reference drift")
    return {str(w):{k:mean(r[k] for r in obs[j*n:(j+1)*n]) for k in METRICS}
            for j,w in enumerate(WIDTHS)}


def choices(pool, anchor):
    require(len(pool)==4 and type(anchor) is int and 0<=anchor<4, "pool/anchor")
    require([r["index"] for r in pool]==list(range(4)), "pool order")
    require(all(r["status"] in ("qualified","rejected") for r in pool), "pool status")
    order = [i for i in ((anchor+j)%4 for j in range(4)) if pool[i]["status"]=="qualified"]
    def score(i,key):
        if key=="localGain":
            return pool[i][key]
        return min(pool[i]["development"]["byWidth"][str(w)][key] for w in WIDTHS)
    def best(key):
        return max(order,key=lambda i:score(i,key)) if order else None
    native=best("nativeDelta")
    return {"random":anchor if anchor in order else None,"local":best("localGain"),
            "shared-story":best("sharedDelta"),"native-story":native,
            "native-retain":native if native is not None and score(native,"nativeDelta")>0 else -1}


def summarize(rows):
    out={}
    for k in STRENGTHS:
        ss=[r for r in rows if r["strength"]==k]
        available=[r for r in ss if r["status"]=="proposed"]
        arms={}
        for arm in ARMS:
            selected=[r["attempts"][arm] for r in available]
            ok=[r for r in selected if r["status"]!="missing"]
            arms[arm]=dict(available=len(available),evaluated=len(ok),missing=len(selected)-len(ok),
                           retained=sum(r["status"]=="retained" for r in ok),
                           bothWidthsPositive=sum(all(r["byWidth"][str(w)]["nativeDelta"]>0 for w in WIDTHS) for r in ok),
                           byWidth={str(w):{key:mean(r["byWidth"][str(w)][key] for r in ok) for key in METRICS} if ok else None for w in WIDTHS})
        contrasts={}
        for a,b in CONTRASTS:
            eligible=[r for r in available if all(r["attempts"][arm]["status"]!="missing" for arm in (a,b))]
            contrast={}
            for w in WIDTHS:
                ds=[r["attempts"][a]["byWidth"][str(w)]["nativeDelta"]-r["attempts"][b]["byWidth"][str(w)]["nativeDelta"] for r in eligible]
                contrast[str(w)]=dict(n=len(ds),meanDelta=mean(ds),wins=sum(x>0 for x in ds),ties=sum(x==0 for x in ds),losses=sum(x<0 for x in ds))
            contrasts[a+"-minus-"+b]=contrast
        out[str(k)]=dict(seeds=len(ss),available=len(available),byArm=arms,contrasts=contrasts)
    return out


def audit(qualification, artifact, expected, planning, ledger):
    require(base.hex64(expected), "independently obtained report digest required")
    report, digest = read(artifact/"report.json",expected)
    require((report["schema"],report["seeds"],report["strengths"],report["arms"])==(DOMAIN,SEEDS,STRENGTHS,ARMS), "protocol")
    ref=planning["referenceId"]
    model=next(m for m in ledger["models"] if m["mode"]=="payload-block-spread")
    require(ref==model["id"]==report["referenceId"], "reference identity")
    read(qualification/"report.json",ledger["source"]["reportSha256"])
    read(qualification/"lock.json",ledger["source"]["lockSha256"])
    reference,_=read(qualification/(ref+".genome.json"),model["fileSha256"])
    require(sha(canonical(reference))==ref, "canonical reference")
    radices=base.clause_counts(reference,{})
    require(tuple(map(str,radices))==(ledger["shortRadix"],ledger["longRadix"]), "reference radices")
    root=artifact/"shards"
    require({x.name for x in artifact.iterdir()}=={"report.json","shards"}, "artifact root")
    require({x.name for x in root.iterdir()}=={f"seed-{s}" for s in SEEDS}, "shard coverage")
    files={}
    rows=[]
    seen=set()
    counts=dict(seeds=8,strengths=2,poolSlots=0,qualified=0,rejected=0,
                opportunities=0,evaluated=0,retained=0,missing=0,
                developmentObservations=0,assessmentArmObservations=0,
                distinctQualifiedGenomes=0,distinctAssessmentSeedStrengthGenomes=0)
    all_ids=set()
    assessed=set()
    for seed in SEEDS:
        folder=root/f"seed-{seed}"
        prefix=f"seed-{seed}/"
        def get(name):
            obj,h=read(folder/name,report["files"].get(prefix+name))
            require(prefix+name in report["files"],"unlisted member")
            require(files.setdefault(prefix+name,h)==h,"member drift")
            return obj
        r=get("report.json")
        locks=get("lock.json")
        lock_sha=files[prefix+"lock.json"]
        require((r["schema"],r["seed"],r["referenceId"],r["lockSha256"])==(DOMAIN,seed,ref,lock_sha),"shard identity")
        require([x["strength"] for x in locks]==[x["strength"] for x in r["rows"]]==STRENGTHS,"strength order")
        names={"report.json","lock.json"}
        panels={}
        for split,n in (("gate",8),("development",DEV),("assessment",ASSESS)):
            xs=fixtures(seed,split,n)
            require(len(set(xs))==len(xs) and not seen.intersection(xs),"fixture overlap")
            seen.update(xs)
            panels[split]=fixture_digest(xs)
        dev_ref, assessment_ref={},{}
        for lock,row in zip(locks,r["rows"]):
            k=lock["strength"]
            plan=planning["strengths"][str(k)]
            require((row["seed"],lock["seed"],row["lockSha256"],row["status"])==(seed,seed,lock_sha,lock["status"]),"row lock binding")
            require(lock["eligiblePairs"]==plan["eligiblePairs"],"eligibility")
            if lock["status"]=="unavailable":
                require(plan["eligiblePairs"]==0 and row==dict(lock,lockSha256=lock_sha),"unavailable")
                rows.append(row)
                continue
            require(lock["status"]=="proposed" and lock["topPairs"]==len(plan["topEight"]),"proposal")
            require(lock["developmentFixtureSha256"]==panels["development"] and lock["assessmentFixtureSha256"]==panels["assessment"],"panel receipts")
            pool=lock["pool"]
            gains=lock["poolGains"]
            require(len(pool)==len(gains)==4 and all(base.finite(x) and -1<=x<=1 for x in gains),"pool")
            anchor=lock["anchor"]
            require(type(anchor) is int and 0<=anchor<4,"anchor")
            best=anchor
            for i,x in enumerate(gains):
                if x>gains[best]:
                    best=i
            require(best==lock["best"],"original local winner")
            pair=None
            for i,c in enumerate(pool):
                counts["poolSlots"]+=1
                require(c["index"]==i and c["localGain"]==gains[i],"candidate slot")
                g,edges=base.reconstruct(reference,c["edits"],k)
                require(base.hex64(c["id"]) and c["id"]!=ref and sha(canonical(g))==c["id"],"candidate identity")
                actual_pair=[list(x) for x in edges]
                plans=[x for x in plan["topEight"] if x["edges"]==actual_pair]
                require(len(plans)==1 and (pair is None or pair==actual_pair),"matched planned edges")
                pair=actual_pair
                base.check_exposure(reference,edges,c["exposure"],radices)
                equal([e["fullRankExposure"] for e in c["exposure"]],plans[0]["fullRankExposure"],"planned exposure")
                if c["status"]=="rejected":
                    require(isinstance(c["reason"],str) and c["reason"],"rejection receipt")
                    require("development" not in c,"rejected candidate scored")
                    counts["rejected"]+=1
                    continue
                require(c["status"]=="qualified","candidate status")
                cert=c["certificate"]
                require((cert["status"],cert["checksumBits"],cert["scheme"])==("construction-verified",32,"mixed-width-distinct-permutation+payload-block-spread"),"certificate")
                require([(s["size"],s["maxWords"]) for s in cert["sizes"]]==list(zip(ledger["widths"],ledger["caps"])),"caps")
                for s in cert["sizes"]:
                    require(int(s["capacity"])==base.capacity(*radices,s["maxWords"]),"capacity")
                v=c["validation"]
                require(type(v["tests"]) is int and v["tests"]>=16 and type(v["mutations"]) is int and v["mutations"]>0 and v["mutationAccepts"]==0,"finite gate receipt")
                name=c["id"]+".genome.json"
                require(get(name)==g,"stored genome")
                names.add(name)
                all_ids.add(c["id"])
                equal(summarize_observations(c["development"]["obs"],DEV,dev_ref),c["development"]["byWidth"],"development arithmetic")
                counts["qualified"]+=1
                counts["developmentObservations"]+=2*DEV
            chosen=choices(pool,anchor)
            require(chosen==lock["choices"]==row["choices"],"development-only choice replay")
            require(list(row["attempts"])==ARMS,"arm order")
            cache={}
            for arm in ARMS:
                a=row["attempts"][arm]
                index=chosen[arm]
                counts["opportunities"]+=1
                require(a["index"]==index,"selection index")
                if index is None:
                    require(a=={"index":None,"status":"missing"},"missing receipt")
                    counts["missing"]+=1
                    continue
                require(a["id"]==(ref if index==-1 else pool[index]["id"]) and a["status"]==("retained" if index==-1 else "qualified"),"selected identity")
                require(cache.setdefault(index,a)==a,"duplicate policy choice drift")
                equal(summarize_observations(a["obs"],ASSESS,assessment_ref),a["byWidth"],"assessment arithmetic")
                if index==-1:
                    require(all(o[key]==0 for o in a["obs"] for key in METRICS),"nonzero retained reference")
                    counts["retained"]+=1
                counts["evaluated"]+=1
                counts["assessmentArmObservations"]+=2*ASSESS
                assessed.add((seed,k,a["id"]))
            rows.append(row)
        require({x.name for x in folder.iterdir()}==names,"shard membership")
        equal(summarize(r["rows"]),r["summary"],"shard summary")
    require(len(seen)==1664,"fixture count")
    require(files==report["files"],"member digest coverage")
    require(rows==report["rows"],"aggregate rows")
    summary=summarize(rows)
    equal(summary,report["summary"],"aggregate summary")
    counts["distinctQualifiedGenomes"]=len(all_ids)
    counts["distinctAssessmentSeedStrengthGenomes"]=len(assessed)
    return dict(schema="BFL-coordinated-story-selection-independent-audit/1",reportSha256=digest,
                files=files,fixtureCount=len(seen),counts=counts,summary=summary,
                limitations="Independent lock, candidate, exposure, recorded observation and policy arithmetic audit. No proposal RNG, historical fixture enumeration, encoder, scorer or corruption-test replay.")


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("qualification",type=Path)
    p.add_argument("artifact",type=Path)
    p.add_argument("report_sha256")
    p.add_argument("output",type=Path)
    a=p.parse_args()
    root=Path(__file__).resolve().parents[2]/"docs/research-paper"
    planning,_=read(root/"coordinated-exchange-planning-v1.json")
    ledger,_=read(root/"native-payload-block-qualification-results-v1.json")
    result=audit(a.qualification,a.artifact,a.report_sha256,planning,ledger)
    with a.output.open("x") as f:
        json.dump(result,f,indent=2,allow_nan=False)
        f.write("\n")
    print(json.dumps(result["counts"],indent=2))


if __name__=="__main__":
    main()
