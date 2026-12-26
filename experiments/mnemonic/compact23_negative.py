"""Construct negative public-test vectors with independently known failure reasons."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys
from compact23_reference import Compact23, GENOME_ID, SCHEDULE, groups, mixed_unrank, mixed_rank


def sample(domain, size, i):
    return b"".join(sha256(f"BFL-compact23-negative/1:{domain}:{size}:{i}:{j}".encode()).digest()
                    for j in range((size + 31) // 32))[:size]


def text_at_rank(g, words, rank):
    return " ".join(" ".join(g.unrank(w, r)).capitalize() + "."
                    for w, r in mixed_unrank(g.A, g.B, words, rank))


def rank_of(g, text):
    clauses = [s.split() for s in text[:-1].lower().split(". ")]
    return mixed_rank(g.A, g.B, sum(map(len, clauses)), [(len(c), g.rank(c)) for c in clauses])


def generate(c):
    g = c.grammar
    rows, witnesses = [], []
    capacities = {}
    def add(size, kind, text):
        assert c.decode(text) is None, (size, kind, text)
        flat = text.lower().replace(".", "")
        status, canonical = c.inspect_flat(flat)
        # Case/punctuation changes can be intentionally accepted by the adapter;
        # record its independent result rather than require rejection.
        decoded = c.decode(canonical) if status == "unique" else None
        rows.append({"size": size, "kind": kind, "text": text, "flat": flat,
                     "flatStatus": status, "flatPayload": decoded.hex() if decoded is not None else None})
    for size, words in SCHEDULE.items():
        cap = groups(g.A, g.B, words)[1]
        target = 1 << (8 * (size + 4))
        assert cap >= target
        capacities[str(size)] = {"rankSpace": str(cap), "frameSpace": str(target),
                                 "offImageRanks": str(cap - target),
                                 "validCodewords": str(1 << (8 * size))}
        for i in range(64):
            payload = sample("checksum", size, i)
            checksum = bytearray(c.checksum(payload))
            checksum[i % 4] ^= 1 << (i % 8)
            frame = int.from_bytes(checksum + payload, "big")
            rank = frame * cap // target
            text = text_at_rank(g, words, rank)
            assert rank_of(g, text) == rank
            assert (rank * target + cap - 1) // cap == frame
            add(size, "bad-checksum-in-image", text)
        # Construct ranks between consecutive image points, not just random
        # malformed text. Use a bounded deterministic search.
        if cap > target:
            found = 0
            for i in range(16384):
                x = int.from_bytes(sample("gap", size + 4, i), "big") % (target - 1)
                low, high = x * cap // target, (x + 1) * cap // target
                if high <= low + 1:
                    continue
                rank = low + 1
                inverse = (rank * target + cap - 1) // cap
                assert inverse * cap // target != rank
                text = text_at_rank(g, words, rank)
                assert rank_of(g, text) == rank
                add(size, "off-image-rank", text)
                found += 1
                if found == 64:
                    break
            assert found == 64, "incomplete rank-gap coverage"
        for i in range(16):
            payload = sample("syntax", size, i)
            text = c.encode(payload)
            clauses = text[:-1].split(". ")
            a, b = next((a, b) for a in range(len(clauses))
                        for b in range(a + 1, len(clauses))
                        if len(clauses[a].split()) == len(clauses[b].split()))
            changed = clauses[:]
            changed[b] = changed[a]
            add(size, "repeated-clause", ". ".join(changed) + ".")
            add(size, "lowercase-canonical", text[0].lower() + text[1:])
            add(size, "double-space", text.replace(" ", "  ", 1))
            add(size, "missing-final-period", text[:-1])
            unknown = "z" * 64
            assert unknown not in g.lookup[g.start]
            add(size, "unknown-root", unknown.capitalize() + " " + text.split(" ", 1)[1])
        # Correctly encoded alternate public payloads are accepted: this
        # unkeyed checksum is error detection, not authenticity.
        a, b = sample("alternate-a", size, 0), sample("alternate-b", size, 0)
        assert a != b
        text = c.encode(b)
        assert c.decode(text) == b
        witnesses.append({"size": size, "original": a.hex(), "alternate": b.hex(), "text": text})
    return {"schema": "BFL-compact23-negative/1", "id": GENOME_ID,
            "capacities": capacities, "rows": rows, "alternatePayloadWitnesses": witnesses,
            "counts": dict(Counter(r["kind"] for r in rows))}


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Usage: compact23_negative.py GENOME OUT")
    result = generate(Compact23(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"counts": result["counts"], "alternatePayloadWitnesses": 4}))
