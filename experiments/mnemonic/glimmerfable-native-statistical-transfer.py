"""Matched native-story scoring; exploratory proxy agreement, never promotion."""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import math
from pathlib import Path
from statistics import mean

_spec=importlib.util.spec_from_file_location("ranker",Path(__file__).with_name("glimmerfable-statistical-ranker.py"))
_ranker=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_ranker)
_ext=_ranker._ext
SOURCE_SHA="b35fb7439c7e9e511a3971f43b21a036d2b7122af9e687db3ae7cd3bdb9013a1"
SHARD_SHA="dc3ffdbaca8c48be03511450ec5c92a951b5adab639308add1e96e6bb15dd61f"
SEED=0x4d464501
PANELS=("fresh-a","fresh-b")
WIDTHS=(32,33)
N=4
GOALS=("coherent","recallDistinctiveness","semanticDistinctiveness")


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def require(ok,message):
    if not ok:
        raise ValueError(message)


def average_ranks(values):
    ordered=sorted(range(len(values)),key=lambda i:values[i])
    ranks=[0.0]*len(values)
    start=0
    while start<len(ordered):
        end=start+1
        while end<len(ordered) and values[ordered[end]]==values[ordered[start]]:
            end+=1
        for i in ordered[start:end]:
            ranks[i]=(start+1+end)/2
        start=end
    return ranks


def spearman(x,y):
    require(len(x)==len(y),"Unmatched correlation")
    if len(x)<2:
        return None
    a,b=average_ranks(x),average_ranks(y)
    u,v=mean(a),mean(b)
    aa=[i-u for i in a]
    bb=[i-v for i in b]
    denom=math.sqrt(math.fsum(i*i for i in aa)*math.fsum(i*i for i in bb))
    return max(-1,min(1,math.fsum(i*j for i,j in zip(aa,bb))/denom)) if denom else None


def validate(data,shard_raw):
    require(digest(shard_raw)==SHARD_SHA,"Pinned assessment shard mismatch")
    shard=json.loads(shard_raw)
    ids=[shard["referenceId"],*(c["id"] for c in shard["candidates"])]
    require(data["schema"]=="BFL-glimmerfable-native-statistical-input/1" and
            data["sourceReportSha256"]==SOURCE_SHA and data["shardSha256"]==SHARD_SHA and
            data["seed"]==SEED and data["referenceId"]==ids[0] and
            data["ids"]==ids[1:] and data["fixtureSha256"]==shard["fixtureSha256"] and
            data["syntheticOnly"] is True and data["previouslyAssessed"] is True,
            "Input provenance")
    require(len(ids)==len(set(ids))==17,"Candidate count")
    expected=[]
    for ident,panels in [(ids[0],shard["baseline"]),
                         *((c["id"],c["panels"]) for c in shard["candidates"])]:
        for panel in PANELS:
            for wi,width in enumerate(WIDTHS):
                for index in range(N):
                    old=panels[panel][wi*32+index]
                    expected.append((ident,panel,width,index,old))
    require(len(data["rows"])==len(expected)==272,"Observation count")
    for row,(ident,panel,width,index,old) in zip(data["rows"],expected):
        require((row["id"],row["panel"],row["width"],row["index"])==(ident,panel,width,index),
                "Observation order")
        require(digest(row["story"].encode("utf-8"))==row["storySha256"]==old["storySha256"] and
                row["proxies"]==old["scores"],"Pinned story/proxy mismatch")
        require(len(row["story"].split())==(23 if width==32 else 24),"Frozen word cap")
        require(set(row["proxies"])==set(GOALS) and all(type(v) in (int,float) and
                math.isfinite(v) and 0<=v<=1 for v in row["proxies"].values()),"Invalid proxy")
    return ids


def summarize(rows,ids):
    results={}
    for arm in _ranker.PILOT_ARMS:
        groups={}
        for panel in PANELS:
            for width in WIDTHS:
                fixtures=[]
                for index in range(N):
                    cohort=[r for r in rows if (r["panel"],r["width"],r["index"])==(panel,width,index)]
                    require([r["id"] for r in cohort]==ids,"Unmatched fixture")
                    values=[r["arms"][arm]["meanLogProbability"] for r in cohort]
                    # Include reference as an eligible comparator; fixed input order resolves ties.
                    chosen=max(range(len(cohort)),key=lambda i:(values[i],-i))
                    row=cohort[chosen]
                    fixtures.append({"index":index,"selectedId":row["id"],
                        "topTies":sum(v==values[chosen] for v in values),
                        "referenceRetained":chosen==0,
                        "correlations":{g:spearman(values,[r["proxies"][g] for r in cohort]) for g in GOALS},
                        "proxyDelta":{g:row["proxies"][g]-cohort[0]["proxies"][g] for g in GOALS}})
                groups[f"{panel}:{width}"]={"fixtures":fixtures,
                    "referenceRetained":sum(r["referenceRetained"] for r in fixtures),
                    "meanProxyDelta":{g:mean(r["proxyDelta"][g] for r in fixtures) for g in GOALS},
                    "meanWithinFixtureSpearman":{g:mean(v) if (v:=[r["correlations"][g] for r in fixtures
                        if r["correlations"][g] is not None]) else None for g in GOALS},
                    "definedCorrelations":{g:sum(r["correlations"][g] is not None for r in fixtures)
                        for g in GOALS}}
        results[arm]=groups
    return results


def evaluate(data,shard_raw,export,books):
    ids=validate(data,shard_raw)
    _,splits,provenance=_ranker._char._kn.load_splits(export,books)
    model=_ranker.Ranker(splits["train"])
    rows=[]
    for row in data["rows"]:
        # One independent native story, reset cache at start, no cross-candidate state.
        words=_ext.tokens(row["story"])
        arms={}
        for arm in _ranker.PILOT_ARMS:
            scores=list(model.score_segments([words],arm))
            arms[arm]={"meanLogProbability":math.fsum(r[0]+r[1] for r in scores)/len(scores),
                       "predictedTokens":len(scores),"rareTokens":sum(r[2] for r in scores),
                       "eventSpace":"coarse-unk" if arm=="coarse" else "actual-normalized-word"}
        rows.append({k:v for k,v in row.items() if k!="story"}|{"arms":arms})
    return {"schema":"BFL-glimmerfable-native-statistical-transfer/1","modelFamily":"GlimmerFable",
            "sourceReportSha256":SOURCE_SHA,"shardSha256":SHARD_SHA,"corpus":provenance,
            "seed":SEED,"referenceId":ids[0],"candidateIds":ids[1:],"observations":rows,
            "descriptiveSelections":summarize(rows,ids),"previouslyAssessed":True,
            "humanMemorabilityMeasured":False,"absurdityMeasured":False,
            "selectedModel":None,"admittedSources":0}


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("stories",type=Path)
    p.add_argument("shard",type=Path)
    p.add_argument("export",type=Path)
    for role in (*_ext.BOOKS,"fresh"):
        p.add_argument("--"+role,type=Path,required=True)
    a=p.parse_args()
    print(json.dumps(evaluate(json.loads(a.stories.read_bytes()),a.shard.read_bytes(),
        a.export.read_bytes(),{r:getattr(a,r).read_bytes() for r in (*_ext.BOOKS,"fresh")}),
        sort_keys=True,indent=2))


if __name__=="__main__":
    main()
