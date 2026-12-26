"""Aggregate independently replayed ambiguity reports without rerunning the codec."""
import argparse
from collections import Counter
import json
from pathlib import Path
from compact23_reference import GENOME_ID

def aggregate(paths):
    shards = {}
    workers = set()
    worker_count = len(paths)
    for path in paths:
        r = json.loads(path.read_bytes())
        if (r["schema"] != "BFL-compact23-ambiguity-replay/1" or r["id"] != GENOME_ID
                or r["stressRun"] != 51983096891 or r["workers"] != worker_count
                or r["worker"] in workers or not 0 <= r["worker"] < worker_count):
            raise ValueError("inconsistent replay report")
        workers.add(r["worker"])
        if sorted(s["shard"] for s in r["shards"]) != list(range(r["worker"], 20, worker_count)):
            raise ValueError("incorrect shard partition")
        for s in r["shards"]:
            if s["shard"] in shards:
                raise ValueError("duplicate shard")
            shards[s["shard"]] = s
    if set(shards) != set(range(20)):
        raise ValueError("missing shards")
    counts = Counter()
    by_size = {}
    marks = Counter()
    parse_counts = Counter()
    cases = []
    seen = set()
    for index in range(20):
        s = shards[index]
        counts.update(s["counts"])
        if len(s["cases"]) != s["counts"].get("ambiguous", 0):
            raise ValueError("missing ambiguity witness")
        for size, stats in s["bySize"].items():
            by_size.setdefault(size, Counter()).update(stats)
        for case in s["cases"]:
            key = (case["kind"], case["size"], case["index"])
            if key in seen:
                raise ValueError("duplicate witness")
            seen.add(key)
            marks[len(case["marks"])] += 1
            parse_counts[case["parseCount"]] += 1
            cases.append(case)
    if (counts["primary"] != 1000000 or counts["ambiguous"] != 284
            or len(cases) != 284 or counts["unique"] != 1010412
            or counts["other"] != 6000 or counts["boundary"] != 16
            or counts["bitFlips"] != 4680):
        raise ValueError("replay totals differ from completed stress qualification")
    return {"schema": "BFL-compact23-ambiguity-audit/1", "id": GENOME_ID,
            "stressRun": 51983096891, "counts": dict(counts), "bySize": by_size,
            "minimalMarkHistogram": dict(sorted(marks.items())),
            "parseCountHistogram": dict(sorted(parse_counts.items(), key=lambda x: int(x[0]))),
            "allAmbiguousCasesRecoveredWithMarks": len(cases), "cases": cases}

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--reports", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    a = p.parse_args()
    result = aggregate(sorted(a.reports.rglob("ambiguity-worker-*.json")))
    a.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k:v for k,v in result.items() if k != "cases"}, indent=2))
