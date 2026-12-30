"""Compare pre-specified smoothing controls on the already observed books."""
import argparse
import importlib.util
import json
import math
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    "external_control", Path(__file__).with_name("potbot-external-ngram-corpus-control.py"))
_base = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_base)

# Independent calculation using the pinned decoded corpus files, verified
# absence of all pilot condition phrases and the existing frozen artifact.
REFERENCE_PERPLEXITY = {
    "fixed": {"development": (282.7721240186, 308.8100960150, 472.0799114814),
              "test": (275.1756413817, 228.8836915867, 337.7874871537)},
    "witten-bell": {"development": (282.7721240186, 186.1618311614, 227.0120135856),
                   "test": (275.1756413817, 153.3469087274, 181.7889180611)},
    "absolute-discount": {"development": (282.7721240186, 177.8638791203, 196.5321405864),
                          "test": (275.1756413817, 146.5816013856, 157.7516617734)},
}


def compare(raw, books):
    reports, timing = {}, {}
    for scheme in _base.SMOOTHING:
        reports[scheme], timing[scheme] = _base.evaluate(raw, books, smoothing=scheme)
    reference = reports["fixed"]
    for scheme, report in reports.items():
        _base.need(report["corpus"] == reference["corpus"] and
                   report["vocabularySize"] == reference["vocabularySize"] and
                   report["ngramEntryCounts"] == reference["ngramEntryCounts"],
                   "Unmatched corpus or vocabulary")
        _base.need(report["vocabularySize"] == 3900, "Vocabulary drift")
        for model in report["models"]:
            order = model["order"]
            for role, n, unk in (("development", 30814, 4596), ("test", 111967, 14289)):
                metric = model["heldout"][role]
                _base.need(metric["predictedTokens"] == n and metric["unknownTokens"] == unk,
                           "Prediction denominator drift")
                _base.need(math.isclose(metric["perplexity"],
                                       REFERENCE_PERPLEXITY[scheme][role][order - 1],
                                       rel_tol=1e-8), "Independent perplexity reference mismatch")
            _base.need(model["passingFamilies"] == 12, "Pilot gate failed")
    return {"schema": "BFL-external-ngram-smoothing-comparison/1",
            "exploratoryReusedTest": True, "selectedModel": None,
            "methods": reports, "humanNaturalnessMeasured": False,
            "semanticReviewPerformed": False, "admittedSources": 0}, timing


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    for role in _base.BOOKS:
        parser.add_argument("--" + role, type=Path, required=True)
    parser.add_argument("--timing", type=Path, required=True)
    args = parser.parse_args()
    report, timing = compare(args.export.read_bytes(),
                             {role: getattr(args, role).read_bytes() for role in _base.BOOKS})
    args.timing.write_text(json.dumps(timing, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
