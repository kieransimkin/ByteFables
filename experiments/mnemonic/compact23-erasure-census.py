"""Independently reproduce the public Compact23 insertion census, without recovery."""
import argparse
import hashlib
import json
from pathlib import Path

from compact23_reference import Compact23


def insertions(grammar, words):
    nodes = grammar.nodes
    transitions = {name: {w: edge["to"] for edge in node["edges"] for w in edge["words"]}
                   for name, node in nodes.items()}

    def walk(state, sequence):
        for word in sequence:
            state = transitions.get(state, {}).get(word)
            if state is None:
                return None
        return state

    def valid(sequence):
        state = walk(grammar.start, sequence)
        return state is not None and nodes[state]["accept"]

    n = len(words)
    prefix = [True] + [False] * n
    suffix = [False] * n + [True]
    for i in range(1, n + 1):
        prefix[i] = any(i >= k and prefix[i-k] and valid(words[i-k:i]) for k in (2, 3))
    for i in range(n-1, -1, -1):
        suffix[i] = any(i+k <= n and suffix[i+k] and valid(words[i:i+k]) for k in (2, 3))
    result = set()
    for i in range(n+1):
        for k in (2, 3):
            for left in range(k):
                start = i-left
                end = start+k-1
                if start < 0 or end > n or not prefix[start] or not suffix[end]:
                    continue
                before = walk(grammar.start, words[start:i])
                if before is None:
                    continue
                for edge in nodes[before]["edges"]:
                    after = walk(edge["to"], words[i:end])
                    if after is not None and nodes[after]["accept"]:
                        for word in edge["words"]:
                            result.add(tuple(words[:i] + [word] + words[i:]))
                            if len(result) > 100000:
                                raise ValueError("Public census exceeded research limit")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("genome", type=Path)
    parser.add_argument("--ledger", type=Path, required=True)
    args = parser.parse_args()
    reference = Compact23(args.genome)
    ledger = json.loads(args.ledger.read_text(encoding="utf-8"))
    actual = []
    for i in range(24):
        payload = hashlib.sha256(f"BFL-erasure-public-fixture/1:{i}".encode()).digest()
        words = reference.encode(payload).lower().replace(".", "").split()
        assert len(words) == 23
        pos = i % 23
        completions = insertions(reference.grammar, words[:pos] + words[pos+1:])
        assert tuple(words) in completions
        actual.append(len(completions))
    if actual != ledger["counts"]:
        raise SystemExit("Independent insertion census differs from committed counts")
    print(json.dumps({"counts": actual, "matchesLedger": True}))


if __name__ == "__main__":
    main()
