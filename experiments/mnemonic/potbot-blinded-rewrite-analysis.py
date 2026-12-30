"""Descriptive finite-pool contrasts; no inference about people or future sources."""
from collections import Counter
from itertools import combinations

METRICS = ("naturalness", "clarity", "semantics")


def need(ok, message):
    if not ok:
        raise ValueError(message)


def agreement(ratings, metric):
    """Complete-item contingency table, with separate coverage denominator."""
    a, b = ratings
    need(set(a) == set(b), "Unequal panel coverage")
    ordinal = metric != "semantics"
    categories = list(range(1, 6)) if ordinal else ["equivalent", "different", "uncertain"]
    index = {v: i for i, v in enumerate(categories)}
    table = [[0 for _ in categories] for _ in categories]
    missing = Counter()
    for key in a:
        x, y = a[key][metric], b[key][metric]
        if x is None or y is None:
            missing["both" if x is None and y is None else "first" if x is None else "second"] += 1
        else:
            table[index[x]][index[y]] += 1
    n = sum(map(sum, table))
    k = len(categories)
    left = list(map(sum, table))
    right = [sum(row[j] for row in table) for j in range(k)]
    distance = lambda i, j: abs(i - j) if ordinal else int(i != j)
    observed = sum(table[i][j] * distance(i, j) for i in range(k) for j in range(k))
    expected = sum(left[i] * right[j] * distance(i, j) for i in range(k) for j in range(k))
    return {
        "categories": categories, "table": table, "poolItems": len(a), "completeItems": n,
        "missing": {m: missing[m] for m in ("first", "second", "both")},
        "exactAgreement": sum(table[i][i] for i in range(k)) / n if n else None,
        "withinOneCategory": (sum(table[i][j] for i in range(k) for j in range(k)
                                  if abs(i-j) <= 1) / n if n and ordinal else None),
        "kappa": 1 - observed * n / expected if expected else None,
        "kappaWeights": "linear" if ordinal else "nominal",
    }


def contrast(ratings, source, a, b, metric):
    """Second minus first mean; shared item/reviewer terms cancel exactly.

    For semantic judgments only, equivalent=1 and different/uncertain=0.
    This is confirmed-equivalence endorsement, NOT latent semantic truth.
    """
    lo, hi = (0, 1) if metric == "semantics" else (1, 5)
    lower = upper = missing = observed = 0
    for panel in ratings:
        for sign, exclusive in ((-1, set(a) - set(b)), (1, set(b) - set(a))):
            for plan in exclusive:
                v = panel[(source, plan)][metric]
                if v is None:
                    missing += 1
                    lower += -hi if sign < 0 else lo
                    upper += -lo if sign < 0 else hi
                else:
                    observed += 1
                    score = int(v == "equivalent") if metric == "semantics" else v
                    lower += sign * score
                    upper += sign * score
    # Exactly 2 reviewers x 3 selections in each arm. Common selections
    # cancel even if missing in both arms. No imputation is performed.
    direction = ("second_win" if lower > 0 else "first_win" if upper < 0 else
                 "tie" if lower == upper == 0 else "unresolved")
    return {"lower": lower / 6, "upper": upper / 6,
            "exactDelta": lower / 6 if lower == upper else None,
            "direction": direction, "exclusiveObservedRatings": observed,
            "exclusiveMissingRatings": missing}


def analyze(ratings, selections, arms):
    """Selections are host-only validated source/plan lists from blind join."""
    need(len(ratings) == 2, "Exactly two panels")
    report = []
    for first, second in combinations(arms, 2):
        families = []
        for family, entry in selections.items():
            source, choices = entry
            a, b = choices[first], choices[second]
            row = {"family": family, "status": "matched" if a is not None and b is not None
                   else "missing_both" if a is None and b is None
                   else "missing_first" if a is None else "missing_second"}
            if row["status"] == "matched":
                need(len(a) == len(set(a)) == len(b) == len(set(b)) == 3,
                     "Expected distinct three-plan selections")
                shared = len(set(a) & set(b))
                row.update(sharedOutputs=shared, samePositions=sum(x == y for x, y in zip(a,b)),
                           jaccard=shared / (6-shared),
                           contrasts={m: contrast(ratings, source, a, b, m) for m in METRICS})
            families.append(row)
        matched = [f for f in families if f["status"] == "matched"]
        summaries = {}
        for metric in METRICS:
            values = [f["contrasts"][metric] for f in matched]
            exact = [v["exactDelta"] for v in values if v["exactDelta"] is not None]
            directions = Counter(v["direction"] for v in values)
            summaries[metric] = {
                "exactFamilies": len(exact),
                "exactFamilyMeanDelta": sum(exact)/len(exact) if exact else None,
                "matchedMeanLower": sum(v["lower"] for v in values)/len(values) if values else None,
                "matchedMeanUpper": sum(v["upper"] for v in values)/len(values) if values else None,
                "directions": {d: directions[d] for d in ("first_win", "second_win", "tie", "unresolved")},
            }
        report.append({
            "first": first, "second": second, "plannedFamilies": len(families),
            "matchedFamilies": len(matched), "statusCounts": dict(Counter(f["status"] for f in families)),
            "sharedOutputsHistogram": {str(i): sum(f["sharedOutputs"] == i for f in matched)
                                       for i in range(4)},
            "metrics": summaries, "families": families,
        })
    return {
        "schema": "BFL-typed-rewrite-blind-paired-descriptive/1",
        "reviewerAgreement": {m: agreement(ratings, m) for m in METRICS},
        "pairs": report, "differenceDirection": "second-minus-first",
        "semanticEstimand": "recorded-equivalent-judgment-not-latent-truth",
        "missingSelectionPolicy": "retain-in-denominator-no-hypothetical-output",
        "ordinalScoring": "unit-spaced-descriptive",
        "populationInference": False, "humanMemorabilityMeasured": False,
    }
