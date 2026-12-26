"""Replay the frozen Compact23 stress corpus and audit minimal boundary marks.

Research-only presentation analysis. No codec changes and no checksum-guided
choice between candidate parses. A bar marks a known canonical clause boundary.
"""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
from itertools import combinations
import json
from pathlib import Path
from compact23_reference import Compact23, GENOME_ID, SCHEDULE

PRIMARY_PER = 50000
OTHER_PER = 100


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def sample(domain, size, index):
    return b"".join(sha256(f"BFL-compact23-qualification/1:{domain}:{size}:{index}:{j}".encode()).digest()
                    for j in range((size + 31) // 32))[:size]


def fixtures(shard):
    if shard == 0:
        for size in SCHEDULE:
            for i, byte in enumerate((0, 255, 170, 85)):
                yield "boundary", i, bytes([byte]) * size
            base = sample("bitflip", size, 0)
            for bit in range(size * 8):
                p = bytearray(base)
                p[bit // 8] ^= 1 << (bit % 8)
                yield "bitFlips", bit, bytes(p)
    for i in range(shard * PRIMARY_PER, (shard + 1) * PRIMARY_PER):
        yield "primary", i, sample("primary", 32, i)
    for size in list(SCHEDULE)[1:]:
        for i in range(shard * OTHER_PER, (shard + 1) * OTHER_PER):
            yield "other", i, sample("other", size, i)


def graph_for(grammar, words):
    edges = [[] for _ in range(len(words) + 1)]
    for i in range(len(words)):
        for width in (2, 3):
            j = i + width
            if j > len(words):
                continue
            try:
                grammar.rank(words[i:j])
            except ValueError:
                continue
            edges[i].append(j)
    return edges


def paths_from(edges, start, end):
    """Exact path counts from one known boundary to every later position."""
    counts = [0] * (end + 1)
    counts[start] = 1
    for i in range(start, end):
        for j in edges[i]:
            if j <= end:
                counts[j] += counts[i]
    return counts


def minimum_marks(edges, boundaries):
    """Shortest partition of the true path into uniquely parseable spans.

    A candidate separator is allowed only on the true path. An interval
    between consecutive separators must itself admit exactly one parse.
    The shortest path over these intervals minimizes the separator count.
    Tie-break lexicographically by the increasing separator positions.
    """
    require(boundaries[0] == 0 and boundaries[-1] == len(edges) - 1,
            "invalid endpoint")
    require(all(b in edges[a] for a, b in zip(boundaries, boundaries[1:])),
            "invalid true path")
    end = boundaries[-1]
    best = {end: ()}
    for start in reversed(boundaries[:-1]):
        counts = paths_from(edges, start, end)
        choices = [(() if stop == end else (stop,) + best[stop])
                   for stop in boundaries if stop > start and stop in best and counts[stop] == 1]
        require(bool(choices), "fully marked canonical path must be unique")
        best[start] = min(choices, key=lambda x: (len(x), x))
    return best[0]


def marked_recovery(grammar, text):
    """Diagnostic reconstruction: explicit separators first, grammar second.

    Accept a reconstruction only if each independent span has one parse.
    This function never reads a checksum or calls a payload decoder.
    """
    spans = [s.strip().split(" ") for s in text.split("|")]
    if not spans or any(not s or any(not w.isascii() or not w.isalpha() or
                                     not w.islower() for w in s) for s in spans):
        return None
    if sum(map(len, spans)) not in SCHEDULE.values():
        return None
    clauses = []
    for words in spans:
        edges = graph_for(grammar, words)
        n = len(words)
        ways = [0] * (n + 1)
        ways[n] = 1
        for i in range(n - 1, -1, -1):
            ways[i] = sum(ways[j] for j in edges[i])
        if ways[0] != 1:
            return None
        i = 0
        while i < n:
            j = next(j for j in edges[i] if ways[j])
            clauses.append(" ".join(words[i:j]).capitalize() + ".")
            i = j
    return " ".join(clauses)


def render(words, marks):
    bounds = (0, *marks, len(words))
    return " | ".join(" ".join(words[a:b]) for a, b in zip(bounds, bounds[1:]))


def audit_case(codec, canonical, payload):
    clauses = [c.split() for c in canonical[:-1].lower().split(". ")]
    words = [w for c in clauses for w in c]
    bounds = [0]
    for c in clauses:
        bounds.append(bounds[-1] + len(c))
    edges = graph_for(codec.grammar, words)
    count = paths_from(edges, 0, len(words))[-1]
    require(count > 1, "independent ambiguity disagreement")
    marks = minimum_marks(edges, bounds)
    require(len(marks) > 0, "ambiguous case needs a mark")
    marked = render(words, marks)
    recovered = marked_recovery(codec.grammar, marked)
    require(recovered == canonical, "marked reconstruction changed canonical text")
    require(codec.decode(recovered) == payload, "marked byte recovery failed")
    # Each selected mark is necessary for this minimal-cardinality solution.
    for i in range(len(marks)):
        require(marked_recovery(codec.grammar, render(words, marks[:i] + marks[i+1:])) is None,
                "unnecessary boundary mark")
    return {"parseCount": str(count), "marks": list(marks), "marked": marked,
            "canonical": canonical, "canonicalInternalBoundaries": len(bounds) - 2}


def self_test():
    # Exhaustively enumerate all width-2/3 DAGs on up to seven words and
    # every true path. Compare the optimization against subset enumeration.
    def enumerate_paths(edges, start, end):
        if start == end:
            return [(end,)]
        return [(start,) + tail for j in edges[start] for tail in enumerate_paths(edges, j, end)]
    checked = 0
    for end in range(2, 8):
        possible = [(i, i + w) for i in range(end) for w in (2, 3) if i + w <= end]
        for mask in range(1 << len(possible)):
            edges = [[] for _ in range(end + 1)]
            for bit, (i, j) in enumerate(possible):
                if mask & (1 << bit):
                    edges[i].append(j)
            paths = enumerate_paths(edges, 0, end)
            for true in paths:
                feasible = [s for k in range(len(true)-1) for s in combinations(true[1:-1], k)
                            if sum(all(x in p for x in s) for p in paths) == 1]
                expected = min(feasible, key=lambda x: (len(x), x))
                require(minimum_marks(edges, true) == expected, "minimal mark proof mismatch")
                checked += 1
    require(checked > 0, "empty self-test")
    print(json.dumps({"selfTestPaths": checked}))


def replay(codec, summary, shard):
    expected = summary["shards"][shard]
    require(expected["shard"] == shard and expected["status"] == "passed", "wrong stress shard")
    counts = Counter()
    by_size = defaultdict(Counter)
    ambiguous = []
    for kind, index, payload in fixtures(shard):
        text = codec.encode(payload)
        status, canonical = codec.inspect_flat(text.lower().replace(".", ""))
        require(status in ("unique", "ambiguous"), "encoded story has no parse")
        if status == "unique":
            require(canonical == text, "independent canonical mismatch")
        else:
            ambiguous.append({"kind": kind, "index": index, "size": len(payload),
                              "payload": payload.hex(), **audit_case(codec, text, payload)})
        counts[kind] += 1
        counts[status] += 1
        by_size[str(len(payload))][status] += 1
    for key in ("primary", "other", "boundary", "bitFlips", "unique", "ambiguous"):
        require(counts[key] == expected[key], f"shard {shard} {key} mismatch")
    for size in map(str, SCHEDULE):
        for key in ("unique", "ambiguous"):
            require(by_size[size][key] == expected["bySize"][size][key],
                    f"shard {shard} {size} {key} mismatch")
    return {"shard": shard, "counts": dict(counts), "bySize": by_size, "cases": ambiguous}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--genome", type=Path)
    p.add_argument("--summary", type=Path)
    p.add_argument("--output", type=Path)
    p.add_argument("--worker", type=int, default=0)
    p.add_argument("--workers", type=int, default=1)
    a = p.parse_args()
    self_test()
    if a.genome is None:
        return
    require(a.summary is not None and a.output is not None, "missing replay inputs")
    require(1 <= a.workers <= 20 and 0 <= a.worker < a.workers, "invalid partition")
    summary = json.loads(a.summary.read_bytes())
    require(summary["id"] == GENOME_ID and summary["sourceRun"] == 51981473040 and
            summary["status"] == "passed" and len(summary["shards"]) == 20 and
            summary["totals"]["ambiguous"] == 284 and summary["totals"]["primary"] == 1000000,
            "wrong completed qualification corpus")
    codec = Compact23(a.genome)
    shards = []
    for shard in range(a.worker, 20, a.workers):
        report = replay(codec, summary, shard)
        shards.append(report)
        print(json.dumps({"shard": shard, "counts": report["counts"]}), flush=True)
    result = {"schema": "BFL-compact23-ambiguity-replay/1", "id": GENOME_ID,
              "stressRun": 51983096891, "worker": a.worker, "workers": a.workers, "shards": shards}
    a.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
