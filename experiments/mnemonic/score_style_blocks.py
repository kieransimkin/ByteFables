"""Offline masked context-lift evidence for compact two-word blocks.

No claim that two-word captions are sentences, or that lift is human
coherence. Quirky uses its own frozen scene quality instead of fluency.
"""
import argparse
import json
import math
from pathlib import Path
from masked_language_reward import FrozenMaskedLM,summarize_scores
from pretrained_reward import sha256

def read(p):return json.loads(Path(p).read_text(encoding="utf-8"))
def context_lifts(model,texts):
    unique=sorted(set(texts))
    if not unique or len(unique)>12288:raise ValueError("Invalid context sample count")
    neutral=sorted({"The "+s[:-1].split()[-1]+"." for s in unique})
    actual={s:summarize_scores(r) for s,r in zip(unique,model.score(unique,target_only=True))}
    reference={s:summarize_scores(r) for s,r in zip(neutral,model.score(neutral,target_only=True))}
    result={}
    for s in unique:
        a,b=actual[s],reference["The "+s[:-1].split()[-1]+"."]
        if a["targetPieces"]!=b["targetPieces"]:raise ValueError("Target subtoken mismatch")
        value=a["targetMean"]-b["targetMean"]
        if not math.isfinite(value):raise ValueError("Invalid context lift")
        result[s]=value
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("blocks","onnx","tokenizer","output"):p.add_argument("--"+k,required=True)
    a=p.parse_args()
    data=read(a.blocks)
    if data.get("schema")!="BFL-style-blocks/0" or [t["track"]["id"] for t in data["tracks"]]!=["compact","quirky"]:raise ValueError("Invalid block export")
    compact,quirky=data["tracks"]
    for t in data["tracks"]:
        bs=t["blocks"]
        if not 1<=len(bs)<=2048 or len({b["id"] for b in bs})!=len(bs):raise ValueError("Invalid block list")
        for b in bs:
            if not 1<=len(b["samples"])<=6 or not math.isfinite(b["surface"]):raise ValueError("Invalid sample block")
    model=FrozenMaskedLM(a.onnx,a.tokenizer)
    lift=context_lifts(model,[s for b in compact["blocks"] for s in b["samples"]])
    tracks=[]
    for t in data["tracks"]:
        rows=[]
        for b in t["blocks"]:
            row={"id":b["id"],"surface":b["surface"]}
            if t is compact:
                row["context"]=sum(lift[s] for s in b["samples"])/len(b["samples"])
            rows.append(row)
        tracks.append({"id":t["track"]["id"],"genomeSha256":t["genomeSha256"],"scores":rows})
    out={"schema":"BFL-style-block-scores/0","provenance":{"blocksSha256":sha256(a.blocks),"model":model.provenance,"context":"last-word per-subtoken log-score minus The HEAD. control"},
         "tracks":tracks,"warning":"Masked context lift is an uncalibrated research signal. Quirky selection does not use masked fluency."}
    Path(a.output).write_text(json.dumps(out,sort_keys=True,allow_nan=False)+"\n",encoding="utf-8")
    print(json.dumps({"schema":out["schema"],"compactUniqueSamples":len(lift),"compactBlocks":len(compact["blocks"]),"quirkyBlocks":len(quirky["blocks"])},indent=2))
if __name__=="__main__":main()
