"""Independently classify each grammatical parse of the 284 ambiguity witnesses."""
import argparse
from collections import Counter
import json
from pathlib import Path
from compact23_reference import Compact23, GENOME_ID, groups, mixed_rank
from compact23_ambiguity import graph_for, paths_from, require

def classify(codec, words, boundaries, size):
    g = codec.grammar
    clauses = [(b-a,g.rank(words[a:b])) for a,b in zip(boundaries,boundaries[1:])]
    try:
        rank = mixed_rank(g.A,g.B,len(words),clauses)
    except ValueError:
        return "repeated-clause", None
    cap = groups(g.A,g.B,len(words))[1]
    target = 1 << (8*(size+4))
    frame = (rank*target+cap-1)//cap
    if frame >= target or frame*cap//target != rank:
        return "off-image", None
    data = frame.to_bytes(size+4,"big")
    if codec.checksum(data[4:]) != data[:4]:
        return "checksum", None
    return "valid", data[4:].hex()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("genome",type=Path)
    p.add_argument("audit",type=Path)
    p.add_argument("output",type=Path)
    a=p.parse_args()
    codec=Compact23(a.genome)
    audit=json.loads(a.audit.read_bytes())
    require(audit["id"]==GENOME_ID and audit["stressRun"]==51983096891 and len(audit["cases"])==284,"wrong audit")
    totals=Counter()
    for case in audit["cases"]:
        words=case["canonical"].lower().replace(".","").split()
        edges=graph_for(codec.grammar,words)
        n=len(words)
        count=paths_from(edges,0,n)[-1]
        require(count==2 and int(case["parseCount"])==count,"wrong parse count")
        def walk(i,path):
            if i==n:
                yield path
            else:
                for j in edges[i]:
                    yield from walk(j,path+[j])
        valid=set()
        examined=0
        for path in walk(0,[0]):
            reason,payload=classify(codec,words,path,case["size"])
            totals[reason]+=1
            examined+=1
            if payload is not None:
                valid.add(payload)
        require(examined==count and valid=={case["payload"]},"payload not uniquely recoverable")
    require(totals=={"valid":284,"checksum":220,"off-image":64},"unexpected independent result")
    result={"id":GENOME_ID,"cases":284,"interpretations":568,"outcomes":dict(totals),"competingPayloads":0}
    a.output.write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result))

if __name__=="__main__":
    main()
