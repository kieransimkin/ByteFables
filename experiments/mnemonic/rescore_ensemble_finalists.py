"""Offline second-stage specialist review of already qualified public finalists."""
import argparse
import json
from pathlib import Path
import numpy as np
from pretrained_reward import FrozenMiniLM,CRITERIA,sha256,logits,sigmoid

def read(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))

def frontier(rows,objectives,scorer):
    # Minimize short frame length and maximize each specified quality head.
    def vec(r):
        return [r["maxWords32"]]+[-r[scorer][k] for k in objectives]
    a=[vec(r) for r in rows]
    return [r["id"] for i,r in enumerate(rows) if not any(i!=j and all(x<=y for x,y in zip(v,a[i])) and any(x<y for x,y in zip(v,a[i])) for j,v in enumerate(a))]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("finalists","ensemble","onnx","tokenizer","output"):
        p.add_argument("--"+k,required=True)
    a=p.parse_args()
    data,ensemble=read(a.finalists),read(a.ensemble)
    if data["schema"]!="BFL-ensemble-finalists/0" or ensemble["schema"]!="BFL-specialist-ensemble/0" or data["provenance"]["ensembleSha256"]!=sha256(a.ensemble):
        raise ValueError("Finalist/ensemble provenance mismatch")
    enc=FrozenMiniLM(a.onnx,a.tokenizer)
    for key in ("id","revision","onnxSha256","tokenizerSha256","dimension"):
        if enc.provenance[key]!=ensemble["provenance"][key]:
            raise ValueError("Encoder provenance mismatch: "+key)
    texts=sorted({s["text"] for r in data["rows"] for story in r["stories"] for s in story["sentences"]})
    x=enc.encode(texts)["sentence"]
    index={t:i for i,t in enumerate(texts)}
    z={k:logits(ensemble["heads"][k]["minilm"],x) for k in CRITERIA}
    rows=[]
    for r in data["rows"]:
        scores={m:{k:0. for k in CRITERIA} for m in ("surface","minilm","ensemble")}
        for story in r["stories"]:
            factor=story["storyQualityFactor"]
            ss=story["sentences"]
            if not 0<=factor<=1 or not ss:
                raise ValueError("Invalid story factor")
            for k in CRITERIA:
                aweight=ensemble["heads"][k]["minilmWeight"]
                if not 0<=aweight<=1:
                    raise ValueError("Invalid mixture")
                u=np.asarray([s["surfaceLogits"][k] for s in ss]);v=np.asarray([z[k][index[s["text"]]] for s in ss])
                for name,values in (("surface",u),("minilm",v),("ensemble",(1-aweight)*u+aweight*v)):
                    scores[name][k]+=float(sigmoid(values).mean())*factor/len(r["stories"])
        rows.append({"id":r["id"],"arms":r["arms"],"validationTests":r["validationTests"],
            "maxWords32":max(s["words"] for s in r["stories"] if s["size"]==32),
            "maxWords33":max(s["words"] for s in r["stories"] if s["size"]==33),**scores,
            "example":" ".join(s["text"] for s in r["stories"][-1]["sentences"])})
    profiles={"cool":["cool","coherent","vivid"],"absurd":["absurd","coherent","vivid"],"diligent":["diligent","coherent"]}
    result={"schema":"BFL-ensemble-finalist-review/0","ensembleSha256":sha256(a.ensemble),"finalistsSha256":sha256(a.finalists),
            "candidates":rows,"frontiers":{name:{m:frontier(rows,goals,m) for m in ("surface","ensemble")} for name,goals in profiles.items()},
            "warning":"Second-stage cross-scoring of already qualified genomes, not live transformer-based evolution or independent human preference/recall."}
    Path(a.output).write_text(json.dumps(result,sort_keys=True,allow_nan=False)+"\n",encoding="utf-8")
    print(json.dumps({"schema":result["schema"],"candidates":len(rows),"uniqueSentences":len(texts),
        "frontiers":{k:{m:len(v) for m,v in value.items()} for k,value in result["frontiers"].items()},
        "wordRange32":[min(r["maxWords32"] for r in rows),max(r["maxWords32"] for r in rows)],"warning":result["warning"]},indent=2))

if __name__=="__main__":
    main()
