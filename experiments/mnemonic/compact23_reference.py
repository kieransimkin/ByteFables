"""Independent Python reference for the frozen Compact23 public-test genome.

No JavaScript, BFL VM, production decoder, NLP, or generated vocabulary.
This is deliberately restricted to one pinned genome, not a general loader.
"""
import argparse
from bisect import bisect_left, insort
from functools import lru_cache
from hashlib import sha256
from itertools import permutations
import json
from math import comb, perm
from pathlib import Path
import re
import time

GENOME_ID = "b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117"
SCHEDULE = {32: 23, 33: 24, 256: 163, 264: 168}
CANONICAL = re.compile(r"[A-Z][a-z]*(?: [a-z]+)*\.(?: [A-Z][a-z]*(?: [a-z]+)*\.)*")
FLAT = re.compile(r"[A-Za-z \t\r\n]+")


def partial_rank(radix, values):
    """Lehmer digits for a partial permutation; do not allocate the domain."""
    used = []
    rank = 0
    for value in values:
        index = bisect_left(used, value)
        if not 0 <= value < radix or index < len(used) and used[index] == value:
            raise ValueError("invalid or repeated clause rank")
        rank = rank * (radix - len(used)) + value - index
        insort(used, value)
    return rank


def partial_unrank(radix, length, rank):
    if not 0 <= rank < perm(radix, length):
        raise ValueError("partial rank outside domain")
    digits = []
    for i in reversed(range(length)):
        rank, d = divmod(rank, radix - i)
        digits.append(d)
    used, result = [], []
    for digit in reversed(digits):
        value = digit
        for u in used:
            if u > value:
                break
            value += 1
        insort(used, value)
        result.append(value)
    return result


@lru_cache(maxsize=32)
def groups(A, B, words):
    """Increasing short-clause count; within group pattern, A ranks, B ranks."""
    offset, rows = 0, []
    for a in range(words // 2 + 1):
        b, remainder = divmod(words - 2 * a, 3)
        if remainder or a > A or b > B:
            continue
        pa, pb = perm(A, a), perm(B, b)
        count = comb(a + b, a) * pa * pb
        rows.append((a, b, pa, pb, offset, count))
        offset += count
    return tuple(rows), offset


def mixed_rank(A, B, words, clauses):
    xs = [r for width, r in clauses if width == 2]
    ys = [r for width, r in clauses if width == 3]
    if len(xs) + len(ys) != len(clauses) or 2 * len(xs) + 3 * len(ys) != words:
        raise ValueError("invalid clause widths")
    row = next((g for g in groups(A, B, words)[0] if g[:2] == (len(xs), len(ys))), None)
    if row is None:
        raise ValueError("no count group")
    a, b, pa, pb, offset, _ = row
    pattern = 0
    for width, _ in clauses:
        if width == 2:
            a -= 1
        else:
            if a:
                pattern += comb(a + b - 1, a - 1)
            b -= 1
    return offset + (pattern * pa + partial_rank(A, xs)) * pb + partial_rank(B, ys)


def mixed_unrank(A, B, words, rank):
    rows, cap = groups(A, B, words)
    if not 0 <= rank < cap:
        raise ValueError("mixed rank outside domain")
    a, b, pa, pb, offset, _ = next(g for g in rows if g[4] <= rank < g[4] + g[5])
    rest, rb = divmod(rank - offset, pb)
    pattern, ra = divmod(rest, pa)
    xs, ys = iter(partial_unrank(A, a, ra)), iter(partial_unrank(B, b, rb))
    result = []
    while a + b:
        left = comb(a + b - 1, a - 1) if a else 0
        if pattern < left:
            result.append((2, next(xs)))
            a -= 1
        else:
            pattern -= left
            result.append((3, next(ys)))
            b -= 1
    return result


class Grammar:
    def __init__(self, graph):
        self.start = graph["start"]
        self.nodes = graph["nodes"]
        # Ordered edge lists preserve exact wire ranks. Build per-node token
        # lookup for rank only; offsets follow the serialized edge ordering.
        self.lookup = {}
        for name, node in self.nodes.items():
            lookup = {}
            for i, edge in enumerate(node["edges"]):
                for j, token in enumerate(edge["words"]):
                    if token in lookup:
                        raise ValueError("overlapping edge tokens")
                    lookup[token] = (i, j)
            self.lookup[name] = lookup
        self.A = self.count(self.start, 2)
        self.B = self.count(self.start, 3)

    @lru_cache(maxsize=None)
    def count(self, name, remaining):
        node = self.nodes[name]
        if not remaining:
            return int(node["accept"])
        return sum(len(e["words"]) * self.count(e["to"], remaining - 1)
                   for e in node["edges"])

    @lru_cache(maxsize=None)
    def blocks(self, name, remaining):
        total = 0
        rows = []
        for e in self.nodes[name]["edges"]:
            suffix = self.count(e["to"], remaining - 1)
            rows.append((total, suffix))
            total += len(e["words"]) * suffix
        return tuple(rows)

    def rank(self, words):
        name, rank = self.start, 0
        for i, word in enumerate(words):
            edge_token = self.lookup[name].get(word)
            if edge_token is None:
                raise ValueError("unknown clause")
            edge, token = edge_token
            offset, suffix = self.blocks(name, len(words) - i)[edge]
            if not suffix:
                raise ValueError("invalid clause width")
            rank += offset + token * suffix
            name = self.nodes[name]["edges"][edge]["to"]
        if not self.nodes[name]["accept"]:
            raise ValueError("nonaccepting clause")
        return rank

    def unrank(self, width, rank):
        name, result = self.start, []
        if not 0 <= rank < self.count(name, width):
            raise ValueError("clause rank outside domain")
        for remaining in range(width, 0, -1):
            for e, (offset, suffix) in zip(self.nodes[name]["edges"], self.blocks(name, remaining)):
                if suffix and offset <= rank < offset + len(e["words"]) * suffix:
                    index, rank = divmod(rank - offset, suffix)
                    result.append(e["words"][index])
                    name = e["to"]
                    break
            else:
                raise ValueError("no clause transition")
        return result


class Compact23:
    def __init__(self, path):
        path = Path(path)
        if path.stat().st_size > 16_000_000:
            raise ValueError("oversized frozen genome")
        genome = json.loads(path.read_text(encoding="utf-8"))
        canonical = json.dumps(genome, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
        if sha256(canonical.encode()).hexdigest() != GENOME_ID:
            raise ValueError("wrong frozen genome identity")
        self.grammar = Grammar(genome["resources"]["sentences"][0]["graph"])

    @staticmethod
    def checksum(payload):
        return sha256(("BFL/0:" + GENOME_ID).encode("ascii") + payload).digest()[:4]

    def encode(self, payload):
        words = SCHEDULE[len(payload)]
        g = self.grammar
        cap = groups(g.A, g.B, words)[1]
        target = 1 << (8 * (len(payload) + 4))
        frame = int.from_bytes(self.checksum(payload) + payload, "big")
        rank = frame * cap // target
        return " ".join(" ".join(g.unrank(w, r)).capitalize() + "."
                        for w, r in mixed_unrank(g.A, g.B, words, rank))

    def decode(self, text):
        if not isinstance(text, str) or len(text) > 65536 or not CANONICAL.fullmatch(text):
            return None
        clauses = [s.split(" ") for s in text[:-1].lower().split(". ")]
        words = sum(map(len, clauses))
        size = next((s for s, w in SCHEDULE.items() if w == words), None)
        if size is None:
            return None
        g = self.grammar
        try:
            rank = mixed_rank(g.A, g.B, words, [(len(c), g.rank(c)) for c in clauses])
        except ValueError:
            return None
        cap = groups(g.A, g.B, words)[1]
        target = 1 << (8 * (size + 4))
        frame = (rank * target + cap - 1) // cap
        if frame >= target or frame * cap // target != rank:
            return None
        data = frame.to_bytes(size + 4, "big")
        return data[4:] if self.checksum(data[4:]) == data[:4] else None

    def inspect_flat(self, text):
        if not isinstance(text, str) or len(text) > 65536 or not FLAT.fullmatch(text):
            return "invalid", None
        words = text.lower().split()
        if len(words) not in SCHEDULE.values():
            return "invalid", None
        g = self.grammar

        @lru_cache(maxsize=None)
        def visit(i):
            if i == len(words):
                return 1, ()
            count, path = 0, ()
            for width in (2, 3):
                if i + width > len(words):
                    continue
                segment = words[i:i + width]
                try:
                    g.rank(segment)
                except ValueError:
                    continue
                n, tail = visit(i + width)
                if n and not count:
                    path = (" ".join(segment).capitalize() + ".",) + tail
                count = min(2, count + n)
            return count, path

        count, path = visit(0)
        return ("unique", " ".join(path)) if count == 1 else ("ambiguous" if count else "invalid", None)


def self_test():
    # Independent explicit enumeration with documented group/pattern ordering.
    from itertools import combinations
    for A, B in [(2, 2), (3, 4)]:
        for words in range(2, 12):
            explicit = []
            for a, b, *_ in groups(A, B, words)[0]:
                patterns = sorted(set(permutations([2] * a + [3] * b)))
                for pattern in patterns:
                    for xs in permutations(range(A), a):
                        for ys in permutations(range(B), b):
                            ix, iy = iter(xs), iter(ys)
                            explicit.append([(w, next(ix) if w == 2 else next(iy)) for w in pattern])
            assert len(explicit) == groups(A, B, words)[1]
            for rank, clauses in enumerate(explicit):
                assert mixed_rank(A, B, words, clauses) == rank
                assert mixed_unrank(A, B, words, rank) == clauses
    graph = {"start": "r", "nodes": {
        "r": {"accept": False, "edges": [{"words": ["blue", "red"], "to": "a"},
                                         {"words": ["green"], "to": "b"}]},
        "a": {"accept": False, "edges": [{"words": ["cat", "dog"], "to": "b"}]},
        "b": {"accept": True, "edges": [{"words": ["sings"], "to": "c"}]},
        "c": {"accept": True, "edges": []}}}
    g = Grammar(graph)
    assert g.A == 5 and g.B == 4
    assert [g.unrank(2, r) for r in range(g.A)] == [
        ["blue", "cat"], ["blue", "dog"], ["red", "cat"], ["red", "dog"], ["green", "sings"]]
    for w, cap in [(2, g.A), (3, g.B)]:
        for r in range(cap):
            assert g.rank(g.unrank(w, r)) == r


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--genome")
    p.add_argument("--vectors")
    p.add_argument("--output")
    a = p.parse_args()
    self_test()
    if not a.genome:
        print("Independent combinatorial self-tests passed")
        return
    if not a.vectors or not a.output:
        p.error("--genome requires --vectors and --output")
    start = time.monotonic()
    c = Compact23(a.genome)
    data = json.loads(Path(a.vectors).read_text(encoding="utf-8"))
    assert data["id"] == GENOME_ID
    by_size = {str(s): 0 for s in SCHEDULE}
    unique = ambiguous = 0
    for v in data["vectors"]:
        payload = bytes.fromhex(v["payload"])
        assert len(payload) == v["size"]
        assert c.encode(payload) == v["text"], ("encode disagreement", v)
        assert c.decode(v["text"]) == payload, ("decode disagreement", v)
        status, canonical = c.inspect_flat(v["text"].lower().replace(".", ""))
        assert status == v["segmentation"], ("segmentation disagreement", v)
        if status == "unique":
            assert canonical == v["text"]
            unique += 1
        else:
            assert status == "ambiguous"
            ambiguous += 1
        by_size[str(len(payload))] += 1
    assert all(n == 260 for n in by_size.values())
    assert len({v["payload"] for v in data["vectors"]}) == len(data["vectors"])
    result = {"schema": "BFL-compact23-independent-python/1", "status": "passed",
              "id": GENOME_ID, "bySize": by_size, "unique": unique, "ambiguous": ambiguous,
              "vectorsSha256": sha256(Path(a.vectors).read_bytes()).hexdigest(),
              "elapsedSeconds": time.monotonic() - start,
              "caveat": "Independent implementation agreement on public fixtures; not a security or human recall result."}
    Path(a.output).write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result))


if __name__ == "__main__":
    main()
