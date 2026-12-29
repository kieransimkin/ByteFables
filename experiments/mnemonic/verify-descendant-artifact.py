#!/usr/bin/env python3
"""Independent report arithmetic and provenance preflight, not a native codec replay."""
import hashlib
import json
import math
import sys
from collections import Counter
from pathlib import Path
from zipfile import ZipFile

GOALS = ('coherent', 'recallDistinctiveness', 'semanticDistinctiveness')
WIDTHS = (32, 33)
SEEDS = {'initial': range(0x4d463b01, 0x4d463b05), 'replication': range(0x4d463c01, 0x4d463c09)}
REFERENCE = '0b7ada11c8f2439b89e4594644123bbee26e5f1ceab2058a708c4e8b6a8bd0b1'
CAPS = [{'size': w, 'maxWords': n} for w, n in zip((32, 33, 256, 264), (23, 24, 163, 168))]
POLICIES = ('local-random', 'local-semantic')
OBJECTIVES = ('quality', 'quality-stability')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def canonical(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'), sort_keys=True).encode()


def equal(a, b):
    if isinstance(a, dict) and isinstance(b, dict):
        assert a.keys() == b.keys(), (a.keys(), b.keys())
        for k in a:
            equal(a[k], b[k])
    elif isinstance(a, list) and isinstance(b, list):
        assert len(a) == len(b)
        for x, y in zip(a, b):
            equal(x, y)
    elif isinstance(a, (float, int)) and isinstance(b, (float, int)):
        assert math.isclose(a, b, abs_tol=1e-12, rel_tol=0), (a, b)
    else:
        assert a == b, (a, b)


def fixtures(seed, split, count):
    result = []
    for w in WIDTHS:
        for i in range(count):
            key = f'BFL-matched-fitness/1:{seed}:{split}:{w}:{i}'
            result.append((sha(key.encode()) + sha((key + ':extra').encode()))[:2*w])
    return result


def avg(xs):
    return sum(xs)/len(xs) if xs else None


def mapping(m, n):
    obs = m['observations']
    assert [(o['bytes'], o['index']) for o in obs] == [(w, i) for w in WIDTHS for i in range(n)]
    scores = {}
    for w in WIDTHS:
        rows = [o for o in obs if o['bytes'] == w]
        for o in rows:
            assert o['candidateTokens'] == o['referenceTokens'] == (23 if w == 32 else 24)
            assert isinstance(o['tokenDistance'], int) and 0 <= o['tokenDistance'] <= o['referenceTokens']
            equal(o['normalizedDistance'], o['tokenDistance']/o['referenceTokens'])
            if o['exact']:
                assert o['tokenDistance'] == 0
        exact = sum(o['exact'] for o in rows)
        distance = avg([o['normalizedDistance'] for o in rows])
        equal(m['byWidth'][str(w)], {'n': n, 'exact': exact, 'changed': n-exact, 'changedFraction': 1-exact/n, 'meanNormalizedDistance': distance})
        scores[str(w)] = 1-distance
    return {'byWidth': scores, 'worstWidth': min(scores.values())}


def deltas(candidate, baseline, n):
    result = {}
    for w in map(str, WIDTHS):
        a, b = candidate['bySize'][w], baseline['bySize'][w]
        assert a['stories'] == b['stories'] == n
        assert all(0 <= row[k] <= 1 for row in (a, b) for k in GOALS)
        result[w] = {k: a[k]-b[k] for k in GOALS}
    return result


def verify(read, profile, expected):
    raw = read('report.json')
    assert sha(raw) == expected
    r = json.loads(raw)
    cfg = r['config']; seeds = list(SEEDS[profile])
    assert r['schema'] == 'BFL-descendant-front/1'
    assert cfg == dict(seeds=seeds, generations=3, selectionPerSize=32, holdoutPerSize=64, layouts=['suffix'], policies=list(POLICIES), objectives=list(OBJECTIVES), parentReference=True, descendantLimit=2)
    assert r['source']['suffixId'] == REFERENCE and r['source']['caps'] == CAPS
    assert [x['seed'] for x in r['runs']] == seeds
    all_fixtures = set()
    for seed in [*SEEDS['initial'], *SEEDS['replication']]:
        for split, n in [('selection', 32), ('holdout', 64)]:
            fs = fixtures(seed, split, n)
            assert len(set(fs)) == len(fs) and not all_fixtures.intersection(fs)
            all_fixtures.update(fs)
    assert len(all_fixtures) == 2304
    genome_hashes, locks, distinct, slots, evaluations = {}, {}, set(), 0, 0
    counts = Counter(qualified=0, duplicate=0, rejected=0)
    def genome(gid):
        if gid not in genome_hashes:
            b = read(gid+'.genome.json')
            assert sha(canonical(json.loads(b))) == gid
            genome_hashes[gid] = sha(b)
    genome(REFERENCE)
    for run in r['runs']:
        seed = run['seed']
        for split, n in [('selection', 32), ('holdout', 64)]:
            assert sha(canonical(fixtures(seed, split, n))) == run[split+'FixtureSha256']
        b = read(f'selection-{seed}.json'); locks[str(seed)] = sha(b)
        assert json.loads(b) == run['locked']
        ev = {x['id']: x for x in run['selectionEvaluations']}
        assert len(ev) == len(run['selectionEvaluations']); evaluations += len(ev)
        base = run['baselineRawSelection']['suffix']
        assert ev[REFERENCE]['rawSelection'] == base
        for row in ev.values():
            assert row['status'] in ('qualified', 'rejected')
            if row['status'] == 'qualified':
                equal(mapping(row['selectionMapping'], 32), row['selectionMappingFitness'])
                assert row['validation']['tests'] == 76 and row['validation']['mutationAccepts'] == 0
                deltas(row['rawSelection'], base, 32)
        assert ev[REFERENCE]['selectionMappingFitness']['worstWidth'] == 1
        assert [a['arm'] for a in run['arms']] == [p+'-'+o for p in POLICIES for o in OBJECTIVES]
        checked = {REFERENCE}
        for arm, lock in zip(run['arms'], run['locked']):
            assert arm['seed'] == seed and arm['layout'] == 'suffix'
            assert arm['arm'] == arm['policy']+'-'+arm['objective']
            assert arm['goals'] == list(GOALS)+(['mappingStability'] if arm['objective']=='quality-stability' else [])
            assert len(arm['attempts']) == 6 and len(arm['history']) == 3
            seen = {REFERENCE}; front = []
            for i, hist in enumerate(arm['history']):
                assert hist['generation'] == i+1 and hist['parentIds'] == [REFERENCE, *front]
                pool = set(front)
                for op, att in zip(('rotation','pruning'), arm['attempts'][2*i:2*i+2]):
                    assert att['generation'] == i+1 and att['operator'] == op and att['parent'] in hist['parentIds']
                    row = ev[att['id']]; checked.add(att['id'])
                    status = row['status']
                    if status == 'qualified':
                        if att['id'] in seen: status = 'duplicate'
                        else: seen.add(att['id']); pool.add(att['id'])
                    assert att['status'] == status and att['reason'] == row.get('reason')
                    counts[status] += 1
                front = hist['ids']
                assert len(front) == len(set(front)) <= 2 and REFERENCE not in front and set(front) <= pool
                assert bool(front) == bool(pool)
            assert lock == {'arm': arm['arm'], 'seed': seed, 'ids': front}
            assert [f['id'] for f in arm['finalists']] == front
            for f in arm['finalists']:
                gid = f['id']; genome(gid); slots += 1; distinct.add((seed, gid))
                row = ev[gid]; assert row['status'] == 'qualified'
                for k in ('rawSelection','selectionMapping','selectionMappingFitness','validation'): assert row[k] == f[k]
                assert f['checksumBits'] == 32 and f['bounds'] == CAPS
                d = deltas(f['rawSelection'], base, 32); equal(d, f['selectionDeltaByWidth'])
                obj = {k: (1+min(d[w][k] for w in d))/2 for k in GOALS}
                if arm['objective'] == 'quality-stability': obj['mappingStability'] = f['selectionMappingFitness']['worstWidth']
                equal(obj, f['selection'])
                equal(mapping(f['mapping'], 64), f['holdoutMappingFitness'])
                equal(deltas(f['holdout'], run['baselineHoldout']['suffix'], 64), f['holdoutDeltaByWidth'])
        assert checked == set(ev)
    assert sum(counts.values()) == len(seeds)*24
    return dict(reportSha256=expected, lockSha256=locks, genomeSha256=genome_hashes, counts=dict(counts), slots=slots, uniqueFinalists=len({g for _,g in distinct}), uniqueSeedEvaluations=evaluations, uniqueHeldoutObservations=len(distinct)*128)


if __name__ == '__main__':
    source, profile, expected = sys.argv[1:]
    p = Path(source)
    if p.is_dir(): result = verify(lambda name: (p/name).read_bytes(), profile, expected)
    else:
        with ZipFile(p) as z:
            result = verify(z.read, profile, expected)
    print(json.dumps(result, indent=2))
