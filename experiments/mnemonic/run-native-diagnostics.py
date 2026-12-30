"""Run fixed native diagnostics locally or in CI from the pinned screening evidence."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
ARCHIVE_SHA = 'c50f94502431e0863444c2cd4a642bee11ae01441cab4f37393c77c07f23aede'
REPORT_SHA = '9b02531cfe36c132cbf4c69e9bdc69bc53e66728806e8287a97e05082f02503e'
MODES = ('both', 'stability', 'decomposition', 'verify')


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def unpack(source, target):
    require(digest(source) == ARCHIVE_SHA, 'Pinned archive SHA-256 mismatch')
    with zipfile.ZipFile(source) as z:
        entries = z.infolist()
        names = [e.filename for e in entries]
        require(len(entries) == 10 and len(set(names)) == 10, 'Unexpected archive membership')
        require(all(not e.is_dir() and Path(e.filename).name == e.filename
                    and '/' not in e.filename and '\\' not in e.filename
                    and e.filename not in ('.', '..') and not stat.S_ISLNK(e.external_attr >> 16)
                    and e.file_size <= 20_000_000 for e in entries), 'Unsafe archive member')
        target.mkdir()
        for e in entries:
            with z.open(e) as src, (target / e.filename).open('xb') as dst:
                shutil.copyfileobj(src, dst)


def run_json(command, target):
    # No shell and no partial JSON published under the final filename.
    temporary = target.with_suffix('.tmp')
    try:
        with temporary.open('xb') as f:
            subprocess.run(command, stdout=f, check=True)
        data = json.loads(temporary.read_bytes())
        require(isinstance(data, dict), 'Expected JSON object: ' + target.name)
        temporary.rename(target)
        return data
    finally:
        temporary.unlink(missing_ok=True)


def execute(source, output, mode='both', node='node'):
    require(mode in MODES, 'Unknown diagnostic mode')
    require(source.is_file() or source.is_dir(), 'Missing screening evidence')
    # Reserve a fresh destination; retain completed evidence if a later stage fails.
    output.mkdir(parents=True, exist_ok=False)
    with tempfile.TemporaryDirectory(prefix='bfl-native-') as work:
        screening = source.resolve()
        if source.is_file():
            screening = Path(work) / 'screening'
            unpack(source, screening)
        preflight = run_json([sys.executable, str(HERE / 'verify-screening-cache-replay.py'), str(screening)],
                             output / 'screening-replay.json')
        require(preflight['byteIdenticalScientificFiles'] == 9, 'Scientific file count')
        audit = run_json([sys.executable, str(HERE / 'audit-proposal-pool-screening.py'), str(screening)],
                         output / 'screening-stored-audit.json')
        require(audit['sourceReportSha256'] == REPORT_SHA and audit['sampleIdentitiesVerified'] == 32
                and audit['selectionDecisionsVerified'] == 8, 'Stored audit scope')
        for name, script, counts in (
            ('stability', 'glimmerfable-native-score-stability.mjs', {'rows': 224, 'fits': 14, 'comparisons': 16}),
            ('decomposition', 'glimmerfable-story-score-decomposition.mjs', {'rows': 224, 'observations': 128, 'comparisons': 16}),
        ):
            if mode not in ('both', name):
                continue
            target = output / ('native-score-stability.json' if name == 'stability' else 'story-score-decomposition.json')
            data = run_json([node, str(HERE / script), str(screening)], target)
            require(data['sourceReportSha256'] == REPORT_SHA and data['selectedModel'] is None
                    and all(len(data[k]) == n for k, n in counts.items()), 'Unexpected native diagnostic scope')
        receipt = {'schema': 'BFL-native-diagnostic-run/1', 'mode': mode, 'sourceReportSha256': REPORT_SHA,
                   'archiveSha256': ARCHIVE_SHA if source.is_file() else None,
                   'nativeDiagnosticsExecuted': mode != 'verify', 'selectedModel': None,
                   'files': {p.name: digest(p) for p in sorted(output.glob('*.json'))}}
        (output / 'run-receipt.json').write_text(json.dumps(receipt, sort_keys=True, indent=2) + '\n', encoding='utf-8')
        return receipt


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Pinned ZIP or its extracted directory')
    parser.add_argument('output', type=Path, help='New output directory; never overwrite existing results')
    parser.add_argument('--mode', choices=MODES, default='both')
    parser.add_argument('--node', default='node')
    args = parser.parse_args()
    print(json.dumps(execute(args.source, args.output, args.mode, args.node), sort_keys=True, indent=2))
