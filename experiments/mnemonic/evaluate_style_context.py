"""Fresh held-out masked context diagnostics, never used to select a codec."""
import argparse
import json
from pathlib import Path
from score_style_blocks import context_lifts
from masked_language_reward import FrozenMaskedLM
from pretrained_reward import sha256

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("holdout","report","onnx","tokenizer","output"):p.add_argument("--"+k,required=True)
    a=p.parse_args()
    d=json.loads(Path(a.holdout).read_text(encoding="utf-8"))
    if d.get("schema")!="BFL-compact-context-holdout/0" or d["reportSha256"]!=sha256(a.report) or [r["arm"] for r in d["arms"]]!=["baseline","selected"]:raise ValueError("Invalid held-out export")
    def phrases(s):return [x.rstrip(".")+"." for x in s.split(". ")]
    model=FrozenMaskedLM(a.onnx,a.tokenizer)
    texts=[t for arm in d["arms"] for s in arm["stories"] for t in phrases(s) if len(t.split())==2]
    lift=context_lifts(model,texts)
    rows=[]
    for arm in d["arms"]:
        per_story=[];total=0;short=0
        for s in arm["stories"]:
            ps=phrases(s);two=[t for t in ps if len(t.split())==2]
            total+=len(ps);short+=len(two)
            if two:per_story.append(sum(lift[t] for t in two)/len(two))
        rows.append({"arm":arm["arm"],"id":arm["id"],"stories":len(arm["stories"]),"coveredStories":len(per_story),"twoWordPhrases":short,"allPhrases":total,
                     "meanStoryContextLift":sum(per_story)/len(per_story) if per_story else None})
    result={"schema":"BFL-style-context-holdout-evaluation/0","holdoutSha256":sha256(a.holdout),"model":model.provenance,"arms":rows,
            "warning":"Two-word phrases only, conditional lift relative to The HEAD. Not human naturalness, memory, or calibrated likelihood."}
    Path(a.output).write_text(json.dumps(result,sort_keys=True,allow_nan=False)+"\n",encoding="utf-8")
    print(json.dumps(result,indent=2))
if __name__=="__main__":main()
