"""Independent exposure-first coherence guard audit.

Reconstructs recorded proposals, exact exposure, selection choices and summaries.
Does not regenerate sampled word batches, native encodings or semantic scores.
"""
import argparse
import importlib.util
import json
from pathlib import Path

spec=importlib.util.spec_from_file_location("story_audit",Path(__file__).with_name("audit-coordinated-story-selection.py"))
story=importlib.util.module_from_spec(spec)
spec.loader.exec_module(story)
base=story.base
require,equal,read,sha,canonical,mean=story.require,story.equal,story.read,story.sha,story.canonical,story.mean
DOMAIN="BFL-exposure-coherence-guard/1"
SEEDS=list(range(0x4d464d01,0x4d464d09))
WIDTHS,DEV,ASSESS=story.WIDTHS,story.DEV,story.ASSESS
STRENGTH=256
ARMS=["exposure","anchor-retain","first-feasible","best-feasible"]
CONTRASTS=[("anchor-retain","exposure"),("first-feasible","exposure"),("best-feasible","exposure"),("first-feasible","anchor-retain"),("best-feasible","first-feasible")]


def fixtures(seed,split,n):
    xs=[]
    for w in WIDTHS:
        for i in range(n):
            key=f"{DOMAIN}:{seed}:{split}:{w}:{i}"
            xs.append((sha(key.encode())+sha((key+":extra").encode()))[:2*w])
    return xs


def coherence_summary(obs,n,baseline):
    require(len(obs)==2*n,"development observation count")
    for i,r in enumerate(obs):
        w=WIDTHS[i//n]
        require(set(r)=={"width","index","nativeReferenceSha256","nativeCandidateSha256","coherenceDelta"},"coherence-only schema")
        require(r["width"]==w and r["index"]==i%n,"development order")
        require(base.hex64(r["nativeReferenceSha256"]) and base.hex64(r["nativeCandidateSha256"]),"text digest")
        require(base.finite(r["coherenceDelta"]) and -1<=r["coherenceDelta"]<=1,"coherence range")
        require(baseline.setdefault(i,r["nativeReferenceSha256"])==r["nativeReferenceSha256"],"reference drift")
        if r["nativeCandidateSha256"]==r["nativeReferenceSha256"]:
            require(r["coherenceDelta"]==0,"identical text drift")
    return {str(w):{"coherenceDelta":mean(r["coherenceDelta"] for r in obs[j*n:(j+1)*n])} for j,w in enumerate(WIDTHS)}


def choices(pool,anchor):
    require([b["index"] for b in pool]==list(range(4)),"pool order")
    require(type(anchor) is int and 0<=anchor<4,"anchor")
    require(all(b["status"] in ("qualified","rejected") for b in pool),"status")
    qualified=[i for i in ((anchor+j)%4 for j in range(4)) if pool[i]["status"]=="qualified"]
    def score(i):
        return min(pool[i]["development"]["byWidth"][str(w)]["coherenceDelta"] for w in WIDTHS)
    feasible=[i for i in qualified if score(i)>=0]
    first=feasible[0] if feasible else -1
    best=max(feasible,key=score) if feasible else -1
    chosen={"exposure":anchor if anchor in qualified else None,
            "anchor-retain":anchor if anchor in feasible else -1,
            "first-feasible":first,"best-feasible":best}
    counts=[0,int(anchor in qualified),qualified.index(first)+1 if feasible else len(qualified),len(qualified)]
    budgets={arm:dict(proposalSlots=4,qualified=len(qualified),decisionCoherenceScores=n*DEV*len(WIDTHS),decisionSemanticScores=0) for arm,n in zip(ARMS,counts)}
    return chosen,budgets


def summarize(rows):
    arms={}
    for arm in ARMS:
        aa=[r["attempts"][arm] for r in rows]
        ok=[a for a in aa if a["status"]!="missing"]
        changed=[a for a in ok if a["status"]=="qualified"]
        by_width={}
        for j,w in enumerate(WIDTHS):
            key=str(w)
            by_width[key]=dict(
                **{k:mean(a["byWidth"][key][k] for a in ok) for k in story.METRICS},
                fullRankExposure=mean(a["exposure"][j] for a in ok),
                mutatedNativeDelta=mean(a["byWidth"][key]["nativeDelta"] for a in changed),
                mutatedCoherenceDelta=mean(a["byWidth"][key]["coherenceDelta"] for a in changed)) if ok else None
        budgets=[r["budgets"][arm] for r in rows]
        arms[arm]=dict(evaluated=len(ok),missing=len(aa)-len(ok),retained=len(ok)-len(changed),
            bothNativePositive=sum(all(a["byWidth"][str(w)]["nativeDelta"]>0 for w in WIDTHS) for a in ok),
            bothCoherenceNonnegative=sum(all(a["byWidth"][str(w)]["coherenceDelta"]>=0 for w in WIDTHS) for a in ok),
            bothObjectives=sum(all(a["byWidth"][str(w)]["nativeDelta"]>0 and a["byWidth"][str(w)]["coherenceDelta"]>=0 for w in WIDTHS) for a in ok),
            budget={k:sum(b[k] for b in budgets) for k in ("proposalSlots","qualified","decisionCoherenceScores","decisionSemanticScores")},
            byWidth=by_width)
    contrasts={}
    for a,b in CONTRASTS:
        rs=[r for r in rows if all(r["attempts"][arm]["status"]!="missing" for arm in (a,b))]
        by_width={}
        for w in WIDTHS:
            by_width[str(w)]={}
            for k in ("nativeDelta","coherenceDelta"):
                ds=[r["attempts"][a]["byWidth"][str(w)][k]-r["attempts"][b]["byWidth"][str(w)][k] for r in rs]
                by_width[str(w)][k]=dict(n=len(ds),meanDelta=mean(ds),wins=sum(x>0 for x in ds),ties=sum(x==0 for x in ds),losses=sum(x<0 for x in ds))
        contrasts[a+"-minus-"+b]=by_width
    return dict(seeds=len(rows),byArm=arms,contrasts=contrasts)


def audit(qualification,artifact,expected,planning,ledger):
    require(base.hex64(expected),"independently obtained report digest required")
    report,digest=read(artifact/"report.json",expected)
    require((report["schema"],report["seeds"],report["arms"])==(DOMAIN,SEEDS,ARMS),"protocol")
    ref=planning["referenceId"]
    model=next(m for m in ledger["models"] if m["mode"]=="payload-block-spread")
    require(ref==report["referenceId"]==model["id"],"reference identity")
    read(qualification/"report.json",ledger["source"]["reportSha256"])
    read(qualification/"lock.json",ledger["source"]["lockSha256"])
    reference,_=read(qualification/(ref+".genome.json"),model["fileSha256"])
    require(sha(canonical(reference))==ref,"canonical reference")
    radices=base.clause_counts(reference,{})
    require(tuple(map(str,radices))==(ledger["shortRadix"],ledger["longRadix"]),"reference radices")
    capacities={w:base.capacity(*radices,w) for w in ledger["caps"]}
    root=artifact/"shards"
    require({x.name for x in artifact.iterdir()}=={"report.json","shards"},"artifact root")
    require({x.name for x in root.iterdir()}=={f"seed-{s}" for s in SEEDS},"shards")
    files,rows,seen={},[],set()
    qualified_ids,assessed=set(),set()
    counts=dict(seeds=8,poolSlots=0,qualified=0,rejected=0,opportunities=0,evaluated=0,
                retained=0,missing=0,developmentObservations=0,assessmentArmObservations=0)
    top=planning["strengths"]["256"]["topEight"]
    for seed in SEEDS:
        prefix=f"seed-{seed}/"
        folder=root/f"seed-{seed}"
        def get(name):
            key=prefix+name
            require(key in report["files"],"unlisted member")
            obj,h=read(folder/name,report["files"][key])
            require(files.setdefault(key,h)==h,"member drift")
            return obj
        r,l=get("report.json"),get("lock.json")
        row=r["row"]
        require((r["schema"],l["schema"],l["seed"],row["seed"],r["referenceId"],l["referenceId"])==(DOMAIN,DOMAIN,seed,seed,ref,ref),"shard identity")
        require(row["lockSha256"]==files[prefix+"lock.json"],"lock digest")
        plan=top[0]
        require(l["pair"]==plan["edges"] and l["strength"]==STRENGTH,"fixed pair and strength")
        for split,n in (("gate",8),("development",DEV),("assessment",ASSESS)):
            xs=fixtures(seed,split,n)
            require(len(set(xs))==len(xs) and not seen.intersection(xs),"fixture overlap")
            seen.update(xs)
            if split!="gate":
                require(l[split+"FixtureSha256"]==story.fixture_digest(xs),"panel digest")
        dev_ref,assessment_ref={},{}
        names={"report.json","lock.json"}
        same_dev,same_assessment={},{}
        pair=l["pair"]
        require([b["index"] for b in l["pool"]]==list(range(4)),"batch coverage")
        require(all(b["exposure"]==l["pool"][0]["exposure"] for b in l["pool"]),"matched exact exposure")
        for b in l["pool"]:
            counts["poolSlots"]+=1
            require(base.finite(b["localGain"]) and -1<=b["localGain"]<=1,"local gain")
            g,edges=base.reconstruct(reference,b["edits"],STRENGTH)
            require([list(e) for e in edges]==pair,"locked pair")
            require(base.hex64(b["id"]) and b["id"]!=ref and sha(canonical(g))==b["id"],"candidate identity")
            base.check_exposure(reference,edges,b["exposure"],radices)
            equal(l["exposure"],[e["fullRankExposure"] for e in b["exposure"]],"cell exposure")
            equal(l["exposure"],plan["fullRankExposure"],"pinned high-strength exposure")
            require(all(e["affectedShortClauses"]==plan["affectedShortClauses"] and e["affectedLongClauses"]==plan["affectedLongClauses"] for e in b["exposure"]),"planned affected clause counts")
            if b["status"]=="rejected":
                require(isinstance(b["reason"],str) and b["reason"] and "development" not in b,"rejection receipt")
                counts["rejected"]+=1
                continue
            require(b["status"]=="qualified","batch status")
            cert=b["certificate"]
            require((cert["status"],cert["checksumBits"],cert["scheme"])==("construction-verified",32,"mixed-width-distinct-permutation+payload-block-spread"),"certificate")
            require([(s["size"],s["maxWords"]) for s in cert["sizes"]]==list(zip(ledger["widths"],ledger["caps"])),"caps")
            require(all(int(s["capacity"])==capacities[s["maxWords"]] for s in cert["sizes"]),"capacity")
            v=b["validation"]
            require(type(v["tests"]) is int and v["tests"]>=16 and type(v["mutations"]) is int and v["mutations"]>0 and v["mutationAccepts"]==0,"finite gate receipt")
            name=b["id"]+".genome.json"
            require(get(name)==g,"stored genome")
            names.add(name)
            qualified_ids.add(b["id"])
            d=b["development"]
            equal(coherence_summary(d["obs"],DEV,dev_ref),d["byWidth"],"development means")
            require(same_dev.setdefault(b["id"],d)==d,"duplicate genome development drift")
            counts["qualified"]+=1
            counts["developmentObservations"]+=2*DEV
        chosen,budgets=choices(l["pool"],l["anchor"])
        require(chosen==l["choices"]==row["choices"],"development decision replay")
        require(budgets==l["budgets"]==row["budgets"],"allocation budget replay")
        require(list(row["attempts"])==ARMS,"policy coverage")
        for arm in ARMS:
            a=row["attempts"][arm]
            choice=chosen[arm]
            counts["opportunities"]+=1
            require(a["choice"]==choice,"selected coordinates")
            if choice is None:
                require(a==dict(choice=None,status="missing"),"missing receipt")
                counts["missing"]+=1
                continue
            if choice==-1:
                require(a["status"]=="retained" and a["id"]==ref and a["exposure"]==[0,0],"retained reference")
                require(all(o[k]==0 for o in a["obs"] for k in story.METRICS),"nonzero retention")
                counts["retained"]+=1
            else:
                b=l["pool"][choice]
                require(a["status"]==b["status"]=="qualified" and a["id"]==b["id"] and a["exposure"]==l["exposure"],"selected candidate receipt")
            equal(story.summarize_observations(a["obs"],ASSESS,assessment_ref),a["byWidth"],"assessment means")
            evidence=(a["obs"],a["byWidth"])
            require(same_assessment.setdefault(a["id"],evidence)==evidence,"duplicate genome assessment drift")
            counts["evaluated"]+=1
            counts["assessmentArmObservations"]+=2*ASSESS
            assessed.add((seed,a["id"]))
        require({x.name for x in folder.iterdir()}==names,"shard membership")
        equal(summarize([row]),r["summary"],"shard summary")
        rows.append(row)
    require(len(seen)==1664,"fixture count")
    require(counts["poolSlots"]==32 and counts["opportunities"]==32,"design counts")
    require(files==report["files"] and rows==report["rows"],"aggregate members")
    summary=summarize(rows)
    equal(summary,report["summary"],"aggregate summary")
    counts["distinctQualifiedGenomes"]=len(qualified_ids)
    counts["distinctAssessedSeedGenomes"]=len(assessed)
    return dict(schema="BFL-exposure-coherence-independent-audit/1",reportSha256=digest,
                files=files,fixtureCount=len(seen),counts=counts,summary=summary,
                limitations="Checks fixed pair, candidate structure, exact exposure, coherence-only development observations and recorded selection/budget arithmetic, not anchor/word-batch RNG, native encoding, scorer or finite corruption tests.")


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
    r=audit(a.qualification,a.artifact,a.report_sha256,planning,ledger)
    with a.output.open("x") as f:
        json.dump(r,f,indent=2,allow_nan=False)
        f.write("\n")
    print(json.dumps(r["counts"],indent=2))


if __name__=="__main__":
    main()
